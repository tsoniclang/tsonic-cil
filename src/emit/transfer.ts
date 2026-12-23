import { Id } from "@base/id";
import type { OperationId } from "@core/operation";
import { Slot } from "@core/slot";
import { Borrow, Copy, Move, type Transfer, Write } from "@core/transfer";
import { Error, is, type mut } from "@platform/core";
import { type Frame, Held } from "./frame.js";
import { afterStore, beforeStore, placeAddress, placeValue, taken } from "./place.js";
import { plainRelease } from "./release.js";
import { fill } from "./result.js";
import type { Source } from "./source.js";

function store(frame: mut<Frame>, source: Source, id: OperationId, operation: Write): void {
    const previous = source.code.facts.operations.at(id).previous;
    if (previous !== null && !plainRelease(source.code.facts, previous)) throw new Error("Not written yet: a release");
    const place = source.place(operation.place);
    const root = place.root;
    const value = operation.value;
    if (place.steps.count === 0 && is<Id<Slot>>(root)) {
        if (source.nested(root)) {
            frame.enter();
            taken(frame, source, value);
            const code = frame.leave();
            frame.hold(root, new Held(code, null));
            frame.branch = root;
            return;
        }
        // The object was built in this slot.
        if (is<Id<Slot>>(value) && !source.destination(value).same(value)) return;
        if (is<Id<Slot>>(value) && source.once(root)) {
            const held = frame.release(value);
            if (held !== null) {
                fill(frame, source, root, held);
                return;
            }
        }
    }
    beforeStore(frame, source, place);
    taken(frame, source, value);
    afterStore(frame, source, place);
}

// Leaves the value or the loan on the stack.
export function transfer(frame: mut<Frame>, source: Source, id: OperationId, operation: Transfer): void {
    if (is<Move>(operation)) placeValue(frame, source, operation.place);
    else if (is<Copy>(operation)) placeValue(frame, source, operation.place);
    else if (is<Borrow>(operation)) placeAddress(frame, source, operation.place);
    else if (is<Write>(operation)) store(frame, source, id, operation);
}
