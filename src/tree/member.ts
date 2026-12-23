import type { Id } from "@base/id";
import type { ImplicitlyCopyable } from "@platform/core";
import type { Run } from "./rows.js";
import type { ClrType, ClrTypeId } from "./type.js";

// Stands for a method that this assembly defines.
export class MethodKey {
    private constructor() {}
}

// Stands for a field that this assembly defines.
export class FieldKey {
    private constructor() {}
}

export type MethodId = Id<MethodKey>;
export type FieldId = Id<FieldKey>;

export class Signature implements ImplicitlyCopyable {
    // Without the receiver.
    readonly inputs: Run<ClrType>;
    readonly result: ClrTypeId;
    readonly instance: boolean;

    constructor(inputs: Run<ClrType>, result: ClrTypeId, instance: boolean) {
        this.inputs = inputs;
        this.result = result;
        this.instance = instance;
    }
}

// A method of a type of another assembly.
export class ImportedMethod implements ImplicitlyCopyable {
    readonly owner: ClrTypeId;
    readonly name: string;
    readonly signature: Signature;

    constructor(owner: ClrTypeId, name: string, signature: Signature) {
        this.owner = owner;
        this.name = name;
        this.signature = signature;
    }
}

export type Callee = MethodId | Id<ImportedMethod>;
