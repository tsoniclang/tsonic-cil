import type { Id } from "@base/id";
import { IdList } from "@base/id-list";
import type { ImplicitlyCopyable, mut, uint32 } from "@platform/core";
import { elementInt32, elementText, elementUInt32 } from "../../metadata/signature.js";
import { ImportedMethod } from "../tree/member.js";
import type { Tree } from "../tree/tree.js";
import { Assembly, type ClrType, Imported, ImportedType } from "../tree/type.js";
import { typeException } from "./framework.js";

// What the runtime assembly offers to generated code.
const runtimeAssembly = new Assembly("Tsonic.Runtime", 1, 0, 0);
const typeNumber = new ImportedType(new Imported(runtimeAssembly, "Tsonic.Runtime", "Number"), false);
const typeStart = new ImportedType(new Imported(runtimeAssembly, "Tsonic.Runtime", "Start"), false);

// An operation on numbers that needs a check. It has one form for each type that it is defined for.
class NumberMethod implements ImplicitlyCopyable {
    readonly name: string;
    // The path, the line and the column of its place in the source follow after so many operands.
    readonly operands: uint32;

    constructor(name: string, operands: uint32) {
        this.name = name;
        this.operands = operands;
    }
}

export type { NumberMethod };

export const numberAdd = new NumberMethod("Add", 2);
export const numberSubtract = new NumberMethod("Subtract", 2);
export const numberMultiply = new NumberMethod("Multiply", 2);
export const numberNegate = new NumberMethod("Negate", 1);
export const numberDivide = new NumberMethod("Divide", 2);
export const numberDivideChecked = new NumberMethod("DivideChecked", 2);
export const numberRemainder = new NumberMethod("Remainder", 2);
export const numberShiftLeft = new NumberMethod("ShiftLeft", 2);
export const numberToInt8 = new NumberMethod("ToInt8", 1);
export const numberToInt16 = new NumberMethod("ToInt16", 1);
export const numberToInt32 = new NumberMethod("ToInt32", 1);
export const numberToInt64 = new NumberMethod("ToInt64", 1);
export const numberToUInt8 = new NumberMethod("ToUInt8", 1);
export const numberToUInt16 = new NumberMethod("ToUInt16", 1);
export const numberToUInt32 = new NumberMethod("ToUInt32", 1);
export const numberToUInt64 = new NumberMethod("ToUInt64", 1);
const numberCount = new NumberMethod("Count", 2);

function numberMember(tree: mut<Tree>, method: NumberMethod, operand: uint32, second: uint32, result: uint32): Id<ImportedMethod> {
    let inputs = new IdList<ClrType>();
    inputs.append(tree.plain(operand));
    if (method.operands === 2) inputs.append(tree.plain(second));
    inputs.append(tree.plain(elementText));
    inputs.append(tree.plain(elementUInt32));
    inputs.append(tree.plain(elementUInt32));
    const given = tree.plain(result);
    const signature = tree.signature(inputs, given);
    const owner = tree.types.add(typeNumber);
    return tree.imports.add(new ImportedMethod(owner, method.name, signature));
}

// The form for operands of this type.
export function numberOperation(tree: mut<Tree>, method: NumberMethod, operand: uint32): Id<ImportedMethod> {
    return numberMember(tree, method, operand, operand, operand);
}

export function numberShift(tree: mut<Tree>, operand: uint32): Id<ImportedMethod> {
    return numberMember(tree, numberShiftLeft, operand, elementUInt32, operand);
}

export function numberConversion(tree: mut<Tree>, method: NumberMethod, from: uint32, to: uint32): Id<ImportedMethod> {
    return numberMember(tree, method, from, from, to);
}

export function shiftCount(tree: mut<Tree>): Id<ImportedMethod> {
    return numberMember(tree, numberCount, elementUInt32, elementUInt32, elementUInt32);
}

// Start.Uncaught(error)
export function uncaught(tree: mut<Tree>): Id<ImportedMethod> {
    let inputs = new IdList<ClrType>();
    inputs.append(tree.types.add(typeException));
    const result = tree.plain(elementInt32);
    const signature = tree.signature(inputs, result);
    const owner = tree.types.add(typeStart);
    return tree.imports.add(new ImportedMethod(owner, "Uncaught", signature));
}
