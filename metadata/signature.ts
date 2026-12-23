import type { uint32 } from "@platform/core";

// The first byte of each type in a signature (ECMA-335, II.23.1.16).
export const elementVoid: uint32 = 0x01;
export const elementBoolean: uint32 = 0x02;
export const elementInt8: uint32 = 0x04;
export const elementUInt8: uint32 = 0x05;
export const elementInt16: uint32 = 0x06;
export const elementUInt16: uint32 = 0x07;
export const elementInt32: uint32 = 0x08;
export const elementUInt32: uint32 = 0x09;
export const elementInt64: uint32 = 0x0a;
export const elementUInt64: uint32 = 0x0b;
export const elementFloat32: uint32 = 0x0c;
export const elementFloat64: uint32 = 0x0d;
export const elementText: uint32 = 0x0e;
export const elementReference: uint32 = 0x10;
export const elementValue: uint32 = 0x11;
export const elementClass: uint32 = 0x12;
export const elementTypeInput: uint32 = 0x13;
export const elementInstance: uint32 = 0x15;
export const elementObject: uint32 = 0x1c;
export const elementBlock: uint32 = 0x1d;

// What a signature starts with.
export const signatureMethod: uint32 = 0x00;
export const signatureField: uint32 = 0x06;
export const signatureLocals: uint32 = 0x07;
export const signatureInstance: uint32 = 0x20;
