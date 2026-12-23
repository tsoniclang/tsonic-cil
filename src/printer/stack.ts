import { type Uint32Vector, zeros } from "@base/uint32-vector";
import { Error, type mut, type uint32 } from "@platform/core";
import type { TargetId } from "../tree/instruction.js";

// How many values are on the stack. Two ways to one target with different numbers are a defect of the emitter.
export class Depth {
    private now: uint32;
    // Whether control reaches the instruction that comes next.
    private reached: boolean;
    // By target: the depth there plus one, or zero before a way to it was seen.
    private targets: Uint32Vector;
    most: uint32;

    constructor(targets: uint32) {
        this.now = 0;
        this.reached = true;
        this.targets = zeros(targets);
        this.most = 0;
    }

    step(this: mut<Depth>, takes: uint32, gives: uint32): void {
        if (!this.reached) return;
        if (takes > this.now) throw new Error("An instruction takes more than the stack has");
        this.now = this.now - takes + gives;
        if (this.now > this.most) this.most = this.now;
    }

    // A way to the target with this many values.
    private agree(this: mut<Depth>, target: TargetId, depth: uint32): void {
        const known = this.targets.at(target.position);
        if (known === 0) this.targets.replace(target.position, depth + 1);
        else if (known !== depth + 1) throw new Error("Two ways to one place with different stacks");
    }

    jump(this: mut<Depth>, target: TargetId): void {
        const now = this.now;
        if (this.reached) this.agree(target, now);
    }

    // A way out of a protected body, which takes nothing with it.
    leave(this: mut<Depth>, target: TargetId): void {
        if (this.reached) this.agree(target, 0);
        this.stop();
    }

    mark(this: mut<Depth>, target: TargetId): void {
        this.jump(target);
        const known = this.targets.at(target.position);
        this.reached = known !== 0;
        if (known !== 0) this.now = known - 1;
    }

    // The next instruction is not reached from here.
    stop(this: mut<Depth>): void { this.reached = false; }

    // The end of a method, which may leave nothing behind.
    end(this: mut<Depth>): void {
        if (this.reached && this.now !== 0) throw new Error("Values that nothing takes");
        this.stop();
    }

    // A handler begins with a stack of its own.
    open(this: mut<Depth>, depth: uint32): void {
        this.reached = true;
        this.now = depth;
        if (depth > this.most) this.most = depth;
    }
}
