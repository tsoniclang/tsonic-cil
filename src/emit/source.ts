import { Id } from "@base/id";
import { type Uint32Vector, zeros } from "@base/uint32-vector";
import type { BodyRows } from "@core/body";
import { Begin } from "@core/build";
import { Leave, ReturnExit } from "@core/control";
import { type OperationId, OperationRow } from "@core/operation";
import { type Place, type PlaceId, type Step, stepType } from "@core/place";
import { Slot, type SlotId, SlotUse } from "@core/slot";
import { Write } from "@core/transfer";
import type { Verified } from "@core/verified";
import { type borrow, is, type mut, type uint32 } from "@platform/core";
import { type Nesting, nesting } from "@program/nesting";
import type { Program } from "@program/program";
import type { TypeId } from "@types/type-rows";
import { Content } from "../layout/shape.js";

// The body that is translated, with the answers about it. Nothing here changes.
export class Source {
    readonly program: borrow<Program, program>;
    readonly code: borrow<Verified, code>;
    private readonly nesting: Nesting;
    // By slot: how many operations write the whole slot.
    private writes: Uint32Vector;
    // By temporary with an object that is built: the slot that gets it, plus one.
    private destinations: Uint32Vector;
    // The slot of the last `return`, plus one.
    private returned: uint32;

    constructor(program: Program, code: Verified) {
        this.program = program;
        this.code = code;
        this.nesting = nesting(code);
        this.writes = zeros(code.body.rows.slots.count());
        this.destinations = zeros(code.body.rows.slots.count());
        this.returned = 0;
        const count = code.body.rows.operations.count();
        for (let position: uint32 = 0; position < count; position += 1) this.count(code.body.rows, new Id<OperationRow>(position));
        for (let position: uint32 = 0; position < count; position += 1) this.connect(code, new Id<OperationRow>(position));
    }

    private count(this: mut<Source>, rows: BodyRows, id: OperationId): void {
        const operation = rows.operations.at(id).operation;
        if (is<Leave>(operation)) {
            const exit = operation.exit;
            const value = is<ReturnExit>(exit) ? exit.value : null;
            if (value !== null && value.position >= this.returned) this.returned = value.position + 1;
        }
        if (is<Begin>(operation)) this.destinations.replace(operation.result.position, operation.result.position + 1);
        if (!is<Write>(operation)) return;
        const place = rows.places.at(operation.place);
        const root = place.root;
        if (place.steps.count !== 0 || !is<Id<Slot>>(root)) return;
        const writes = this.writes.at(root.position) + 1;
        this.writes.replace(root.position, writes);
    }

    // An object that is made for a slot is built in this slot, if nobody can see the slot before the object is complete.
    private connect(this: mut<Source>, code: Verified, id: OperationId): void {
        const rows: borrow<BodyRows> = code.body.rows;
        const operation = rows.operations.at(id).operation;
        if (!is<Write>(operation) || code.facts.operations.at(id).previous !== null) return;
        const place = rows.places.at(operation.place);
        const root = place.root;
        const value = operation.value;
        if (place.steps.count !== 0 || !is<Id<Slot>>(root) || !is<Id<Slot>>(value) || !this.once(root)) return;
        if (this.destinations.at(value.position) === value.position + 1) this.destinations.replace(value.position, root.position + 1);
    }

    slot(id: SlotId): Slot { return this.code.body.rows.slots.at(id); }
    place(id: PlaceId): Place { return this.code.body.rows.places.at(id); }
    step(place: Place, position: uint32): Step { return this.code.body.rows.steps.at(this.code.body.rows.pool.at(place.steps, position)); }

    content(id: SlotId): Content {
        const slot = this.slot(id);
        return new Content(slot.type, slot.content);
    }

    name(id: SlotId): string | null {
        const name = this.slot(id).name;
        return name === null ? null : name.text;
    }

    // Whether the value of a temporary is written where it is used.
    nested(id: SlotId): boolean { return this.nesting.nests(id); }

    // Whether one store gives the slot its value, and no caller did it before.
    once(id: SlotId): boolean { return is<SlotUse>(this.slot(id).role) && this.writes.at(id.position) === 1; }

    // The slot in which the object of this one is built.
    destination(id: SlotId): SlotId {
        const known = this.destinations.at(id.position);
        return known === 0 ? id : new Id<Slot>(known - 1);
    }

    // The slot of the last `return`, or null. The place that the caller gives for a large result stands for it.
    last(): SlotId | null { return this.returned === 0 ? null : new Id<Slot>(this.returned - 1); }

    // The type of the place after so many of its steps.
    typeAfter(place: Place, steps: uint32): TypeId {
        if (steps !== 0) return stepType(this.step(place, steps - 1));
        const root = place.root;
        return is<Id<Slot>>(root) ? this.slot(root).type : this.program.rows.moduleConstants.at(root).type;
    }
}
