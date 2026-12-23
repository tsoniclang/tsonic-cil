import type { ImplicitlyCopyable, uint32 } from "@platform/core";

// An instruction of IL: its bytes, and how many values it takes from the stack and puts on it. A jump has its long form.
// The numbers of a call and of `ret` depend on the signature, so they are zero here.
class OpCode implements ImplicitlyCopyable {
    readonly label: string;
    // Two bytes if it is above 255, the first one in the high byte.
    readonly code: uint32;
    readonly takes: uint32;
    readonly gives: uint32;

    constructor(label: string, code: uint32, takes: uint32, gives: uint32) {
        this.label = label;
        this.code = code;
        this.takes = takes;
        this.gives = gives;
    }

    same(other: OpCode): boolean { return this.code === other.code; }
}

export type { OpCode };

export const ilNop = new OpCode("nop", 0x00, 0, 0);
export const ilLoadNull = new OpCode("ldnull", 0x14, 0, 1);
export const ilLoadNumber = new OpCode("ldc.i4", 0x20, 0, 1);
export const ilLoadWide = new OpCode("ldc.i8", 0x21, 0, 1);
export const ilLoadSingle = new OpCode("ldc.r4", 0x22, 0, 1);
export const ilLoadDouble = new OpCode("ldc.r8", 0x23, 0, 1);
export const ilDuplicate = new OpCode("dup", 0x25, 1, 2);
export const ilPop = new OpCode("pop", 0x26, 1, 0);
export const ilReturn = new OpCode("ret", 0x2a, 0, 0);
export const ilJump = new OpCode("br", 0x38, 0, 0);
export const ilJumpFalse = new OpCode("brfalse", 0x39, 1, 0);
export const ilJumpTrue = new OpCode("brtrue", 0x3a, 1, 0);
export const ilJumpEqual = new OpCode("beq", 0x3b, 2, 0);
export const ilJumpGreaterEqual = new OpCode("bge", 0x3c, 2, 0);
export const ilJumpGreater = new OpCode("bgt", 0x3d, 2, 0);
export const ilJumpLessEqual = new OpCode("ble", 0x3e, 2, 0);
export const ilJumpLess = new OpCode("blt", 0x3f, 2, 0);
export const ilJumpNotEqual = new OpCode("bne.un", 0x40, 2, 0);
export const ilJumpGreaterEqualUnsigned = new OpCode("bge.un", 0x41, 2, 0);
export const ilJumpGreaterUnsigned = new OpCode("bgt.un", 0x42, 2, 0);
export const ilJumpLessEqualUnsigned = new OpCode("ble.un", 0x43, 2, 0);
export const ilJumpLessUnsigned = new OpCode("blt.un", 0x44, 2, 0);
export const ilSwitch = new OpCode("switch", 0x45, 1, 0);
export const ilAdd = new OpCode("add", 0x58, 2, 1);
export const ilSubtract = new OpCode("sub", 0x59, 2, 1);
export const ilMultiply = new OpCode("mul", 0x5a, 2, 1);
export const ilDivide = new OpCode("div", 0x5b, 2, 1);
export const ilDivideUnsigned = new OpCode("div.un", 0x5c, 2, 1);
export const ilRemainder = new OpCode("rem", 0x5d, 2, 1);
export const ilRemainderUnsigned = new OpCode("rem.un", 0x5e, 2, 1);
export const ilAnd = new OpCode("and", 0x5f, 2, 1);
export const ilOr = new OpCode("or", 0x60, 2, 1);
export const ilXor = new OpCode("xor", 0x61, 2, 1);
export const ilShiftLeft = new OpCode("shl", 0x62, 2, 1);
export const ilShiftRight = new OpCode("shr", 0x63, 2, 1);
export const ilShiftRightUnsigned = new OpCode("shr.un", 0x64, 2, 1);
export const ilNegate = new OpCode("neg", 0x65, 1, 1);
export const ilInvert = new OpCode("not", 0x66, 1, 1);
export const ilToInt8 = new OpCode("conv.i1", 0x67, 1, 1);
export const ilToInt16 = new OpCode("conv.i2", 0x68, 1, 1);
export const ilToInt32 = new OpCode("conv.i4", 0x69, 1, 1);
export const ilToInt64 = new OpCode("conv.i8", 0x6a, 1, 1);
export const ilToSingle = new OpCode("conv.r4", 0x6b, 1, 1);
export const ilToDouble = new OpCode("conv.r8", 0x6c, 1, 1);
export const ilToUInt32 = new OpCode("conv.u4", 0x6d, 1, 1);
export const ilToUInt64 = new OpCode("conv.u8", 0x6e, 1, 1);
export const ilUnsignedToFloat = new OpCode("conv.r.un", 0x76, 1, 1);
export const ilToUInt16 = new OpCode("conv.u2", 0xd1, 1, 1);
export const ilToUInt8 = new OpCode("conv.u1", 0xd2, 1, 1);
export const ilLoadObject = new OpCode("ldobj", 0x71, 1, 1);
export const ilStoreObject = new OpCode("stobj", 0x81, 2, 0);
export const ilLoadText = new OpCode("ldstr", 0x72, 0, 1);
export const ilThrow = new OpCode("throw", 0x7a, 1, 0);
export const ilLoadField = new OpCode("ldfld", 0x7b, 1, 1);
export const ilLoadFieldAddress = new OpCode("ldflda", 0x7c, 1, 1);
export const ilStoreField = new OpCode("stfld", 0x7d, 2, 0);
export const ilLoadStatic = new OpCode("ldsfld", 0x7e, 0, 1);
export const ilLoadStaticAddress = new OpCode("ldsflda", 0x7f, 0, 1);
export const ilStoreStatic = new OpCode("stsfld", 0x80, 1, 0);
export const ilCall = new OpCode("call", 0x28, 0, 0);
export const ilCallVirtual = new OpCode("callvirt", 0x6f, 0, 0);
export const ilNewObject = new OpCode("newobj", 0x73, 0, 0);
export const ilLeave = new OpCode("leave", 0xdd, 0, 0);
export const ilEndFinally = new OpCode("endfinally", 0xdc, 0, 0);
export const ilCompareEqual = new OpCode("ceq", 0xfe01, 2, 1);
export const ilCompareGreater = new OpCode("cgt", 0xfe02, 2, 1);
export const ilCompareGreaterUnsigned = new OpCode("cgt.un", 0xfe03, 2, 1);
export const ilCompareLess = new OpCode("clt", 0xfe04, 2, 1);
export const ilCompareLessUnsigned = new OpCode("clt.un", 0xfe05, 2, 1);
export const ilLoadInput = new OpCode("ldarg", 0xfe09, 0, 1);
export const ilLoadInputAddress = new OpCode("ldarga", 0xfe0a, 0, 1);
export const ilStoreInput = new OpCode("starg", 0xfe0b, 1, 0);
export const ilLoadLocal = new OpCode("ldloc", 0xfe0c, 0, 1);
export const ilLoadLocalAddress = new OpCode("ldloca", 0xfe0d, 0, 1);
export const ilStoreLocal = new OpCode("stloc", 0xfe0e, 1, 0);
export const ilInitializeObject = new OpCode("initobj", 0xfe15, 1, 0);
