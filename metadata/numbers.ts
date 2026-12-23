import type { mut, uint32 } from "@platform/core";
import type { Bytes } from "./bytes.js";

// A number of up to 29 bits in one, two or four bytes, with the high byte first.
export function compressed(bytes: mut<Bytes>, value: uint32): void {
    if (value < 0x80) {
        bytes.byte(value);
        return;
    }
    if (value < 0x4000) bytes.byte(0x80 | (value >> 8));
    else {
        bytes.byte(0xc0 | (value >> 24));
        bytes.byte(value >> 16);
        bytes.byte(value >> 8);
        bytes.byte(value);
        return;
    }
    bytes.byte(value);
}
