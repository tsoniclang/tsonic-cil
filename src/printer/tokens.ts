import type { Id } from "@base/id";
import { PairIndex } from "@base/pair-index";
import { type borrow, is, move, type mut, type uint32 } from "@platform/core";
import { Bytes } from "../../metadata/bytes.js";
import { Heaps } from "../../metadata/heaps.js";
import { compressed } from "../../metadata/numbers.js";
import { elementBlock, elementClass, elementInstance, elementReference, elementValue, elementVoid, signatureField, signatureInstance, signatureLocals, signatureMethod } from "../../metadata/signature.js";
import { memberParent, resolutionScope, tableAssemblyRef, tableMemberRef, Tables, tableStandAloneSig, tableTypeDef, tableTypeRef, tableTypeSpec, typeOrReference } from "../../metadata/tables.js";
import type { Local } from "../tree/instruction.js";
import type { ImportedMethod, Signature } from "../tree/member.js";
import { constructorName } from "../tree/method.js";
import type { Run } from "../tree/rows.js";
import type { Tree } from "../tree/tree.js";
import { type Assembly, BlockType, type ClrTypeId, DefinedType, type Imported, ImportedType, PlainType, ReferenceType } from "../tree/type.js";

// The rows of one table, by the three numbers that make them different.
class References {
    private outer: PairIndex;
    private inner: PairIndex;
    private pairs: uint32;

    constructor() {
        this.outer = new PairIndex();
        this.inner = new PairIndex();
        this.pairs = 0;
    }

    find(first: uint32, second: uint32, third: uint32): uint32 | null {
        const pair = this.outer.lookup(first, second);
        return pair === null ? null : this.inner.lookup(pair, third);
    }

    add(this: mut<References>, first: uint32, second: uint32, third: uint32, row: uint32): void {
        let pair = this.outer.lookup(first, second);
        if (pair === null) {
            pair = this.pairs;
            this.pairs += 1;
            this.outer.insert(first, second, pair);
        }
        this.inner.insert(pair, third, row);
    }
}

function token(table: uint32, row: uint32): uint32 { return (table << 24) | row; }

function keyBytes(source: Assembly): Bytes {
    let key = new Bytes();
    if (source.high === 0 && source.low === 0) return move(key);
    for (let shift: uint32 = 32; shift !== 0; shift -= 8) key.byte(source.high >> (shift - 8));
    for (let shift: uint32 = 32; shift !== 0; shift -= 8) key.byte(source.low >> (shift - 8));
    return move(key);
}

// How code and tables refer to types, and to members of other assemblies. A row is made when it is used first.
export class Tokens {
    private readonly tree: borrow<Tree, tree>;
    tables: Tables;
    heaps: Heaps;
    private assemblies: PairIndex;
    private types: References;
    private members: References;
    private specifications: PairIndex;
    private locals: PairIndex;

    constructor(tree: Tree) {
        this.tree = tree;
        this.tables = new Tables();
        this.heaps = new Heaps();
        this.assemblies = new PairIndex();
        this.types = new References();
        this.members = new References();
        this.specifications = new PairIndex();
        this.locals = new PairIndex();
    }

    private assembly(this: mut<Tokens>, source: Assembly): uint32 {
        const name = this.heaps.name(source.name);
        const known = this.assemblies.lookup(name, source.major);
        if (known !== null) return known;
        const key = this.heaps.blob(keyBytes(source));
        this.tables.cell(tableAssemblyRef, source.major);
        for (let part: uint32 = 0; part < 4; part += 1) this.tables.cell(tableAssemblyRef, 0);
        this.tables.cell(tableAssemblyRef, key);
        this.tables.cell(tableAssemblyRef, name);
        this.tables.cell(tableAssemblyRef, 0);
        this.tables.cell(tableAssemblyRef, 0);
        const row = this.tables.count(tableAssemblyRef);
        this.assemblies.insert(name, source.major, row);
        return row;
    }

    private imported(this: mut<Tokens>, source: Imported): uint32 {
        const row = this.assembly(source.assembly);
        const scope = this.tables.coded(resolutionScope, tableAssemblyRef, row);
        const name = this.heaps.name(source.name);
        const space = this.heaps.name(source.space);
        const known = this.types.find(scope, name, space);
        if (known !== null) return known;
        this.tables.cell(tableTypeRef, scope);
        this.tables.cell(tableTypeRef, name);
        this.tables.cell(tableTypeRef, space);
        const added = this.tables.count(tableTypeRef);
        this.types.add(scope, name, space, added);
        return added;
    }

    reference(this: mut<Tokens>, set: uint32, type: ImportedType): uint32 {
        const row = this.imported(type.source);
        return this.tables.coded(set, tableTypeRef, row);
    }

    // An index into the tables of defined, imported and other types.
    private coded(this: mut<Tokens>, set: uint32, id: ClrTypeId): uint32 {
        const type = this.tree.types.at(id);
        if (is<DefinedType>(type)) return this.tables.coded(set, tableTypeDef, type.definition.position + 1);
        if (is<ImportedType>(type)) return this.reference(set, type);
        const row = this.specification(id);
        return this.tables.coded(set, tableTypeSpec, row);
    }

    // What an instruction names a type with.
    type(this: mut<Tokens>, id: ClrTypeId): uint32 {
        const type = this.tree.types.at(id);
        if (is<DefinedType>(type)) return token(tableTypeDef, type.definition.position + 1);
        if (is<ImportedType>(type)) return token(tableTypeRef, this.imported(type.source));
        return token(tableTypeSpec, this.specification(id));
    }

    private specification(this: mut<Tokens>, id: ClrTypeId): uint32 {
        let bytes = new Bytes();
        this.write(bytes, id);
        const blob = this.heaps.blob(bytes);
        const known = this.specifications.lookup(blob, 0);
        if (known !== null) return known;
        this.tables.cell(tableTypeSpec, blob);
        const row = this.tables.count(tableTypeSpec);
        this.specifications.insert(blob, 0, row);
        return row;
    }

    // The type in a signature.
    private write(this: mut<Tokens>, bytes: mut<Bytes>, id: ClrTypeId): void {
        const type = this.tree.types.at(id);
        if (is<PlainType>(type)) bytes.byte(type.element);
        else if (is<ReferenceType>(type)) {
            bytes.byte(elementReference);
            this.write(bytes, type.target);
        } else if (is<BlockType>(type)) {
            bytes.byte(elementBlock);
            this.write(bytes, type.element);
        } else if (is<DefinedType>(type)) {
            bytes.byte(type.value ? elementValue : elementClass);
            compressed(bytes, this.tables.coded(typeOrReference, tableTypeDef, type.definition.position + 1));
        } else if (is<ImportedType>(type)) this.writeImported(bytes, type);
        else {
            bytes.byte(elementInstance);
            this.writeImported(bytes, type.generic);
            compressed(bytes, type.inputs.count);
            for (let position: uint32 = 0; position < type.inputs.count; position += 1) {
                const input = this.tree.types.item(type.inputs, position);
                this.write(bytes, input);
            }
        }
    }

    private writeImported(this: mut<Tokens>, bytes: mut<Bytes>, type: ImportedType): void {
        bytes.byte(type.value ? elementValue : elementClass);
        const row = this.reference(typeOrReference, type);
        compressed(bytes, row);
    }

    field(this: mut<Tokens>, type: ClrTypeId): uint32 {
        let bytes = new Bytes();
        bytes.byte(signatureField);
        this.write(bytes, type);
        return this.heaps.blob(bytes);
    }

    signature(this: mut<Tokens>, signature: Signature): uint32 {
        let bytes = new Bytes();
        bytes.byte(signature.instance ? signatureInstance : signatureMethod);
        compressed(bytes, signature.inputs.count);
        this.write(bytes, signature.result);
        for (let position: uint32 = 0; position < signature.inputs.count; position += 1) {
            const input = this.tree.types.item(signature.inputs, position);
            this.write(bytes, input);
        }
        return this.heaps.blob(bytes);
    }

    // A method of a type of another assembly.
    member(this: mut<Tokens>, id: Id<ImportedMethod>): uint32 {
        const method = this.tree.imports.at(id);
        const parent = this.coded(memberParent, method.owner);
        const signature = this.signature(method.signature);
        return token(tableMemberRef, this.memberRow(parent, method.name, signature));
    }

    // The row of the constructor of an attribute without inputs.
    attribute(this: mut<Tokens>, type: ImportedType): uint32 {
        const parent = this.reference(memberParent, type);
        let bytes = new Bytes();
        bytes.byte(signatureInstance);
        bytes.byte(0);
        bytes.byte(elementVoid);
        const signature = this.heaps.blob(bytes);
        return this.memberRow(parent, constructorName, signature);
    }

    private memberRow(this: mut<Tokens>, parent: uint32, text: string, signature: uint32): uint32 {
        const name = this.heaps.name(text);
        const known = this.members.find(parent, name, signature);
        if (known !== null) return known;
        this.tables.cell(tableMemberRef, parent);
        this.tables.cell(tableMemberRef, name);
        this.tables.cell(tableMemberRef, signature);
        const row = this.tables.count(tableMemberRef);
        this.members.add(parent, name, signature, row);
        return row;
    }

    // The types of the locals of a method, or zero without any.
    localTypes(this: mut<Tokens>, locals: Run<Local>): uint32 {
        if (locals.count === 0) return 0;
        let bytes = new Bytes();
        bytes.byte(signatureLocals);
        compressed(bytes, locals.count);
        for (let position: uint32 = 0; position < locals.count; position += 1) {
            const local = this.tree.locals.at(this.tree.locals.item(locals, position));
            this.write(bytes, local.type);
        }
        const blob = this.heaps.blob(bytes);
        const known = this.locals.lookup(blob, 0);
        if (known !== null) return token(tableStandAloneSig, known);
        this.tables.cell(tableStandAloneSig, blob);
        const row = this.tables.count(tableStandAloneSig);
        this.locals.insert(blob, 0, row);
        return token(tableStandAloneSig, row);
    }
}
