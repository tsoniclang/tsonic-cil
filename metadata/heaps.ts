import { TextIndex } from "@base/text-index";
import { Uint32Vector } from "@base/uint32-vector";
import { appendScalar, createText, finishText } from "@platform/unicode";
import { unitLength } from "@platform/strings";
import { Error, move, type mut, type uint32 } from "@platform/core";
import { Bytes } from "./bytes.js";
import { compressed } from "./numbers.js";

// A heap in which equal rows are stored once.
class Heap {
    bytes: Bytes;
    private keys: TextIndex;
    private offsets: Uint32Vector;

    constructor() {
        this.bytes = new Bytes();
        this.bytes.byte(0);
        this.keys = new TextIndex(0xffff_ffff);
        this.offsets = new Uint32Vector(0xffff_ffff);
    }

    // The offset of the row, or null if it has to be written now, at the end.
    find(this: mut<Heap>, key: string): uint32 | null {
        const index = this.keys.intern(key);
        if (index === null) throw new Error("Too many rows in a heap");
        if (index < this.offsets.count()) return this.offsets.at(index);
        this.offsets.append(this.bytes.count());
        return null;
    }
}

function keyOf(bytes: Bytes): string {
    let pieces = createText();
    const count = bytes.count();
    for (let position: uint32 = 0; position < count; position += 1) appendScalar(pieces, bytes.at(position));
    return finishText(pieces);
}

// Whether .NET has to compare the text with more care than byte by byte (ECMA-335, II.24.2.4).
function special(units: Bytes): boolean {
    for (let position: uint32 = 0; position < units.count(); position += 2) {
        const low = units.at(position);
        if (units.at(position + 1) !== 0 || low === 0x27 || low === 0x2d || low === 0x7f) return true;
        if ((low >= 1 && low <= 8) || (low >= 0x0e && low <= 0x1f)) return true;
    }
    return false;
}

// The texts, bytes and identities that the tables refer to.
export class Heaps {
    // Names in UTF-8, each with a zero at its end.
    private names: Heap;
    // Texts of the program in UTF-16.
    private literals: Heap;
    private blobs: Heap;
    private identities: Bytes;

    constructor() {
        this.names = new Heap();
        this.literals = new Heap();
        this.blobs = new Heap();
        this.identities = new Bytes();
    }

    name(this: mut<Heaps>, text: string): uint32 {
        if (unitLength(text) === 0) return 0;
        const found = this.names.find(text);
        if (found !== null) return found;
        const offset = this.names.bytes.count();
        this.names.bytes.text(text);
        this.names.bytes.byte(0);
        return offset;
    }

    literal(this: mut<Heaps>, text: string): uint32 {
        const found = this.literals.find(text);
        if (found !== null) return found;
        const offset = this.literals.bytes.count();
        let units = new Bytes();
        units.units(text);
        compressed(this.literals.bytes, units.count() + 1);
        this.literals.bytes.append(units);
        this.literals.bytes.byte(special(units) ? 1 : 0);
        return offset;
    }

    blob(this: mut<Heaps>, bytes: Bytes): uint32 {
        if (bytes.count() === 0) return 0;
        const found = this.blobs.find(keyOf(bytes));
        if (found !== null) return found;
        const offset = this.blobs.bytes.count();
        compressed(this.blobs.bytes, bytes.count());
        this.blobs.bytes.append(bytes);
        return offset;
    }

    // The row of a new identity with 16 zeros. The bytes are written when the contents are known.
    identity(this: mut<Heaps>): uint32 {
        this.identities.zeros(16);
        return this.identities.count() / 16;
    }

    nameBytes(): Bytes { return copied(this.names.bytes); }
    literalBytes(): Bytes { return copied(this.literals.bytes); }
    blobBytes(): Bytes { return copied(this.blobs.bytes); }
    identityBytes(): Bytes { return copied(this.identities); }
}

// The contents of a stream, whose size is a multiple of four.
function copied(bytes: Bytes): Bytes {
    let result = new Bytes();
    result.append(bytes);
    result.align(4);
    return move(result);
}
