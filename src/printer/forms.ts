import { Error, type ImplicitlyCopyable, is, type uint32 } from "@platform/core";
import { ilLoadInput, ilLoadInputAddress, ilLoadLocal, ilLoadLocalAddress, ilStoreInput, ilStoreLocal, type OpCode } from "../../metadata/opcode.js";
import { elementBoolean, elementFloat32, elementFloat64, elementInt16, elementInt32, elementInt64, elementInt8, elementUInt16, elementUInt32, elementUInt64, elementUInt8 } from "../../metadata/signature.js";
import { BlockType, type ClrType, DefinedType, ImportedType, PlainType } from "../tree/type.js";

// Whether a value of the type is a reference to an object.
function isObject(type: ClrType): boolean {
    if (is<PlainType>(type) || is<BlockType>(type)) return true;
    if (is<DefinedType>(type)) return !type.value;
    return is<ImportedType>(type) && !type.value;
}

// The instruction that reads a value of this type at an address, or zero if there is no special one.
export function loadForm(type: ClrType): uint32 {
    if (is<PlainType>(type)) {
        const element = type.element;
        if (element === elementInt8) return 0x46;
        if (element === elementUInt8 || element === elementBoolean) return 0x47;
        if (element === elementInt16) return 0x48;
        if (element === elementUInt16) return 0x49;
        if (element === elementInt32) return 0x4a;
        if (element === elementUInt32) return 0x4b;
        if (element === elementInt64 || element === elementUInt64) return 0x4c;
        if (element === elementFloat32) return 0x4e;
        if (element === elementFloat64) return 0x4f;
    }
    return isObject(type) ? 0x50 : 0;
}

// The instruction that writes one.
export function storeForm(type: ClrType): uint32 {
    if (is<PlainType>(type)) {
        const element = type.element;
        if (element === elementInt8 || element === elementUInt8 || element === elementBoolean) return 0x52;
        if (element === elementInt16 || element === elementUInt16) return 0x53;
        if (element === elementInt32 || element === elementUInt32) return 0x54;
        if (element === elementInt64 || element === elementUInt64) return 0x55;
        if (element === elementFloat32) return 0x56;
        if (element === elementFloat64) return 0x57;
    }
    return isObject(type) ? 0x51 : 0;
}

// The instructions for a slot with a small position: the first of four, or zero, and the one with one byte.
export class SlotForm implements ImplicitlyCopyable {
    readonly first: uint32;
    readonly byte: uint32;

    constructor(first: uint32, byte: uint32) {
        this.first = first;
        this.byte = byte;
    }
}

export function slotForm(code: OpCode): SlotForm {
    if (code.same(ilLoadInput)) return new SlotForm(0x02, 0x0e);
    if (code.same(ilLoadInputAddress)) return new SlotForm(0, 0x0f);
    if (code.same(ilStoreInput)) return new SlotForm(0, 0x10);
    if (code.same(ilLoadLocal)) return new SlotForm(0x06, 0x11);
    if (code.same(ilLoadLocalAddress)) return new SlotForm(0, 0x12);
    if (code.same(ilStoreLocal)) return new SlotForm(0x0a, 0x13);
    throw new Error("Not an instruction for a slot");
}
