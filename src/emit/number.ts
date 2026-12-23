import type { Id } from "@base/id";
import type { Convert } from "@core/compute";
import type { Origin } from "@core/origin";
import { domainFloat32, domainFloat64, domainInt16, domainInt32, domainInt64, domainInt8, domainUInt16, domainUInt32, domainUInt64, domainUInt8, type NumericDomain } from "@names/standard";
import { Error, type mut, type uint32 } from "@platform/core";
import { type NumericOperator, opAdd, opBitAnd, opBitOr, opBitXor, opComplement, opDivide, opMultiply, opNegate, opPositive, opRemainder, opShiftLeft, opShiftRight, opSubtract } from "@syntax/operators";
import { floating } from "@types/domains";
import { signedInteger, widthOf } from "@types/numbers";
import { modeChecked, type NumericOperation, type Relation, relationEqual, relationGreater, relationGreaterEqual, relationLess, relationLessEqual, relationNotEqual } from "@types/operators";
import { ilAdd, ilAnd, ilCompareEqual, ilCompareGreater, ilCompareGreaterUnsigned, ilCompareLess, ilCompareLessUnsigned, ilDivide, ilDivideUnsigned, ilInvert, ilMultiply, ilNegate, ilOr, ilRemainder, ilRemainderUnsigned, ilShiftLeft, ilShiftRight, ilShiftRightUnsigned, ilSubtract, ilToDouble, ilToInt16, ilToInt32, ilToInt64, ilToInt8, ilToSingle, ilToUInt16, ilToUInt32, ilToUInt64, ilToUInt8, ilUnsignedToFloat, ilXor, type OpCode } from "../../metadata/opcode.js";
import { numberElement } from "../layout/shape.js";
import { numberAdd, numberConversion, numberDivide, numberDivideChecked, type NumberMethod, numberMultiply, numberNegate, numberOperation, numberRemainder, numberShift, numberSubtract, numberToInt16, numberToInt32, numberToInt64, numberToInt8, numberToUInt16, numberToUInt32, numberToUInt64, numberToUInt8, shiftCount } from "../runtime/catalog.js";
import { WithNumber } from "../tree/instruction.js";
import type { ImportedMethod } from "../tree/member.js";
import { callAt } from "./fault.js";
import type { Frame } from "./frame.js";

// Smaller integers are on the stack as an `int32` with their value.
function carrier(domain: NumericDomain): NumericDomain { return widthOf(domain) < 32 ? domainInt32 : domain; }

function conversionCode(to: NumericDomain): OpCode {
    if (to.same(domainInt8)) return ilToInt8;
    if (to.same(domainInt16)) return ilToInt16;
    if (to.same(domainInt32)) return ilToInt32;
    if (to.same(domainInt64)) return ilToInt64;
    if (to.same(domainUInt8)) return ilToUInt8;
    if (to.same(domainUInt16)) return ilToUInt16;
    return to.same(domainUInt32) ? ilToUInt32 : ilToUInt64;
}

function conversionMethod(to: NumericDomain): NumberMethod {
    if (to.same(domainInt8)) return numberToInt8;
    if (to.same(domainInt16)) return numberToInt16;
    if (to.same(domainInt32)) return numberToInt32;
    if (to.same(domainInt64)) return numberToInt64;
    if (to.same(domainUInt8)) return numberToUInt8;
    if (to.same(domainUInt16)) return numberToUInt16;
    return to.same(domainUInt32) ? numberToUInt32 : numberToUInt64;
}

function plainCode(operator: NumericOperator, unsigned: boolean): OpCode {
    if (operator.same(opAdd)) return ilAdd;
    if (operator.same(opSubtract)) return ilSubtract;
    if (operator.same(opMultiply)) return ilMultiply;
    if (operator.same(opDivide)) return unsigned ? ilDivideUnsigned : ilDivide;
    if (operator.same(opRemainder)) return unsigned ? ilRemainderUnsigned : ilRemainder;
    if (operator.same(opBitAnd)) return ilAnd;
    if (operator.same(opBitOr)) return ilOr;
    if (operator.same(opBitXor)) return ilXor;
    if (operator.same(opShiftLeft)) return ilShiftLeft;
    if (operator.same(opShiftRight)) return unsigned ? ilShiftRightUnsigned : ilShiftRight;
    throw new Error("Expected an operator with two operands");
}

function checkedMethod(operator: NumericOperator): NumberMethod {
    if (operator.same(opAdd)) return numberAdd;
    if (operator.same(opSubtract)) return numberSubtract;
    if (operator.same(opMultiply)) return numberMultiply;
    if (operator.same(opNegate)) return numberNegate;
    throw new Error("Expected an operator with a check");
}

// Brings a result on the stack back into the range of a small type: its low bits, or a check.
function small(frame: mut<Frame>, domain: NumericDomain, checked: boolean, origin: Origin): void {
    if (widthOf(domain) >= 32) return;
    if (!checked) frame.run(conversionCode(domain));
    else {
        const method = numberConversion(frame.link.tree, conversionMethod(domain), numberElement(domainInt32), numberElement(domain));
        callAt(frame, method, origin);
    }
}

function divide(frame: mut<Frame>, operation: NumericOperation, origin: Origin, plain: boolean): void {
    const domain = operation.domain;
    const wide = carrier(domain);
    const unsigned = !signedInteger(domain);
    const checked = operation.policy.same(modeChecked);
    if (plain) frame.run(plainCode(operation.operator, unsigned));
    else {
        const negative = checked && signedInteger(domain) && widthOf(domain) >= 32;
        const kind = operation.operator.same(opRemainder) ? numberRemainder : negative ? numberDivideChecked : numberDivide;
        const method = numberOperation(frame.link.tree, kind, numberElement(wide));
        callAt(frame, method, origin);
    }
    // Only the smallest value divided by -1 leaves the type.
    if (operation.operator.same(opDivide) && !unsigned && !plain) small(frame, domain, checked, origin);
}

// The count of a shift is on the stack above the value.
export function checkCount(frame: mut<Frame>, domain: NumericDomain, origin: Origin): void {
    frame.add(new WithNumber(widthOf(domain)));
    const method = shiftCount(frame.link.tree);
    callAt(frame, method, origin);
}

function shiftLeft(frame: mut<Frame>, operation: NumericOperation, origin: Origin, fails: boolean): void {
    const domain = operation.domain;
    const checked = fails && operation.policy.same(modeChecked);
    if (!checked || widthOf(domain) < 32) {
        frame.run(ilShiftLeft);
        small(frame, domain, checked, origin);
        return;
    }
    const method = numberShift(frame.link.tree, numberElement(domain));
    callAt(frame, method, origin);
}

// The result of two operands on the stack. `plain` says that the right one is a constant that no division fails with.
export function arithmetic(frame: mut<Frame>, operation: NumericOperation, origin: Origin, fails: boolean, plain: boolean): void {
    const domain = operation.domain;
    const operator = operation.operator;
    if (floating(domain)) {
        frame.run(plainCode(operator, false));
        if (domain.same(domainFloat32)) frame.run(ilToSingle);
        return;
    }
    if (operator.same(opDivide) || operator.same(opRemainder)) {
        divide(frame, operation, origin, plain);
        return;
    }
    if (operator.same(opShiftLeft)) {
        shiftLeft(frame, operation, origin, fails);
        return;
    }
    const checked = fails && operation.policy.same(modeChecked);
    if (checked && widthOf(domain) >= 32) {
        const method = numberOperation(frame.link.tree, checkedMethod(operator), numberElement(domain));
        callAt(frame, method, origin);
        return;
    }
    frame.run(plainCode(operator, !signedInteger(domain)));
    // Bits and shifts to the right stay in the type.
    if (operator.same(opAdd) || operator.same(opSubtract) || operator.same(opMultiply)) small(frame, domain, checked, origin);
}

export function single(frame: mut<Frame>, operation: NumericOperation, origin: Origin, fails: boolean): void {
    const domain = operation.domain;
    if (operation.operator.same(opPositive)) return;
    if (operation.operator.same(opComplement)) {
        frame.run(ilInvert);
        small(frame, domain, false, origin);
        return;
    }
    const checked = fails && operation.policy.same(modeChecked);
    if (!checked || widthOf(domain) < 32) {
        frame.run(ilNegate);
        if (!floating(domain)) small(frame, domain, checked, origin);
        return;
    }
    const method = numberOperation(frame.link.tree, numberNegate, numberElement(domain));
    callAt(frame, method, origin);
}

// Whether every value of the first integer type is one of the second.
function included(from: NumericDomain, to: NumericDomain): boolean {
    if (signedInteger(from) === signedInteger(to)) return widthOf(from) <= widthOf(to);
    return signedInteger(to) && widthOf(from) < widthOf(to);
}

function toFloat(frame: mut<Frame>, from: NumericDomain, to: NumericDomain): void {
    if (!floating(from) && !signedInteger(from)) frame.run(ilUnsignedToFloat);
    frame.run(to.same(domainFloat32) ? ilToSingle : ilToDouble);
}

// The number on the stack as a number of another type.
export function convert(frame: mut<Frame>, conversion: Convert, origin: Origin): void {
    const from = conversion.from;
    const to = conversion.to;
    if (from.same(to)) return;
    if (floating(to)) {
        toFloat(frame, from, to);
        return;
    }
    let method: Id<ImportedMethod> | null = null;
    if (floating(from)) {
        if (from.same(domainFloat32)) frame.run(ilToDouble);
        if (conversion.fails) method = numberConversion(frame.link.tree, conversionMethod(to), numberElement(domainFloat64), numberElement(to));
    } else if (conversion.fails && conversion.policy.same(modeChecked) && !included(from, to)) {
        method = numberConversion(frame.link.tree, conversionMethod(to), numberElement(carrier(from)), numberElement(to));
    }
    if (method !== null) callAt(frame, method, origin);
    // The sign of the source decides how it is made wider.
    else if (!floating(from) && widthOf(to) === 64) frame.run(signedInteger(from) ? ilToInt64 : ilToUInt64);
    else frame.run(conversionCode(to));
}

// Leaves 1 or 0 for two numbers on the stack. The relation with "or equal" is the opposite of the other one, and for floats
// it takes the form that is true if one of the two is NaN.
export function compareNumbers(frame: mut<Frame>, relation: Relation, domain: NumericDomain): void {
    const float = floating(domain);
    const unsigned = !float && !signedInteger(domain) && widthOf(domain) >= 32;
    if (relation.same(relationEqual)) frame.run(ilCompareEqual);
    else if (relation.same(relationNotEqual)) {
        frame.run(ilCompareEqual);
        opposite(frame);
    } else if (relation.same(relationLess)) frame.run(unsigned ? ilCompareLessUnsigned : ilCompareLess);
    else if (relation.same(relationGreater)) frame.run(unsigned ? ilCompareGreaterUnsigned : ilCompareGreater);
    else if (relation.same(relationLessEqual)) {
        frame.run(unsigned || float ? ilCompareGreaterUnsigned : ilCompareGreater);
        opposite(frame);
    } else if (relation.same(relationGreaterEqual)) {
        frame.run(unsigned || float ? ilCompareLessUnsigned : ilCompareLess);
        opposite(frame);
    } else throw new Error("Unknown relation");
}

// Turns a truth value on the stack around.
export function opposite(frame: mut<Frame>): void {
    const zero: uint32 = 0;
    frame.add(new WithNumber(zero));
    frame.run(ilCompareEqual);
}
