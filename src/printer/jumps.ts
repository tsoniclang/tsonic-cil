import { Uint32Vector } from "@base/uint32-vector";
import { appendRow, createList, type List, replaceRow, rowAt, rowCount } from "@platform/list";
import { Error, type ImplicitlyCopyable, move, type mut, type uint32 } from "@platform/core";
import { Bytes } from "../../metadata/bytes.js";
import { ilLeave, type OpCode } from "../../metadata/opcode.js";
import type { TargetId } from "../tree/instruction.js";

// A place in code whose jumps have no length yet: so many bytes of other instructions, and so many jumps.
export class Point implements ImplicitlyCopyable {
    readonly bytes: uint32;
    readonly jumps: uint32;

    constructor(bytes: uint32, jumps: uint32) {
        this.bytes = bytes;
        this.jumps = jumps;
    }
}

class JumpRow implements ImplicitlyCopyable {
    readonly at: uint32;
    readonly code: OpCode;
    readonly target: TargetId;

    constructor(at: uint32, code: OpCode, target: TargetId) {
        this.at = at;
        this.code = code;
        this.target = target;
    }
}

const shortSize: uint32 = 2;
const longSize: uint32 = 5;

// The bytes of a method without its jumps.
export class Code {
    bytes: Bytes;
    private jumps: List<JumpRow>;
    private targets: List<Point | null>;
    // By number of jumps: how many bytes the ones before take. Known after `measure`.
    private before: Uint32Vector;

    constructor(targets: uint32) {
        this.bytes = new Bytes();
        this.jumps = createList<JumpRow>();
        this.targets = createList<Point | null>();
        this.before = new Uint32Vector(0xffff_ffff);
        for (let target: uint32 = 0; target < targets; target += 1) appendRow<Point | null>(this.targets, null);
    }

    here(): Point { return new Point(this.bytes.count(), rowCount(this.jumps)); }
    jump(this: mut<Code>, code: OpCode, target: TargetId): void { appendRow(this.jumps, new JumpRow(this.bytes.count(), code, target)); }

    mark(this: mut<Code>, target: TargetId): void {
        const here = this.here();
        replaceRow<Point | null>(this.targets, target.position, here);
    }

    // The offset of a place in the finished code.
    offset(point: Point): uint32 { return point.bytes + this.before.at(point.jumps); }

    private goal(jump: JumpRow): uint32 {
        const point = rowAt(this.targets, jump.target.position);
        if (point === null) throw new Error("A jump to a place that is not in the code");
        return this.offset(point);
    }

    private short(position: uint32): boolean { return this.before.at(position + 1) - this.before.at(position) === shortSize; }

    // Whether one byte says how far the jump goes, from its end.
    private near(position: uint32): boolean {
        const jump = rowAt(this.jumps, position);
        const end = jump.at + this.before.at(position) + shortSize;
        const goal = this.goal(jump);
        return goal >= end ? goal - end < 128 : end - goal <= 128;
    }

    // Every jump starts with its short form. One that does not reach gets the long form, which can move others too far.
    // The result is the size of the code.
    measure(this: mut<Code>): uint32 {
        const count = rowCount(this.jumps);
        for (let position: uint32 = 0; position <= count; position += 1) this.before.append(position * shortSize);
        let changed = true;
        while (changed) {
            changed = false;
            let sum: uint32 = 0;
            let next = new Uint32Vector(count + 1);
            for (let position: uint32 = 0; position < count; position += 1) {
                next.append(sum);
                const short = this.short(position);
                const stays = short && this.near(position);
                if (short && !stays) changed = true;
                sum += stays ? shortSize : longSize;
            }
            next.append(sum);
            this.before = move(next);
        }
        return this.offset(this.here());
    }

    write(output: mut<Bytes>): void {
        let done: uint32 = 0;
        for (let position: uint32 = 0; position < rowCount(this.jumps); position += 1) {
            const jump = rowAt(this.jumps, position);
            for (; done < jump.at; done += 1) output.byte(this.bytes.at(done));
            const goal = this.goal(jump);
            const start = jump.at + this.before.at(position);
            if (this.short(position)) {
                // The short form of each jump is 13 below the long one, except for `leave`.
                output.byte(jump.code.same(ilLeave) ? 0xde : jump.code.code - 13);
                output.byte(goal - start - shortSize);
            } else {
                output.byte(jump.code.code);
                output.word(goal - start - longSize);
            }
        }
        for (; done < this.bytes.count(); done += 1) output.byte(this.bytes.at(done));
    }
}
