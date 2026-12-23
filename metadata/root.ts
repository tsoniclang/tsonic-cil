import { appendRow, createList, type List, rowAt, rowCount } from "@platform/list";
import { unitLength } from "@platform/strings";
import { Error, move, type mut, type owned, type uint32 } from "@platform/core";
import { Bytes } from "./bytes.js";

class Stream {
    readonly name: string;
    readonly bytes: Bytes;

    constructor(name: string, bytes: owned<Bytes>) {
        this.name = name;
        this.bytes = move(bytes);
    }
}

// All metadata of an assembly or a debug file: a head, and then the streams (ECMA-335, II.24.2).
export class Root {
    private readonly version: string;
    private streams: List<Stream>;

    constructor(version: string) {
        this.version = version;
        this.streams = createList<Stream>();
    }

    // The size of the bytes is a multiple of four.
    stream(this: mut<Root>, name: string, bytes: owned<Bytes>): void { appendRow(this.streams, new Stream(name, move(bytes))); }

    private headSize(): uint32 {
        let size = 20 + padded(unitLength(this.version));
        for (let position: uint32 = 0; position < rowCount(this.streams); position += 1) {
            size += 8 + padded(unitLength(rowAt(this.streams, position).name));
        }
        return size;
    }

    // Where the stream begins.
    offset(name: string): uint32 {
        let offset = this.headSize();
        for (let position: uint32 = 0; position < rowCount(this.streams); position += 1) {
            if (rowAt(this.streams, position).name === name) return offset;
            offset += rowAt(this.streams, position).bytes.count();
        }
        throw new Error("No such stream");
    }

    write(output: mut<Bytes>): void {
        output.word(0x424a_5342);
        output.half(1);
        output.half(1);
        output.word(0);
        output.word(padded(unitLength(this.version)));
        named(output, this.version);
        output.half(0);
        output.half(rowCount(this.streams));
        for (let position: uint32 = 0; position < rowCount(this.streams); position += 1) {
            const name = rowAt(this.streams, position).name;
            output.word(this.offset(name));
            output.word(rowAt(this.streams, position).bytes.count());
            named(output, name);
        }
        for (let position: uint32 = 0; position < rowCount(this.streams); position += 1) output.append(rowAt(this.streams, position).bytes);
    }
}

// The size of a name with a zero at its end, as a multiple of four.
function padded(length: uint32): uint32 { return (length + 4) & ~3; }

function named(output: mut<Bytes>, text: string): void {
    output.text(text);
    output.zeros(padded(unitLength(text)) - unitLength(text));
}
