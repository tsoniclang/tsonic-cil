import { type Block } from "@core/block";
import { BreakExit, Choose, ContinueExit, type Control, type Exit, Leave, Loop, ReturnExit, Scope } from "@core/control";
import type { SlotId } from "@core/slot";
import { Error, is, type mut, type uint32 } from "@platform/core";
import { ilJump, ilJumpFalse, ilLoadInput, ilReturn, ilStoreObject } from "../../metadata/opcode.js";
import { passAddress } from "../layout/result.js";
import { Content } from "../layout/shape.js";
import { WithInput, WithType } from "../tree/instruction.js";
import { type Frame, Held, LoopTargets } from "./frame.js";
import { loadSlot, operand } from "./place.js";
import type { Source } from "./source.js";

// Translates the operations of a block. It belongs to `body`, and the files must not import each other in a circle.
export interface Blocks {
    block(this: mut<Blocks>, block: Block): void;
}
