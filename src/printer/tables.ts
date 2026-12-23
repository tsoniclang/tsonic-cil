import { Id } from "@base/id";
import type { mut, uint32 } from "@platform/core";
import { emptyAttribute } from "../../metadata/attribute.js";
import { attributeType, hasAttribute, tableAssembly, tableCustomAttribute, tableField, tableMemberRef, tableMethodDef, tableModule, tableTypeDef, typeOrReference } from "../../metadata/tables.js";
import { concat } from "../platform/format.js";
import { typeObject, typeStackOnly, typeValue } from "../runtime/framework.js";
import { type Definition, type DefinitionForm, formModule, formObject, formStackValue } from "../tree/definition.js";
import { constructorName, initializerName, type Method } from "../tree/method.js";
import type { Tree } from "../tree/tree.js";
import { DefinitionKey } from "../tree/type.js";
import type { Names } from "./names.js";
import type { Order } from "./order.js";
import type { Tokens } from "./tokens.js";

// The assembly itself. The bytes of its identity are written at the end.
function writeAssembly(tokens: mut<Tokens>, tree: Tree): void {
    const file = tokens.heaps.name(concat(tree.name, ".dll"));
    const identity = tokens.heaps.identity();
    tokens.tables.cell(tableModule, 0);
    tokens.tables.cell(tableModule, file);
    tokens.tables.cell(tableModule, identity);
    tokens.tables.cell(tableModule, 0);
    tokens.tables.cell(tableModule, 0);
    const name = tokens.heaps.name(tree.name);
    // The number of SHA-1, for other files of the assembly. It has none.
    tokens.tables.cell(tableAssembly, 0x8004);
    tokens.tables.cell(tableAssembly, 1);
    for (let part: uint32 = 0; part < 5; part += 1) tokens.tables.cell(tableAssembly, 0);
    tokens.tables.cell(tableAssembly, name);
    tokens.tables.cell(tableAssembly, 0);
}

// Every type is public. A module is abstract and sealed, and a value is sealed.
function typeFlags(form: DefinitionForm): uint32 {
    if (form.same(formModule)) return 0x10_0181;
    return form.same(formObject) ? 0x10_0101 : 0x10_0109;
}

function methodFlags(method: Method): uint32 {
    if (method.name === initializerName) return 0x1891;
    if (method.name === constructorName) return 0x1886;
    return method.signature.instance ? 0x86 : 0x96;
}

function writeType(tokens: mut<Tokens>, names: Names, order: Order, id: Id<DefinitionKey>, definition: Definition): void {
    const first = id.position === 0;
    const form = definition.form;
    const name = names.type(id);
    const text = tokens.heaps.name(name.name);
    const space = tokens.heaps.name(name.space);
    const base = form.same(formModule) || form.same(formObject) ? typeObject : typeValue;
    const parent: uint32 = first ? 0 : tokens.reference(typeOrReference, base);
    tokens.tables.cell(tableTypeDef, first ? 0 : typeFlags(form));
    tokens.tables.cell(tableTypeDef, text);
    tokens.tables.cell(tableTypeDef, space);
    tokens.tables.cell(tableTypeDef, parent);
    tokens.tables.cell(tableTypeDef, order.firstField(id));
    tokens.tables.cell(tableTypeDef, order.firstMethod(id));
}

function writeFields(tokens: mut<Tokens>, tree: Tree, names: Names, order: Order): void {
    for (let row: uint32 = 1; row <= tree.fields.count(); row += 1) {
        const id = order.fieldAt(row);
        const field = tree.fields.at(id);
        const name = tokens.heaps.name(names.field(id));
        const signature = tokens.field(field.type);
        // Public, and static in a module.
        tokens.tables.cell(tableField, tree.definitions.at(field.owner).form.same(formModule) ? 0x16 : 0x06);
        tokens.tables.cell(tableField, name);
        tokens.tables.cell(tableField, signature);
    }
}

function writeMethods(tokens: mut<Tokens>, tree: Tree, names: Names, order: Order): void {
    for (let row: uint32 = 1; row <= tree.methods.count(); row += 1) {
        const id = order.methodAt(row);
        const method = tree.methods.at(id);
        const name = tokens.heaps.name(names.method(id));
        const signature = tokens.signature(method.signature);
        tokens.tables.cell(tableMethodDef, 0);
        tokens.tables.cell(tableMethodDef, 0);
        tokens.tables.cell(tableMethodDef, methodFlags(method));
        tokens.tables.cell(tableMethodDef, name);
        tokens.tables.cell(tableMethodDef, signature);
        tokens.tables.cell(tableMethodDef, 1);
    }
}

// Marks the types that cannot leave the stack.
function writeMarks(tokens: mut<Tokens>, tree: Tree): void {
    for (let position: uint32 = 0; position < tree.definitions.count(); position += 1) {
        if (!tree.definitions.at(new Id<DefinitionKey>(position)).form.same(formStackValue)) continue;
        const maker = tokens.attribute(typeStackOnly);
        const value = tokens.heaps.blob(emptyAttribute());
        const owner = tokens.tables.coded(hasAttribute, tableTypeDef, position + 1);
        const method = tokens.tables.coded(attributeType, tableMemberRef, maker);
        tokens.tables.cell(tableCustomAttribute, owner);
        tokens.tables.cell(tableCustomAttribute, method);
        tokens.tables.cell(tableCustomAttribute, value);
    }
}

// The assembly with its types, fields and methods. The place of the code of each method is written later.
export function writeDefinitions(tokens: mut<Tokens>, tree: Tree, names: Names, order: Order): void {
    writeAssembly(tokens, tree);
    for (let position: uint32 = 0; position < tree.definitions.count(); position += 1) {
        const id = new Id<DefinitionKey>(position);
        writeType(tokens, names, order, id, tree.definitions.at(id));
    }
    writeFields(tokens, tree, names, order);
    writeMethods(tokens, tree, names, order);
    writeMarks(tokens, tree);
}
