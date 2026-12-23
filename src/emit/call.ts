import { Id } from "@base/id";
import type { Call, Target } from "@core/call";
import { ExternalKey, InstanceKey } from "@core/key";
import type { Taken } from "@core/place";
import type { CallSignature } from "@core/signature";
import { Slot } from "@core/slot";
import { Error, is, type mut, type uint32 } from "@platform/core";
import { ilCall, ilLoadObject, ilPop } from "../../metadata/opcode.js";
import { passAddress } from "../layout/result.js";
import { Content } from "../layout/shape.js";
import { Invoke, WithType } from "../tree/instruction.js";
import { type Frame, LateCall } from "./frame.js";
import { taken, takenAddress } from "./place.js";
import type { Source } from "./source.js";

function inputAt(source: Source, operation: Call, position: uint32): Taken {
    return source.code.body.rows.taken.at(source.code.body.rows.pool.at(operation.inputs, position));
}

// What a function of the program gets: a value, the address of a large one, or a loan.
function pass(frame: mut<Frame>, source: Source, value: Taken, content: Content): void {
    const constant = !is<Id<Slot>>(value);
    const address = content.mode.owned() ? frame.link.layout.passing(content).same(passAddress) : constant;
    if (address) takenAddress(frame, source, value, content.type);
    else taken(frame, source, value);
}

// What a function of .NET gets: the value, also of a loan for reading.
function hand(frame: mut<Frame>, source: Source, value: Taken, content: Content): void {
    taken(frame, source, value);
    if (content.mode.owned() || !is<Id<Slot>>(value)) return;
    const type = frame.link.type(content.type);
    frame.add(new WithType(ilLoadObject, type));
}

function signatureOf(source: Source, target: Target): CallSignature {
    if (is<Id<InstanceKey>>(target)) return source.program.rows.instances.at(target).signature;
    if (is<Id<ExternalKey>>(target)) return source.program.rows.externals.at(target).signature;
    throw new Error("Not written yet: a call of a value, a member or a resource");
}

// Leaves the result on the stack, or gives what is missing for a result at an address.
export function call(frame: mut<Frame>, source: Source, operation: Call): LateCall | null {
    const target = operation.target;
    const signature = signatureOf(source, target);
    const native = is<Id<ExternalKey>>(target);
    for (let position: uint32 = 0; position < operation.inputs.count; position += 1) {
        const value = inputAt(source, operation, position);
        const content = frame.link.input(signature, position);
        if (native) hand(frame, source, value, content);
        else pass(frame, source, value, content);
    }
    if (is<Id<ExternalKey>>(target)) {
        const method = frame.link.external(target);
        frame.add(new Invoke(ilCall, method));
        return null;
    }
    if (!is<Id<InstanceKey>>(target)) throw new Error("An open call in a program");
    const invoke = new Invoke(ilCall, frame.link.method(target));
    const result = new Content(signature.result, signature.content);
    if (!frame.link.layout.passing(result).same(passAddress)) {
        frame.add(invoke);
        return null;
    }
    const type = frame.link.type(result.type);
    return new LateCall(frame.link.tree.instructions.add(invoke), type);
}

// Takes away the result of a call that nothing uses.
export function dropResult(frame: mut<Frame>, source: Source, operation: Call, late: LateCall | null): void {
    const signature = signatureOf(source, operation.target);
    if (late !== null) frame.finishCall(late, false);
    if (!frame.link.layout.shapes.nothing(signature.result)) frame.run(ilPop);
}
