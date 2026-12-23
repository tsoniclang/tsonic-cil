import { Begin, type Build, Complete } from "@core/build";
import { Error, is, type mut } from "@platform/core";
import { ilNewObject } from "../../metadata/opcode.js";
import { Invoke } from "../tree/instruction.js";
import { type Frame, Held } from "./frame.js";
import { fill } from "./result.js";
import type { Source } from "./source.js";

// Makes the storage of an object. Its fields are written as places.
export function build(frame: mut<Frame>, source: Source, operation: Build): void {
    // Release and use of the object follow from the plan. A value is there as soon as its fields are.
    if (is<Complete>(operation)) return;
    if (!is<Begin>(operation)) throw new Error("Not written yet: an array, a function value, an interface value or a union");
    if (!frame.link.layout.shapes.classAt(operation.type).shared()) return;
    const creator = frame.link.creator(operation.type);
    frame.enter();
    frame.add(new Invoke(ilNewObject, creator));
    const code = frame.leave();
    fill(frame, source, source.destination(operation.result), new Held(code, null));
}
