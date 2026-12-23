import type { Origin } from "@core/origin";
import type { mut } from "@platform/core";
import { ilCall } from "../../metadata/opcode.js";
import type { ImportedMethod } from "../tree/member.js";
import type { Id } from "@base/id";
import { Invoke, WithNumber, WithText } from "../tree/instruction.js";
import type { Frame } from "./frame.js";

// Calls an operation of the runtime that can fail. Its operands are on the stack, and the place in the source follows.
export function callAt(frame: mut<Frame>, method: Id<ImportedMethod>, origin: Origin): void {
    const site = frame.link.program.site(origin);
    const position = frame.link.program.position(site.module, site.start);
    const path = frame.link.program.rows.modules.at(site.module).path;
    frame.add(new WithText(path));
    frame.add(new WithNumber(position.line + 1));
    frame.add(new WithNumber(position.column + 1));
    frame.add(new Invoke(ilCall, method));
}
