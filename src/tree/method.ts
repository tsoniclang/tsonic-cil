import type { ImplicitlyCopyable, uint32 } from "@platform/core";
import type { InstructionId, Local } from "./instruction.js";
import type { Signature } from "./member.js";
import type { Run } from "./rows.js";
import type { DefinitionId } from "./type.js";

// The names that .NET gives to a method that makes an object, and to one that fills the static fields of a class.
export const constructorName = ".ctor";
export const initializerName = ".cctor";

export class MethodBody implements ImplicitlyCopyable {
    readonly locals: Run<Local>;
    readonly code: InstructionId;
    // How many jump targets the code has. They are counted from 0 in each method.
    readonly targets: uint32;

    constructor(locals: Run<Local>, code: InstructionId, targets: uint32) {
        this.locals = locals;
        this.code = code;
        this.targets = targets;
    }
}

export class Method implements ImplicitlyCopyable {
    readonly owner: DefinitionId;
    // The wanted name. The printer makes it unique.
    readonly name: string;
    readonly signature: Signature;
    // The source file, or null for a method that no source has.
    readonly path: string | null;
    // Null until the body is translated.
    readonly body: MethodBody | null;

    constructor(owner: DefinitionId, name: string, signature: Signature, path: string | null, body: MethodBody | null) {
        this.owner = owner;
        this.name = name;
        this.signature = signature;
        this.path = path;
        this.body = body;
    }
}
