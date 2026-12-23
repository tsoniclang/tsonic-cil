import type { Id } from "@base/id";
import type { ImplicitlyCopyable, uint32 } from "@platform/core";
import type { Run } from "./rows.js";

// Stands for a type that this assembly defines.
export class DefinitionKey {
    private constructor() {}
}

export type DefinitionId = Id<DefinitionKey>;

// Another assembly. Its public key token has eight bytes, or is zero if it has none.
export class Assembly implements ImplicitlyCopyable {
    readonly name: string;
    readonly major: uint32;
    readonly high: uint32;
    readonly low: uint32;

    constructor(name: string, major: uint32, high: uint32, low: uint32) {
        this.name = name;
        this.major = major;
        this.high = high;
        this.low = low;
    }
}

// A type of another assembly.
export class Imported implements ImplicitlyCopyable {
    readonly assembly: Assembly;
    readonly space: string;
    readonly name: string;

    constructor(assembly: Assembly, space: string, name: string) {
        this.assembly = assembly;
        this.space = space;
        this.name = name;
    }
}

// A type that has a byte of its own in a signature, such as `int32`, `string` or `void`.
export class PlainType implements ImplicitlyCopyable {
    readonly element: uint32;

    constructor(element: uint32) { this.element = element; }
}

export class DefinedType implements ImplicitlyCopyable {
    readonly definition: DefinitionId;
    readonly value: boolean;

    constructor(definition: DefinitionId, value: boolean) {
        this.definition = definition;
        this.value = value;
    }
}

export class ImportedType implements ImplicitlyCopyable {
    readonly source: Imported;
    readonly value: boolean;

    constructor(source: Imported, value: boolean) {
        this.source = source;
        this.value = value;
    }
}

// A managed reference to a place with a value of this type.
export class ReferenceType implements ImplicitlyCopyable {
    readonly target: ClrTypeId;

    constructor(target: ClrTypeId) { this.target = target; }
}

// `T[]`
export class BlockType implements ImplicitlyCopyable {
    readonly element: ClrTypeId;

    constructor(element: ClrTypeId) { this.element = element; }
}

// A closed instance of a generic type of another assembly.
export class InstanceType implements ImplicitlyCopyable {
    readonly generic: ImportedType;
    readonly inputs: Run<ClrType>;

    constructor(generic: ImportedType, inputs: Run<ClrType>) {
        this.generic = generic;
        this.inputs = inputs;
    }
}

export type ClrType = PlainType | DefinedType | ImportedType | ReferenceType | BlockType | InstanceType;
export type ClrTypeId = Id<ClrType>;
