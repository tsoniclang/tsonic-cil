import { Id } from "@base/id";
import { FieldStep, type Operand, Place, type PlaceId, type Taken, TargetStep } from "@core/place";
import { Slot, type SlotId } from "@core/slot";
import { Error, is, type mut, type uint32 } from "@platform/core";
import type { TypeId } from "@types/type-rows";
import { ilLoadField, ilLoadFieldAddress, ilLoadInput, ilLoadInputAddress, ilLoadLocal, ilLoadLocalAddress, ilLoadObject, ilLoadStatic, ilLoadStaticAddress, ilStoreField, ilStoreInput, ilStoreLocal, ilStoreObject } from "../../metadata/opcode.js";
import { WithField, WithInput, WithLocal, WithType } from "../tree/instruction.js";
import { constantValue, immediate } from "./constant.js";
import { type Frame, type Home, InputHome, LocalHome } from "./frame.js";
import type { Source } from "./source.js";

// Where a slot is. A local is made when it is used for the first time.
export function homeOf(frame: mut<Frame>, source: Source, slot: SlotId): Home {
    const real = source.destination(slot);
    const known = frame.home(real);
    if (known !== null) return known;
    const type = frame.link.content(source.content(real));
    const home = new LocalHome(frame.local(source.name(real), type));
    frame.place(real, home);
    return home;
}

// The value or the loan in the slot.
export function loadSlot(frame: mut<Frame>, source: Source, slot: SlotId): void {
    const held = frame.release(slot);
    if (held !== null) {
        frame.include(held.code);
        const late = held.late;
        if (late !== null) frame.finishCall(late, false);
        return;
    }
    const home = homeOf(frame, source, slot);
    if (is<LocalHome>(home)) {
        frame.add(new WithLocal(ilLoadLocal, home.local));
        return;
    }
    frame.add(new WithInput(ilLoadInput, home.position));
    if (!home.address) return;
    const type = frame.link.type(source.slot(slot).type);
    frame.add(new WithType(ilLoadObject, type));
}

// The address of a slot with a value.
function slotAddress(frame: mut<Frame>, source: Source, slot: SlotId): void {
    const held = frame.release(slot);
    if (held !== null) {
        frame.include(held.code);
        const late = held.late;
        const type = frame.link.content(source.content(slot));
        if (late !== null) frame.finishCall(late, true);
        else frame.settle(type);
        return;
    }
    const home = homeOf(frame, source, slot);
    if (is<LocalHome>(home)) frame.add(new WithLocal(ilLoadLocalAddress, home.local));
    else frame.add(new WithInput(home.address ? ilLoadInput : ilLoadInputAddress, home.position));
}

// The address of what is reached after so many steps.
function reach(frame: mut<Frame>, source: Source, place: Place, steps: uint32): void {
    if (steps === 0) {
        const root = place.root;
        if (is<Id<Slot>>(root)) slotAddress(frame, source, root);
        else {
            const field = frame.link.constant(root);
            frame.add(new WithField(ilLoadStaticAddress, field));
        }
        return;
    }
    const step = source.step(place, steps - 1);
    if (is<TargetStep>(step)) load(frame, source, place, steps - 1);
    else if (is<FieldStep>(step)) {
        owner(frame, source, place, steps - 1);
        const field = frame.link.field(source.typeAfter(place, steps - 1), step.position);
        frame.add(new WithField(ilLoadFieldAddress, field));
    } else throw new Error("Not written yet: a step of a place");
}

// The object whose field is used: the reference to it, or the address of a value.
function owner(frame: mut<Frame>, source: Source, place: Place, steps: uint32): void {
    if (frame.link.layout.shapes.classAt(source.typeAfter(place, steps)).shared()) load(frame, source, place, steps);
    else reach(frame, source, place, steps);
}

// The value or the loan that is stored after so many steps.
function load(frame: mut<Frame>, source: Source, place: Place, steps: uint32): void {
    if (steps === 0) {
        const root = place.root;
        if (is<Id<Slot>>(root)) {
            loadSlot(frame, source, root);
            return;
        }
        const value = source.program.rows.moduleConstants.at(root).value;
        if (immediate(source.program, value)) constantValue(frame, source.program, value);
        else {
            const field = frame.link.constant(root);
            frame.add(new WithField(ilLoadStatic, field));
        }
        return;
    }
    const step = source.step(place, steps - 1);
    if (is<FieldStep>(step)) {
        owner(frame, source, place, steps - 1);
        const field = frame.link.field(source.typeAfter(place, steps - 1), step.position);
        frame.add(new WithField(ilLoadField, field));
        return;
    }
    reach(frame, source, place, steps);
    const type = frame.link.type(source.typeAfter(place, steps));
    frame.add(new WithType(ilLoadObject, type));
}

export function placeAddress(frame: mut<Frame>, source: Source, id: PlaceId): void {
    const place = source.place(id);
    reach(frame, source, place, place.steps.count);
}

export function placeValue(frame: mut<Frame>, source: Source, id: PlaceId): void {
    const place = source.place(id);
    load(frame, source, place, place.steps.count);
}

// What a store needs on the stack below the value.
export function beforeStore(frame: mut<Frame>, source: Source, place: Place): void {
    const root = place.root;
    if (place.steps.count === 0 && is<Id<Slot>>(root)) {
        const home = homeOf(frame, source, root);
        if (is<InputHome>(home) && home.address) frame.add(new WithInput(ilLoadInput, home.position));
        return;
    }
    const last = place.steps.count - 1;
    if (is<FieldStep>(source.step(place, last))) owner(frame, source, place, last);
    else reach(frame, source, place, place.steps.count);
}

// Takes the value from the stack.
export function afterStore(frame: mut<Frame>, source: Source, place: Place): void {
    const root = place.root;
    if (place.steps.count === 0 && is<Id<Slot>>(root)) {
        const home = homeOf(frame, source, root);
        if (is<LocalHome>(home)) {
            frame.add(new WithLocal(ilStoreLocal, home.local));
            return;
        }
        if (!home.address) {
            frame.add(new WithInput(ilStoreInput, home.position));
            return;
        }
    } else {
        const last = place.steps.count - 1;
        const step = source.step(place, last);
        if (is<FieldStep>(step)) {
            const field = frame.link.field(source.typeAfter(place, last), step.position);
            frame.add(new WithField(ilStoreField, field));
            return;
        }
    }
    const type = frame.link.type(place.type);
    frame.add(new WithType(ilStoreObject, type));
}

export function operand(frame: mut<Frame>, source: Source, value: Operand): void {
    if (is<Id<Place>>(value)) placeValue(frame, source, value);
    else constantValue(frame, source.program, value);
}

// The value or the loan that an operation takes.
export function taken(frame: mut<Frame>, source: Source, value: Taken): void {
    if (is<Id<Slot>>(value)) loadSlot(frame, source, value);
    else constantValue(frame, source.program, value);
}

// The address of a value of this type that an operation takes, also of a constant where a loan is expected.
export function takenAddress(frame: mut<Frame>, source: Source, value: Taken, type: TypeId): void {
    if (is<Id<Slot>>(value)) {
        slotAddress(frame, source, value);
        return;
    }
    constantValue(frame, source.program, value);
    const stored = frame.link.type(type);
    frame.settle(stored);
}
