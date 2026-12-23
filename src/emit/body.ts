import type { Block } from "@core/block";
import type { Build } from "@core/build";
import { Call } from "@core/call";
import type { Compute } from "@core/compute";
import { Choose, Leave, Loop, Scope } from "@core/control";
import { resultOf } from "@core/inputs";
import { rootScope, type ScopeId } from "@core/marks";
import type { Operation, OperationId } from "@core/operation";
import type { SlotId } from "@core/slot";
import { type Transfer, Write } from "@core/transfer";
import type { Facts, Verified } from "@core/verified";
import { type borrow, Error, is, type mut, type uint32 } from "@platform/core";
import type { Program } from "@program/program";
import { ilJump, ilJumpFalse } from "../../metadata/opcode.js";
import { passAddress } from "../layout/result.js";
import { Content } from "../layout/shape.js";
import type { TargetId } from "../tree/instruction.js";
import type { MethodBody } from "../tree/method.js";
import { build } from "./build.js";
import { call, dropResult } from "./call.js";
import { compute } from "./compute.js";
import { end, leave } from "./control.js";
import { Frame, Held, InputHome, type LateCall, LoopTargets } from "./frame.js";
import type { Link } from "./link.js";
import { loadSlot, operand } from "./place.js";
import { plainRelease } from "./release.js";
import { give } from "./result.js";
import { Source } from "./source.js";
import { transfer } from "./transfer.js";

// Translates the operations of one body in their order.
class Writer {
    private frame: mut<Frame, frame>;
    private readonly source: borrow<Source, source>;

    constructor(frame: mut<Frame>, source: Source) {
        this.frame = frame;
        this.source = source;
    }

    // The slots that the caller fills, and the place for a large result.
    inputs(this: mut<Writer>): void {
        const rows = this.source.code.body.inputs;
        for (let position: uint32 = 0; position < rows.count; position += 1) {
            const slot = this.source.code.body.rows.pool.at(rows, position);
            const content = this.source.content(slot);
            const address = this.frame.link.layout.passing(content).same(passAddress);
            this.frame.place(slot, new InputHome(position, address));
        }
        const result = this.source.code.body.result;
        if (result === null || !this.frame.link.layout.passing(new Content(result.type, result.content)).same(passAddress)) return;
        const given = this.source.last();
        if (given !== null) this.frame.place(given, new InputHome(rows.count, true));
    }

    // Whether control reaches the end of the block.
    block(this: mut<Writer>, block: Block): boolean {
        for (let position: uint32 = 0; position < block.count; position += 1) {
            const id = this.source.code.body.rows.operation(block, position);
            this.operation(id);
            if (this.source.code.facts.operations.at(id).completes) continue;
            if (position + 1 < block.count) this.frame.cut = true;
            return false;
        }
        return true;
    }

    private operation(this: mut<Writer>, id: OperationId): void {
        const operation = this.source.code.body.rows.operations.at(id).operation;
        if (is<Scope>(operation)) {
            this.releases(operation.mark);
            this.block(operation.body);
        } else if (is<Choose>(operation)) this.choose(operation);
        else if (is<Loop>(operation)) this.loop(operation);
        else if (is<Leave>(operation)) leave(this.frame, this.source, operation.exit);
        else if (is<Write>(operation)) transfer(this.frame, this.source, id, operation);
        else this.simple(id, operation);
    }

    // Everything that a way out releases gives only storage back.
    releases(scope: ScopeId): void {
        const facts: borrow<Facts> = this.source.code.facts;
        const exits = facts.scopes.at(scope);
        for (let position: uint32 = 0; position < exits.count; position += 1) {
            const list = facts.exits.at(facts.pool.at(exits, position)).releases;
            if (list !== null && !plainRelease(facts, list)) throw new Error("Not written yet: a release");
        }
    }

    // An operation without blocks. Its result goes to the slot, or waits for its use.
    private simple(this: mut<Writer>, id: OperationId, operation: Operation): void {
        const result = resultOf(operation);
        const origin = this.source.code.body.rows.operations.at(id).origin;
        if (is<Build>(operation)) {
            build(this.frame, this.source, operation);
            return;
        }
        if (is<Call>(operation) && result === null) {
            const late = call(this.frame, this.source, operation);
            dropResult(this.frame, this.source, operation, late);
            return;
        }
        this.frame.enter();
        let late: LateCall | null = null;
        if (is<Call>(operation)) late = call(this.frame, this.source, operation);
        else if (is<Compute>(operation)) compute(this.frame, this.source, operation, origin);
        else if (is<Transfer>(operation)) transfer(this.frame, this.source, id, operation);
        else throw new Error("Not written yet: a protected body or a wait");
        if (result !== null) give(this.frame, this.source, result, late);
        else {
            const code = this.frame.leave();
            this.frame.include(code);
        }
    }

    // One side of a branch. The temporary that both sides write is left on the stack.
    private side(this: mut<Writer>, block: Block): SlotId | null {
        this.frame.branch = null;
        this.block(block);
        const slot = this.frame.branch;
        if (slot === null || !this.frame.holds(slot)) return null;
        loadSlot(this.frame, this.source, slot);
        return slot;
    }

    private choose(this: mut<Writer>, operation: Choose): void {
        const other = this.frame.target();
        const after = this.frame.target();
        this.frame.enter();
        operand(this.frame, this.source, operation.test);
        this.frame.jump(ilJumpFalse, other);
        const yes = this.side(operation.yes);
        if (operation.no.count !== 0) this.frame.jump(ilJump, after);
        this.frame.mark(other);
        const no = this.side(operation.no);
        if (operation.no.count !== 0) this.frame.mark(after);
        const code = this.frame.leave();
        const slot = yes === null ? no : yes;
        this.frame.branch = slot;
        if (slot === null) this.frame.include(code);
        else this.frame.hold(slot, new Held(code, null));
    }

    private loop(this: mut<Writer>, operation: Loop): void {
        const start: TargetId = this.frame.target();
        const next = this.frame.target();
        const after = this.frame.target();
        this.frame.openLoop(operation.mark, new LoopTargets(next, after));
        this.frame.mark(start);
        this.block(operation.body);
        this.frame.mark(next);
        this.block(operation.step);
        this.frame.jump(ilJump, start);
        this.frame.mark(after);
    }
}

export function translate(link: mut<Link>, program: Program, code: Verified): MethodBody {
    const source = new Source(program, code);
    let frame = new Frame(link, code.body.rows.slots.count(), code.body.rows.loops.count());
    let writer = new Writer(frame, source);
    writer.inputs();
    writer.releases(rootScope());
    writer.block(code.body.root);
    end(frame, source);
    return frame.finish();
}
