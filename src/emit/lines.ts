import type { Origin } from "@core/origin";
import type { mut } from "@platform/core";
import type { Program } from "@program/program";
import type { ModuleId } from "@source/project";
import { Spot } from "../tree/instruction.js";
import type { Frame } from "./frame.js";

// Says which part of the source the next instructions belong to. A debugger can stop there.
export function markSource(frame: mut<Frame>, program: Program, module: ModuleId, origin: Origin): void {
    const site = program.site(origin);
    // A method has one source file.
    if (!site.module.same(module)) return;
    const start = program.position(module, site.start);
    const end = program.position(module, site.end);
    frame.add(new Spot(start.line + 1, start.column + 1, end.line + 1, end.column + 1));
}
