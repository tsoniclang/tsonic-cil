import { zeros } from "@base/uint32-vector";
import { hashPair } from "@platform/words";
import { move, type mut, type uint32 } from "@platform/core";
import { Bytes } from "../../metadata/bytes.js";
import type { Heaps } from "../../metadata/heaps.js";
import { HeapSizes, tableMethodDef, type Tables } from "../../metadata/tables.js";
import type { Tree } from "../tree/tree.js";
import { writeBody } from "./body.js";
import type { Names } from "./names.js";
import { Order } from "./order.js";
import { writeDefinitions } from "./tables.js";
import { Tokens } from "./tokens.js";

// Where the only section is in memory, and in the file.
const sectionStart: uint32 = 0x2000;
const fileStart: uint32 = 0x200;
const headerSize: uint32 = 72;

function rounded(size: uint32, unit: uint32): uint32 { return (size + unit - 1) & ~(unit - 1); }

function streamHead(root: mut<Bytes>, offset: uint32, size: uint32, name: string): void {
    root.word(offset);
    root.word(size);
    root.text(name);
    root.byte(0);
    root.align(4);
}

// The metadata, and where the identity of the assembly is in it.
class Metadata {
    readonly bytes: Bytes;
    readonly identity: uint32;

    constructor(tables: Tables, heaps: Heaps) {
        const names = heaps.nameBytes();
        const literals = heaps.literalBytes();
        const identities = heaps.identityBytes();
        const blobs = heaps.blobBytes();
        const rows = tables.write(new HeapSizes(names.count(), identities.count(), blobs.count()));
        let root = new Bytes();
        root.word(0x424a_5342);
        root.half(1);
        root.half(1);
        root.word(0);
        root.word(12);
        root.text("v4.0.30319");
        root.half(0);
        root.half(0);
        root.half(5);
        // The five heads take this many bytes, with their names.
        let offset = root.count() + 76;
        streamHead(root, offset, rows.count(), "#~");
        offset += rows.count();
        streamHead(root, offset, names.count(), "#Strings");
        offset += names.count();
        streamHead(root, offset, literals.count(), "#US");
        offset += literals.count();
        streamHead(root, offset, identities.count(), "#GUID");
        this.identity = offset;
        offset += identities.count();
        streamHead(root, offset, blobs.count(), "#Blob");
        root.append(rows);
        root.append(names);
        root.append(literals);
        root.append(identities);
        root.append(blobs);
        this.bytes = move(root);
    }
}

// The code of all methods. Its places are written into the rows of the methods.
function writeCode(tokens: mut<Tokens>, tree: Tree, order: Order): Bytes {
    let code = new Bytes();
    for (let row: uint32 = 1; row <= tree.methods.count(); row += 1) {
        const start = writeBody(code, tree, order, tokens, tree.methods.at(order.methodAt(row)));
        tokens.tables.replace(tableMethodDef, row, 0, sectionStart + headerSize + start);
    }
    code.align(4);
    return move(code);
}

// What the format of Windows programs asks for before the section (ECMA-335, II.25).
function writeHeaders(file: mut<Bytes>, size: uint32, runs: boolean): void {
    file.half(0x5a4d);
    file.zeros(58);
    file.word(0x80);
    file.zeros(64);
    file.word(0x4550);
    // The number of a processor is a formality: the assembly runs on every one.
    file.half(0x14c);
    file.half(1);
    file.zeros(12);
    file.half(224);
    // The native compiler takes a file as a program only if it is not marked as a library.
    file.half(runs ? 0x0022 : 0x2022);
    file.half(0x10b);
    file.half(0x30);
    file.word(rounded(size, fileStart));
    file.zeros(12);
    file.word(sectionStart);
    file.word(0);
    file.word(0x1000_0000);
    file.word(sectionStart);
    file.word(fileStart);
    file.word(4);
    file.word(0);
    file.word(4);
    file.word(0);
    file.word(sectionStart + rounded(size, sectionStart));
    file.word(fileStart);
    file.word(0);
    file.half(3);
    file.half(0x8540);
    file.word(0x10_0000);
    file.word(0x1000);
    file.word(0x10_0000);
    file.word(0x1000);
    file.word(0);
    file.word(16);
}

function writeSection(file: mut<Bytes>, size: uint32): void {
    // Of the 16 parts that a program can have, there is only the header of .NET.
    file.zeros(14 * 8);
    file.word(sectionStart);
    file.word(headerSize);
    file.zeros(8);
    file.text(".text");
    file.zeros(3);
    file.word(size);
    file.word(sectionStart);
    file.word(rounded(size, fileStart));
    file.word(fileStart);
    file.zeros(12);
    file.word(0x6000_0020);
    file.align(fileStart);
}

function writeRuntimeHeader(file: mut<Bytes>, code: uint32, metadata: uint32, start: uint32): void {
    file.word(headerSize);
    file.half(2);
    file.half(5);
    file.word(sectionStart + headerSize + code);
    file.word(metadata);
    // Only IL.
    file.word(1);
    file.word(start);
    file.zeros(48);
}

// An identity that follows from the contents, so that the same program gives the same bytes.
function identify(file: mut<Bytes>, place: uint32): void {
    let lanes = zeros(4);
    for (let position: uint32 = 0; position < file.count(); position += 4) {
        const word = file.at(position) | (file.at(position + 1) << 8) | (file.at(position + 2) << 16) | (file.at(position + 3) << 24);
        const lane = (position >> 2) & 3;
        const next = hashPair(lanes.at(lane), word);
        lanes.replace(lane, next);
    }
    let sum: uint32 = 0;
    for (let round: uint32 = 0; round < 8; round += 1) {
        sum = hashPair(sum, lanes.at(round & 3));
        lanes.replace(round & 3, sum);
    }
    file.replaceWord(place, lanes.at(0));
    // Two groups of bits say how an identity was made: here from its contents.
    file.replaceWord(place + 4, (lanes.at(1) & 0x0fff_ffff) | 0x8000_0000);
    file.replaceWord(place + 8, (lanes.at(2) & 0xffff_ff3f) | 0x80);
    file.replaceWord(place + 12, lanes.at(3));
}

// The file of an assembly.
export function printAssembly(tree: Tree, names: Names): Bytes {
    const order = new Order(tree);
    let tokens = new Tokens(tree);
    writeDefinitions(tokens, tree, names, order);
    const code = writeCode(tokens, tree, order);
    const metadata = new Metadata(tokens.tables, tokens.heaps);
    const size = headerSize + code.count() + metadata.bytes.count();
    const start = tree.start;
    let file = new Bytes();
    writeHeaders(file, size, start !== null);
    writeSection(file, size);
    writeRuntimeHeader(file, code.count(), metadata.bytes.count(), start === null ? 0 : (tableMethodDef << 24) | order.method(start));
    file.append(code);
    file.append(metadata.bytes);
    file.align(fileStart);
    identify(file, fileStart + headerSize + code.count() + metadata.identity);
    return move(file);
}
