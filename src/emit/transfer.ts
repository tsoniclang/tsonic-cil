import { Id } from "@base/id";
import type { OperationId } from "@core/operation";
import { FieldStep, type Place, type Taken } from "@core/place";
import { Slot } from "@core/slot";
import { Borrow, Copy, Move, type Transfer, Write } from "@core/transfer";
import { Error, is, type mut } from "@platform/core";
import { type Frame, Held } from "./frame.js";
import { afterStore, beforeStore, placeAddress, placeValue, taken, takenAddress } from "./place.js";
import { plainRelease } from "./release.js";
import { fill } from "./result.js";
import type { Source } from "./source.js";

// Whether the place contains a loan.
function lent(frame: Frame, source: Source, place: Place): boolean {
    const root = place.root;
    const count = place.steps.count;
    if (count === 0) return is<Id<Slot>>(root) && !source.slot(root).content.owned();
    const step = source.step(place, count - 1);
    if (!is<FieldStep>(step)) return false;
    return !frame.link.layout.shapes.field(source.program, source.typeAfter(place, count - 1), step.position).content.owned();
}

// The value that the place gets. A constant that is lent has an address in this body, and no loan of it leaves the body.
function stored(frame: mut<Frame>, source: Source, place: Place, value: Taken): void {
    if (is<Id<Slot>>(value) || !lent(frame, source, place)) taken(frame, source, value);
    else takenAddress(frame, source, value, place.type);
}

function store(frame: mut<Frame>, source: Source, id: OperationId, operation: Write): void {
    const previous = source.code.facts.operations.at(id).previous;
    if (previous !== null && !plainRelease(source.code.facts, previous)) throw new Error("Not written yet: a release");
    const place = source.place(operation.place);
    const root = place.root;
    const value = operation.value;
    if (place.steps.count === 0 && is<Id<Slot>>(root)) {
        if (source.nested(root)) {
            frame.enter();
            stored(frame, source, place, value);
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
    stored(frame, source, place, value);
    afterStore(frame, source, place);
}

// Leaves the value or the loan on the stack.
export function transfer(frame: mut<Frame>, source: Source, id: OperationId, operation: Transfer): void {
    if (is<Move>(operation)) placeValue(frame, source, operation.place);
    else if (is<Copy>(operation)) placeValue(frame, source, operation.place);
    else if (is<Borrow>(operation)) placeAddress(frame, source, operation.place);
    else if (is<Write>(operation)) store(frame, source, id, operation);
}
