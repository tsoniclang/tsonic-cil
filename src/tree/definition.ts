import type { Id } from "@base/id";
import type { ImplicitlyCopyable } from "@platform/core";
import type { ClrTypeId, DefinitionId } from "./type.js";

class DefinitionForm implements ImplicitlyCopyable {
    readonly label: string;

    constructor(label: string) { this.label = label; }
    same(other: DefinitionForm): boolean { return this.label === other.label; }
}

export type { DefinitionForm };

// Only functions and constants of a module.
export const formModule = new DefinitionForm("module");
export const formValue = new DefinitionForm("value");
// A value that can hold references and never leaves the stack.
export const formStackValue = new DefinitionForm("stack value");
export const formObject = new DefinitionForm("object");

export class Definition implements ImplicitlyCopyable {
    // The wanted name. The printer makes it unique.
    readonly name: string;
    readonly form: DefinitionForm;

    constructor(name: string, form: DefinitionForm) {
        this.name = name;
        this.form = form;
    }
}

export class FieldRow implements ImplicitlyCopyable {
    readonly owner: DefinitionId;
    readonly name: string;
    readonly type: ClrTypeId;

    constructor(owner: DefinitionId, name: string, type: ClrTypeId) {
        this.owner = owner;
        this.name = name;
        this.type = type;
    }
}

export type FieldRowId = Id<FieldRow>;
