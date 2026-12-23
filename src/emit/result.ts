import type { SlotId } from "@core/slot";
import { is, type mut } from "@platform/core";
import { ilLoadInput, ilLoadLocalAddress, ilStoreInput, ilStoreLocal, ilStoreObject } from "../../metadata/opcode.js";
import { WithInput, WithLocal, WithType } from "../tree/instruction.js";
import { type Frame, Held, type LateCall, LocalHome } from "./frame.js";
import { homeOf } from "./place.js";
import type { Source } from "./source.js";

// Gives a slot its first value. No operation has seen the slot before, so a call can write its result into it.
export function fill(frame: mut<Frame>, source: Source, slot: SlotId, value: Held): void {
    const home = homeOf(frame, source, slot);
    const late = value.late;
    if (is<LocalHome>(home)) {
        frame.include(value.code);
        if (late === null) {
            frame.add(new WithLocal(ilStoreLocal, home.local));
            return;
        }
        frame.add(new WithLocal(ilLoadLocalAddress, home.local));
        frame.include(late.call);
        return;
    }
    if (late !== null) {
        frame.include(value.code);
        frame.add(new WithInput(ilLoadInput, home.position));
        frame.include(late.call);
        return;
    }
    if (home.address) frame.add(new WithInput(ilLoadInput, home.position));
    frame.include(value.code);
    if (!home.address) {
        frame.add(new WithInput(ilStoreInput, home.position));
        return;
    }
    const type = frame.link.type(source.slot(slot).type);
    frame.add(new WithType(ilStoreObject, type));
}

// The result of an operation that is complete: `frame.leave` gives its instructions.
export function give(frame: mut<Frame>, source: Source, slot: SlotId, late: LateCall | null): void {
    const value = new Held(frame.leave(), late);
    if (source.nested(slot)) frame.hold(slot, value);
    else fill(frame, source, slot, value);
}
