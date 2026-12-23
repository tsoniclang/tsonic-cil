import { Id } from "@base/id";
import { TextIndex } from "@base/text-index";
import { Uint32Vector } from "@base/uint32-vector";
import { appendRow, createList, type List, rowAt } from "@platform/list";
import { lastUnits, sliceUnits, unitLength } from "@platform/strings";
import { Error, type ImplicitlyCopyable, move, type mut, type uint32 } from "@platform/core";
import { concat, decimal } from "../platform/format.js";
import { type Definition, formModule } from "../tree/definition.js";
import { type FieldId, FieldKey, type MethodId, MethodKey } from "../tree/member.js";
import { constructorName, initializerName } from "../tree/method.js";
import type { Tree } from "../tree/tree.js";
import { type DefinitionId, DefinitionKey } from "../tree/type.js";

// Names in groups. Those of one group are different from each other.
class Unique {
    private taken: TextIndex;
    private nextSuffix: Uint32Vector;

    constructor() {
        this.taken = new TextIndex(0xffff_ffff);
        this.nextSuffix = new Uint32Vector(0xffff_ffff);
    }

    private intern(this: mut<Unique>, key: string): uint32 | null {
        const before = this.taken.count();
        const position = this.taken.intern(key);
        if (position === null) return null;
        if (position === before) this.nextSuffix.append(1);
        return position;
    }

    // The wanted name, or the first of `name_1`, `name_2` and so on that is free.
    of(this: mut<Unique>, group: string, wanted: string): string {
        const before = this.taken.count();
        const position = this.intern(concat(group, wanted));
        if (position === null) throw new Error("No name remaining");
        if (position === before) return wanted;

        let count: uint32 = this.nextSuffix.at(position);
        const start = concat(wanted, "_");
        let free = false;
        while (!free) {
            const key = concat(group, concat(start, decimal(count)));
            const seen = this.taken.count();
            const found = this.intern(key);
            if (found === null) throw new Error("No name remaining");
            free = found === seen;
            if (!free) count += 1;
        }
        this.nextSuffix.replace(position, count + 1);
        return concat(start, decimal(count));
    }
}

export class TypeName implements ImplicitlyCopyable {
    readonly space: string;
    readonly name: string;

    constructor(space: string, name: string) {
        this.space = space;
        this.name = name;
    }

    text(): string { return unitLength(this.space) === 0 ? this.name : concat(concat(this.space, "."), this.name); }
}

function part(text: string, start: uint32, end: uint32): string {
    const found = sliceUnits(text, start, end);
    if (found === null) throw new Error("A name that ends inside a character");
    return found;
}

// `text.render` is the type `render` in the namespace `text`.
function split(definition: Definition): TypeName {
    const dot = definition.form.same(formModule) ? lastUnits(definition.name, ".") : null;
    if (dot === null) return new TypeName("", definition.name);
    return new TypeName(part(definition.name, 0, dot), part(definition.name, dot + 1, unitLength(definition.name)));
}

function groupOf(owner: DefinitionId): string { return concat(decimal(owner.position), "."); }

function typeNames(tree: Tree): List<TypeName> {
    let used = new Unique();
    let names = createList<TypeName>();
    for (let position: uint32 = 0; position < tree.definitions.count(); position += 1) {
        const wanted = split(tree.definitions.at(new Id<DefinitionKey>(position)));
        const name = used.of(concat(wanted.space, "."), wanted.name);
        appendRow(names, new TypeName(wanted.space, name));
    }
    return move(names);
}

function fieldNames(tree: Tree): List<string> {
    let used = new Unique();
    let names = createList<string>();
    for (let position: uint32 = 0; position < tree.fields.count(); position += 1) {
        const field = tree.fields.at(new Id<FieldKey>(position));
        appendRow(names, used.of(groupOf(field.owner), field.name));
    }
    return move(names);
}

function methodNames(tree: Tree): List<string> {
    let used = new Unique();
    let names = createList<string>();
    for (let position: uint32 = 0; position < tree.methods.count(); position += 1) {
        const method = tree.methods.at(new Id<MethodKey>(position));
        const fixed = method.name === constructorName || method.name === initializerName;
        const name = fixed ? method.name : used.of(groupOf(method.owner), method.name);
        appendRow(names, name);
    }
    return move(names);
}

// The final names of an assembly. No two types are equal, and no two members of one type.
export class Names {
    private readonly types: List<TypeName>;
    private readonly fields: List<string>;
    private readonly methods: List<string>;

    constructor(tree: Tree) {
        this.types = typeNames(tree);
        this.fields = fieldNames(tree);
        this.methods = methodNames(tree);
    }

    type(id: DefinitionId): TypeName { return rowAt(this.types, id.position); }
    field(id: FieldId): string { return rowAt(this.fields, id.position); }
    method(id: MethodId): string { return rowAt(this.methods, id.position); }
}
