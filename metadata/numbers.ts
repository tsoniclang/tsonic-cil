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

// A number with a sign, as the bits of 32. The sign is the lowest bit of what is written.
export function compressedSigned(bytes: mut<Bytes>, value: uint32): void {
    const sign = value >> 31;
    // So many bits hold the number: 6, 13 or 28.
    if (value + 0x40 < 0x80) compressed(bytes, ((value & 0x3f) << 1) | sign);
    else if (value + 0x2000 < 0x4000) {
        const row = ((value & 0x1fff) << 1) | sign;
        bytes.byte(0x80 | (row >> 8));
        bytes.byte(row);
    } else {
        const row = ((value & 0x0fff_ffff) << 1) | sign;
        bytes.byte(0xc0 | (row >> 24));
        bytes.byte(row >> 16);
        bytes.byte(row >> 8);
        bytes.byte(row);
    }
}
