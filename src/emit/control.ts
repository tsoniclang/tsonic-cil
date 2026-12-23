import { BreakExit, ContinueExit, type Exit, ReturnExit } from "@core/control";
import type { SlotId } from "@core/slot";
import { Error, is, type mut } from "@platform/core";
import { ilJump, ilLoadInput, ilLoadNull, ilReturn, ilStoreObject, ilThrow } from "../../metadata/opcode.js";
import { passAddress } from "../layout/result.js";
import { WithInput, WithType } from "../tree/instruction.js";
import { type Frame, InputHome } from "./frame.js";
import { homeOf, loadSlot } from "./place.js";
import type { Source } from "./source.js";

// Returns the value of a result slot.
function giveBack(frame: mut<Frame>, source: Source, slot: SlotId): void {
    const content = source.content(slot);
    if (!frame.link.layout.passing(content).same(passAddress)) loadSlot(frame, source, slot);
    else {
        // The slot of the last `return` is the place that the caller gave.
        const home = homeOf(frame, source, slot);
        if (!is<InputHome>(home)) {
            frame.add(new WithInput(ilLoadInput, source.code.body.inputs.count));
            loadSlot(frame, source, slot);
            const type = frame.link.type(content.type);
            frame.add(new WithType(ilStoreObject, type));
        }
    }
    frame.run(ilReturn);
}

// Goes out of blocks. What they release is written before.
export function leave(frame: mut<Frame>, source: Source, exit: Exit): void {
    if (is<BreakExit>(exit)) {
        const end = frame.loop(exit.loop).end;
        frame.jump(ilJump, end);
    } else if (is<ContinueExit>(exit)) {
        const next = frame.loop(exit.loop).next;
        frame.jump(ilJump, next);
    } else if (is<ReturnExit>(exit)) {
        const value = exit.value;
        if (value === null) frame.run(ilReturn);
        else giveBack(frame, source, value);
    } else throw new Error("Not written yet: throw");
}

// Ends a method. A body that gives nothing can reach its end, and .NET wants an instruction there in any case.
export function end(frame: mut<Frame>, source: Source): void {
    if (source.code.body.result === null) {
        frame.run(ilReturn);
        return;
    }
    frame.run(ilLoadNull);
    frame.run(ilThrow);
}
