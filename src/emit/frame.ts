import { Id } from "@base/id";
import { IdList } from "@base/id-list";
import { Uint32Vector } from "@base/uint32-vector";
import type { LoopId } from "@core/marks";
import type { Slot, SlotId } from "@core/slot";
import { appendRow, createList, exchangeRow, type List, replaceRow, rowAt, rowCount } from "@platform/list";
import { Error, type ImplicitlyCopyable, type mut, type uint32 } from "@platform/core";
import { type OpCode, ilLoadLocal, ilLoadLocalAddress, ilStoreLocal } from "../../metadata/opcode.js";
import { type Instruction, type InstructionId, Jump, Local, type LocalId, Mark, Plain, Target, type TargetId, WithLocal } from "../tree/instruction.js";
import { MethodBody } from "../tree/method.js";
import type { ClrTypeId } from "../tree/type.js";
import type { Link } from "./link.js";

// Where a slot of the program is.
export class LocalHome implements ImplicitlyCopyable {
    readonly local: LocalId;

    constructor(local: LocalId) { this.local = local; }
}

export class InputHome implements ImplicitlyCopyable {
    readonly position: uint32;
    // The input is the address of the value.
    readonly address: boolean;

    constructor(position: uint32, address: boolean) {
        this.position = position;
        this.address = address;
    }
}

export type Home = LocalHome | InputHome;

// A call that writes its result to an address. All inputs are on the stack, except this address.
export class LateCall implements ImplicitlyCopyable {
    readonly call: InstructionId;
    readonly type: ClrTypeId;

    constructor(call: InstructionId, type: ClrTypeId) {
        this.call = call;
        this.type = type;
    }
}

// The value of a temporary that is written where it is used.
export class Held implements ImplicitlyCopyable {
    readonly code: InstructionId;
    readonly late: LateCall | null;

    constructor(code: InstructionId, late: LateCall | null) {
        this.code = code;
        this.late = late;
    }
}

export class LoopTargets implements ImplicitlyCopyable {
    readonly next: TargetId;
    readonly end: TargetId;

    constructor(next: TargetId, end: TargetId) {
        this.next = next;
        this.end = end;
    }
}

// The instructions of one body while it is translated.
export class Frame {
    link: mut<Link>;
    private code: IdList<Instruction>;
    // Where the instructions of each open group begin.
    private starts: Uint32Vector;
    private locals: IdList<Local>;
    private targets: uint32;
    // By slot.
    private homes: List<Home | null>;
    private held: List<Held | null>;
    private loops: List<LoopTargets | null>;
    // The temporary that a store gave its value last. It can be the value of a branch.
    branch: SlotId | null;
    // Slots that got a held value, in this order. Some of them are not held any more.
    pending: IdList<Slot>;

    constructor(link: mut<Link>, slots: uint32, loops: uint32) {
        this.link = link;
        this.code = new IdList<Instruction>();
        this.starts = new Uint32Vector(0xffff_ffff);
        this.locals = new IdList<Local>();
        this.targets = 0;
        this.homes = createList<Home | null>();
        this.held = createList<Held | null>();
        this.loops = createList<LoopTargets | null>();
        this.branch = null;
        this.pending = new IdList<Slot>();
        for (let slot: uint32 = 0; slot < slots; slot += 1) {
            appendRow<Home | null>(this.homes, null);
            appendRow<Held | null>(this.held, null);
        }
        for (let loop: uint32 = 0; loop < loops; loop += 1) appendRow<LoopTargets | null>(this.loops, null);
    }

    include(this: mut<Frame>, id: InstructionId): void { this.code.append(id); }

    add(this: mut<Frame>, row: Instruction): void {
        const id = this.link.tree.instructions.add(row);
        this.include(id);
    }

    run(this: mut<Frame>, code: OpCode): void { this.add(new Plain(code)); }

    // What follows belongs to a group of its own until `leave`.
    enter(this: mut<Frame>): void { this.starts.append(this.code.count()); }

    leave(this: mut<Frame>): InstructionId {
        const start = this.starts.pop();
        let inside = new IdList<Instruction>();
        for (let position = start; position < this.code.count(); position += 1) inside.append(this.code.at(position));
        this.code.truncate(start);
        return this.link.tree.group(inside);
    }

    // Locals and targets are counted from 0 in each method.
    local(this: mut<Frame>, name: string | null, type: ClrTypeId): LocalId {
        const position = this.locals.count();
        this.locals.append(this.link.tree.locals.add(new Local(name, type)));
        return new Id<Local>(position);
    }

    target(this: mut<Frame>): TargetId {
        const id = new Id<Target>(this.targets);
        this.targets += 1;
        return id;
    }

    // Takes the value from the stack and gives its address.
    settle(this: mut<Frame>, type: ClrTypeId): void {
        const local = this.local(null, type);
        this.add(new WithLocal(ilStoreLocal, local));
        this.add(new WithLocal(ilLoadLocalAddress, local));
    }

    jump(this: mut<Frame>, code: OpCode, target: TargetId): void { this.add(new Jump(code, target)); }
    mark(this: mut<Frame>, target: TargetId): void { this.add(new Mark(target)); }

    place(this: mut<Frame>, slot: SlotId, home: Home): void { replaceRow<Home | null>(this.homes, slot.position, home); }
    home(slot: SlotId): Home | null { return rowAt(this.homes, slot.position); }

    hold(this: mut<Frame>, slot: SlotId, value: Held): void {
        if (this.holds(slot)) throw new Error("A temporary that got two values");
        replaceRow<Held | null>(this.held, slot.position, value);
        this.pending.append(slot);
    }

    holds(slot: SlotId): boolean { return rowAt(this.held, slot.position) !== null; }

    // The value of the temporary, or null if it has a place. It can be asked for once.
    release(this: mut<Frame>, slot: SlotId): Held | null {
        if (!this.holds(slot)) return null;
        return exchangeRow<Held | null>(this.held, slot.position, null);
    }

    // Finishes a call whose result has no place yet. The address of the result is left, or its value.
    finishCall(this: mut<Frame>, late: LateCall, address: boolean): void {
        const local = this.local(null, late.type);
        this.add(new WithLocal(ilLoadLocalAddress, local));
        this.include(late.call);
        this.add(new WithLocal(address ? ilLoadLocalAddress : ilLoadLocal, local));
    }

    openLoop(this: mut<Frame>, loop: LoopId, targets: LoopTargets): void { replaceRow<LoopTargets | null>(this.loops, loop.position, targets); }

    loop(loop: LoopId): LoopTargets {
        const targets = rowAt(this.loops, loop.position);
        if (targets === null) throw new Error("A way out of a loop that is not open");
        return targets;
    }

    finish(this: mut<Frame>): MethodBody {
        if (this.starts.count() !== 0) throw new Error("The body is not complete");
        for (let slot: uint32 = 0; slot < rowCount(this.held); slot += 1) {
            if (rowAt(this.held, slot) !== null) throw new Error("A value that nothing uses");
        }
        const locals = this.link.tree.locals.run(this.locals);
        const code = this.link.tree.group(this.code);
        return new MethodBody(locals, code, this.targets);
    }
}
