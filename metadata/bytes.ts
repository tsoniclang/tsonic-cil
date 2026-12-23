import { appendRow, createList, type List, replaceRow, rowAt, rowCount } from "@platform/list";
import { scalarAt, unitLength } from "@platform/strings";
import { Error, type mut, type uint32 } from "@platform/core";

// Bytes that only grow. A number is written with its low byte first.
export class Bytes {
    rows: List<uint32>;

    constructor() { this.rows = createList<uint32>(); }

    count(): uint32 { return rowCount(this.rows); }
    at(position: uint32): uint32 { return rowAt(this.rows, position); }

    byte(this: mut<Bytes>, value: uint32): void { appendRow(this.rows, value & 0xff); }

    half(this: mut<Bytes>, value: uint32): void {
        this.byte(value);
        this.byte(value >> 8);
    }

    word(this: mut<Bytes>, value: uint32): void {
        this.half(value);
        this.half(value >> 16);
    }

    // Two or four bytes.
    number(this: mut<Bytes>, value: uint32, wide: boolean): void {
        if (wide) this.word(value);
        else this.half(value);
    }

    // Writes a word over four bytes that are there already.
    replaceWord(this: mut<Bytes>, position: uint32, value: uint32): void {
        replaceRow(this.rows, position, value & 0xff);
        replaceRow(this.rows, position + 1, (value >> 8) & 0xff);
        replaceRow(this.rows, position + 2, (value >> 16) & 0xff);
        replaceRow(this.rows, position + 3, value >> 24);
    }

    append(this: mut<Bytes>, other: Bytes): void {
        const count = other.count();
        for (let position: uint32 = 0; position < count; position += 1) this.byte(other.at(position));
    }

    // Zeros until the count is a multiple of `size`.
    align(this: mut<Bytes>, size: uint32): void { while (this.count() % size !== 0) this.byte(0); }
    zeros(this: mut<Bytes>, count: uint32): void { for (let position: uint32 = 0; position < count; position += 1) this.byte(0); }

    private character(this: mut<Bytes>, scalar: uint32): void {
        if (scalar < 0x80) {
            this.byte(scalar);
            return;
        }
        if (scalar < 0x800) this.byte(0xc0 | (scalar >> 6));
        else {
            if (scalar < 0x1_0000) this.byte(0xe0 | (scalar >> 12));
            else {
                this.byte(0xf0 | (scalar >> 18));
                this.byte(0x80 | ((scalar >> 12) & 0x3f));
            }
            this.byte(0x80 | ((scalar >> 6) & 0x3f));
        }
        this.byte(0x80 | (scalar & 0x3f));
    }

    // A text in UTF-8.
    text(this: mut<Bytes>, value: string): void {
        const end = unitLength(value);
        let offset: uint32 = 0;
        while (offset < end) {
            const scalar = characterAt(value, offset);
            this.character(scalar);
            const units: uint32 = scalar > 0xffff ? 2 : 1;
            offset += units;
        }
    }

    // A text in UTF-16.
    units(this: mut<Bytes>, value: string): void {
        const end = unitLength(value);
        let offset: uint32 = 0;
        while (offset < end) {
            const scalar = characterAt(value, offset);
            if (scalar > 0xffff) {
                this.half(0xd800 + ((scalar - 0x1_0000) >> 10));
                this.half(0xdc00 + (scalar & 0x3ff));
                offset += 2;
            } else {
                this.half(scalar);
                offset += 1;
            }
        }
    }
}

function characterAt(value: string, offset: uint32): uint32 {
    const scalar = scalarAt(value, offset);
    if (scalar === null) throw new Error("Half of a character in a text");
    return scalar;
}
