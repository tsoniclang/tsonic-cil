import { AggregateConstant, type ConstantId, ScalarConstant, TextConstant } from "@core/constant";
import { domainFloat32, domainFloat64, domainInt64, domainUInt64, NumericDomain } from "@names/standard";
import { Error, is, type mut, type uint32 } from "@platform/core";
import type { Program } from "@program/program";
import type { Scalar } from "@types/value";
import { ilLoadDouble, ilLoadLocal, ilLoadLocalAddress, ilLoadSingle, ilLoadWide, ilNewObject, ilStoreField, ilStoreLocal } from "../../metadata/opcode.js";
import { type Instruction, Invoke, WithBits, WithField, WithLocal, WithNumber, WithText } from "../tree/instruction.js";
import type { Frame } from "./frame.js";

function scalar(value: Scalar): Instruction {
    const subject = value.kind.subject;
    const bits = value.bits;
    if (is<NumericDomain>(subject)) {
        if (subject.same(domainFloat64)) return new WithBits(ilLoadDouble, bits.high, bits.low);
        if (subject.same(domainFloat32)) return new WithBits(ilLoadSingle, 0, bits.low);
        if (subject.same(domainInt64) || subject.same(domainUInt64)) return new WithBits(ilLoadWide, bits.high, bits.low);
    }
    return new WithNumber(bits.low);
}

// The fields of an object one after the other.
function object(frame: mut<Frame>, program: Program, constant: AggregateConstant): void {
    const shared = frame.link.layout.shapes.classAt(constant.type).shared();
    const type = frame.link.type(constant.type);
    const local = frame.local(null, type);
    if (shared) {
        const creator = frame.link.creator(constant.type);
        frame.add(new Invoke(ilNewObject, creator));
        frame.add(new WithLocal(ilStoreLocal, local));
    }
    for (let position: uint32 = 0; position < constant.components.count; position += 1) {
        const part = program.rows.pool.at(constant.components, position);
        frame.add(new WithLocal(shared ? ilLoadLocal : ilLoadLocalAddress, local));
        constantValue(frame, program, part);
        const field = frame.link.field(constant.type, position);
        frame.add(new WithField(ilStoreField, field));
    }
    frame.add(new WithLocal(ilLoadLocal, local));
}

export function constantValue(frame: mut<Frame>, program: Program, id: ConstantId): void {
    const constant = program.rows.constants.at(id);
    if (is<ScalarConstant>(constant)) frame.add(scalar(constant.value));
    else if (is<TextConstant>(constant)) frame.add(new WithText(constant.value));
    else if (is<AggregateConstant>(constant)) object(frame, program, constant);
    else throw new Error("Not written yet: a constant");
}

// Whether the value is written where it is used.
export function immediate(program: Program, id: ConstantId): boolean {
    const constant = program.rows.constants.at(id);
    return is<ScalarConstant>(constant) || is<TextConstant>(constant);
}
