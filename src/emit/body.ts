import type { Id } from "@base/id";
import type { Block } from "@core/block";
import type { Build } from "@core/build";
import { Call } from "@core/call";
import type { Compute } from "@core/compute";
import { ScalarConstant } from "@core/constant";
import { Choose, Leave, Loop, Scope } from "@core/control";
import { resultOf } from "@core/inputs";
import { rootScope, type ScopeId } from "@core/marks";
import type { Operation, OperationId } from "@core/operation";
import { type Operand, Place } from "@core/place";
import type { SlotId } from "@core/slot";
import { Pin, type Transfer, Unpin, Write } from "@core/transfer";
import type { Facts, Verified } from "@core/verified";
import { type borrow, Error, is, type mut, type uint32 } from "@platform/core";
import type { Program } from "@program/program";
import type { ModuleId } from "@source/project";
import { ilJump, ilJumpFalse, ilLoadNull, ilThrow } from "../../metadata/opcode.js";
import { passAddress } from "../layout/result.js";
import { Content } from "../layout/shape.js";
import type { TargetId } from "../tree/instruction.js";
import type { MethodBody } from "../tree/method.js";
import { build } from "./build.js";
import { call, dropResult } from "./call.js";
import { compute } from "./compute.js";
import { end, leave } from "./control.js";
import { Frame, Held, InputHome, type LateCall, LoopTargets } from "./frame.js";
import { markSource } from "./lines.js";
import type { Link } from "./link.js";
import { loadSlot, operand } from "./place.js";
import { plainRelease } from "./release.js";
import { fill, give } from "./result.js";
import { Source } from "./source.js";
import { transfer } from "./transfer.js";

// Translates the operations of one body in their order.
class Writer {
    private frame: mut<Frame, frame>;
    private readonly source: borrow<Source, source>;
    // Where the values that wait in this side of a branch begin in the list of the frame.
    private base: uint32;
    private readonly module: ModuleId;

    constructor(frame: mut<Frame>, source: Source, module: ModuleId) {
        this.frame = frame;
        this.source = source;
        this.base = 0;
        this.module = module;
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
            if (this.source.code.facts.operations.at(id).completes) this.operation(id);
            else {
                this.last(id);
                return false;
            }
        }
        return true;
    }

    // An operation after which control never goes on. What waits for a later one is computed before it.
    private last(this: mut<Writer>, id: OperationId): void {
        this.settle();
        this.operation(id);
        this.settle();
        this.frame.run(ilLoadNull);
        this.frame.run(ilThrow);
    }

    // Gives every value of this side of a branch that waits for its use a place of its own.
    private settle(this: mut<Writer>): void {
        for (let position = this.base; position < this.frame.pending.count(); position += 1) {
            const slot = this.frame.pending.at(position);
            const value = this.frame.release(slot);
            if (value !== null) fill(this.frame, this.source, slot, value);
        }
    }

    private operation(this: mut<Writer>, id: OperationId): void {
        const operation = this.source.code.body.rows.operations.at(id).operation;
        if (is<Scope>(operation)) {
            this.releases(operation.mark);
            this.block(operation.body);
            return;
        }
        if (is<Loop>(operation)) {
            this.loop(operation);
            return;
        }
        markSource(this.frame, this.source.program, this.module, this.source.code.body.rows.operations.at(id).origin);
        if (is<Choose>(operation)) this.choose(operation);
        else if (is<Leave>(operation)) leave(this.frame, this.source, operation.exit);
        else if (is<Write>(operation)) transfer(this.frame, this.source, id, operation);
        // A place that is held needs nothing in the output.
        else if (!is<Pin>(operation) && !is<Unpin>(operation)) this.simple(id, operation);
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
        const base = this.base;
        this.base = this.frame.pending.count();
        this.frame.branch = null;
        const ends = this.block(block);
        this.base = base;
        const slot = this.frame.branch;
        if (!ends || slot === null || !this.frame.holds(slot)) return null;
        loadSlot(this.frame, this.source, slot);
        return slot;
    }

    // The value of a test that is a constant, or null.
    private known(test: Operand): boolean | null {
        if (is<Id<Place>>(test)) return null;
        const constant = this.source.program.rows.constants.at(test);
        return is<ScalarConstant>(constant) ? constant.value.booleanValue() : null;
    }

    private choose(this: mut<Writer>, operation: Choose): void {
        const known = this.known(operation.test);
        if (known !== null) {
            this.block(known ? operation.yes : operation.no);
            return;
        }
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

export function translate(link: mut<Link>, program: Program, module: ModuleId, code: Verified): MethodBody {
    const source = new Source(program, code);
    let frame = new Frame(link, code.body.rows.slots.count(), code.body.rows.loops.count());
    let writer = new Writer(frame, source, module);
    writer.inputs();
    writer.releases(rootScope());
    writer.block(code.body.root);
    end(frame, source);
    return frame.finish();
}
