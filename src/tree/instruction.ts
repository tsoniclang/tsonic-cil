import type { Id } from "@base/id";
import type { OpCode } from "../../metadata/opcode.js";
import type { ImplicitlyCopyable, uint32 } from "@platform/core";
import type { Callee, FieldId } from "./member.js";
import type { Run } from "./rows.js";
import type { ClrTypeId } from "./type.js";

// A local variable of a method.
export class Local implements ImplicitlyCopyable {
    // The name in the source, or null for one that the backend made.
    readonly name: string | null;
    readonly type: ClrTypeId;

    constructor(name: string | null, type: ClrTypeId) {
        this.name = name;
        this.type = type;
    }
}

export type LocalId = Id<Local>;

// Where a jump goes. The depth of the stack there is the same on every way.
export class Target implements ImplicitlyCopyable {
    constructor() {}
}

export type TargetId = Id<Target>;

export class Plain implements ImplicitlyCopyable {
    readonly code: OpCode;

    constructor(code: OpCode) { this.code = code; }
}

export class WithNumber implements ImplicitlyCopyable {
    readonly value: uint32;

    constructor(value: uint32) { this.value = value; }
}

// 64 bits, as a number or as the bits of a float.
export class WithBits implements ImplicitlyCopyable {
    readonly code: OpCode;
    readonly high: uint32;
    readonly low: uint32;

    constructor(code: OpCode, high: uint32, low: uint32) {
        this.code = code;
        this.high = high;
        this.low = low;
    }
}

export class WithLocal implements ImplicitlyCopyable {
    readonly code: OpCode;
    readonly local: LocalId;

    constructor(code: OpCode, local: LocalId) {
        this.code = code;
        this.local = local;
    }
}

export class WithInput implements ImplicitlyCopyable {
    readonly code: OpCode;
    readonly position: uint32;

    constructor(code: OpCode, position: uint32) {
        this.code = code;
        this.position = position;
    }
}

export class Jump implements ImplicitlyCopyable {
    readonly code: OpCode;
    readonly target: TargetId;

    constructor(code: OpCode, target: TargetId) {
        this.code = code;
        this.target = target;
    }
}

export class Invoke implements ImplicitlyCopyable {
    readonly code: OpCode;
    readonly callee: Callee;

    constructor(code: OpCode, callee: Callee) {
        this.code = code;
        this.callee = callee;
    }
}

export class WithField implements ImplicitlyCopyable {
    readonly code: OpCode;
    readonly field: FieldId;

    constructor(code: OpCode, field: FieldId) {
        this.code = code;
        this.field = field;
    }
}

export class WithType implements ImplicitlyCopyable {
    readonly code: OpCode;
    readonly type: ClrTypeId;

    constructor(code: OpCode, type: ClrTypeId) {
        this.code = code;
        this.type = type;
    }
}

export class WithText implements ImplicitlyCopyable {
    readonly text: string;

    constructor(text: string) { this.text = text; }
}

// The place that jumps to this target reach.
export class Mark implements ImplicitlyCopyable {
    readonly target: TargetId;

    constructor(target: TargetId) { this.target = target; }
}

// What follows is the code of this part of the source. Lines and columns are counted from 1.
export class Spot implements ImplicitlyCopyable {
    readonly line: uint32;
    readonly column: uint32;
    readonly endLine: uint32;
    readonly endColumn: uint32;

    constructor(line: uint32, column: uint32, endLine: uint32, endColumn: uint32) {
        this.line = line;
        this.column = column;
        this.endLine = endLine;
        this.endColumn = endColumn;
    }
}

// Instructions in order, as one.
export class Group implements ImplicitlyCopyable {
    readonly items: Run<Instruction>;

    constructor(items: Run<Instruction>) { this.items = items; }
}

class RegionKind implements ImplicitlyCopyable {
    readonly label: string;

    constructor(label: string) { this.label = label; }
    same(other: RegionKind): boolean { return this.label === other.label; }
}

export type { RegionKind };

// The handler begins with the error on the stack.
export const regionCatch = new RegionKind("catch");
// The handler runs on every way out of the body.
export const regionFinally = new RegionKind("finally");
// The handler runs if the body fails.
export const regionFault = new RegionKind("fault");

// A protected body and what stands beside it. Both end with an instruction that leaves them.
export class Region implements ImplicitlyCopyable {
    readonly kind: RegionKind;
    readonly body: InstructionId;
    readonly handler: InstructionId;
    // The errors that are caught, or null for another kind.
    readonly type: ClrTypeId | null;

    constructor(kind: RegionKind, body: InstructionId, handler: InstructionId, type: ClrTypeId | null) {
        this.kind = kind;
        this.body = body;
        this.handler = handler;
        this.type = type;
    }
}

export type Instruction = Plain | WithNumber | WithBits | WithLocal | WithInput | Jump | Invoke | WithField | WithType | WithText | Mark | Spot | Group | Region;
export type InstructionId = Id<Instruction>;
