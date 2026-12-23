import { Arithmetic, Compare, type Compute, Convert, Find, Not, Unary } from "@core/compute";
import { ScalarConstant } from "@core/constant";
import { Id } from "@base/id";
import type { Origin } from "@core/origin";

import { type Operand, Place } from "@core/place";
import { NumericDomain } from "@names/standard";
import { Error, is, type mut } from "@platform/core";
import { opDivide, opRemainder, opShiftLeft, opShiftRight } from "@syntax/operators";
import { signedInteger } from "@types/numbers";
import { compareIdentity, compareText, compareTruth, type PlainSubject, relationEqual, relationNotEqual, NumericOperation } from "@types/operators";
import { ilCall, ilCompareEqual } from "../../metadata/opcode.js";
import { equalTexts } from "../runtime/framework.js";
import { Invoke } from "../tree/instruction.js";
import type { Frame } from "./frame.js";
import { arithmetic, checkCount, compareNumbers, convert, opposite, single } from "./number.js";
import { operand, placeAddress } from "./place.js";
import type { Source } from "./source.js";

// Whether the operand is a constant that .NET can divide by: not zero, and not -1.
function divisible(source: Source, value: Operand, domain: NumericDomain): boolean {
    if (is<Id<Place>>(value)) return false;
    const constant = source.program.rows.constants.at(value);
    if (!is<ScalarConstant>(constant)) return false;
    const bits = constant.value.bits;
    if (bits.low === 0 && bits.high === 0) return false;
    return !signedInteger(domain) || bits.low !== 0xffff_ffff;
}

function binary(frame: mut<Frame>, source: Source, operation: Arithmetic, origin: Origin): void {
    const operator = operation.operator;
    operand(frame, source, operation.left);
    operand(frame, source, operation.right);
    if (operation.fails && (operator.same(opShiftLeft) || operator.same(opShiftRight))) checkCount(frame, operation.domain, origin);
    const divides = operator.same(opDivide) || operator.same(opRemainder);
    const plain = divides && divisible(source, operation.right, operation.domain);
    arithmetic(frame, new NumericOperation(operator, operation.domain, operation.policy), origin, operation.fails, plain);
}

// Two loans of an object. A shared object is one reference, and a value is one address.
function identity(frame: mut<Frame>, source: Source, value: Operand): void {
    if (!is<Id<Place>>(value)) throw new Error("Expected an object");
    if (frame.link.layout.shapes.classAt(source.place(value).type).shared()) operand(frame, source, value);
    else placeAddress(frame, source, value);
}

function comparePlain(frame: mut<Frame>, source: Source, operation: Compare, subject: PlainSubject): void {
    if (!operation.relation.same(relationEqual) && !operation.relation.same(relationNotEqual)) throw new Error("Not written yet: an order of texts");
    if (subject.same(compareIdentity)) {
        identity(frame, source, operation.left);
        identity(frame, source, operation.right);
    } else {
        operand(frame, source, operation.left);
        operand(frame, source, operation.right);
    }
    if (subject.same(compareText)) {
        const method = equalTexts(frame.link.tree);
        frame.add(new Invoke(ilCall, method));
    } else if (subject.same(compareTruth) || subject.same(compareIdentity)) frame.run(ilCompareEqual);
    if (operation.relation.same(relationNotEqual)) opposite(frame);
}

// Leaves the result on the stack.
export function compute(frame: mut<Frame>, source: Source, operation: Compute, origin: Origin): void {
    if (is<Arithmetic>(operation)) binary(frame, source, operation, origin);
    else if (is<Unary>(operation)) {
        operand(frame, source, operation.operand);
        single(frame, new NumericOperation(operation.operator, operation.domain, operation.policy), origin, operation.fails);
    } else if (is<Compare>(operation)) {
        const subject = operation.subject;
        if (!is<NumericDomain>(subject)) {
            comparePlain(frame, source, operation, subject);
            return;
        }
        operand(frame, source, operation.left);
        operand(frame, source, operation.right);
        compareNumbers(frame, operation.relation, subject);
    } else if (is<Not>(operation)) {
        operand(frame, source, operation.operand);
        opposite(frame);
    } else if (is<Convert>(operation)) {
        operand(frame, source, operation.operand);
        convert(frame, operation, origin);
    } else if (is<Find>(operation)) {
        throw new Error("Not written yet: a map lookup");
    } else throw new Error("Not written yet: a check of an index, or a test of a union");
}
