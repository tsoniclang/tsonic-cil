import { move, type mut, type owned, type uint32 } from "@platform/core";
import { Bytes } from "../../metadata/bytes.js";
import { Root } from "../../metadata/root.js";
import { HeapSizes, tableMethodDef } from "../../metadata/tables.js";
import { concat } from "../platform/format.js";
import type { Tree } from "../tree/tree.js";
import { writeBody } from "./body.js";
import { type Identity, identityOf } from "./identity.js";
import { type DebugFile, Lines } from "./lines.js";
import type { Names } from "./names.js";
import { Order } from "./order.js";
import { writeDefinitions } from "./tables.js";
import { Tokens } from "./tokens.js";

// Where the only section is in memory, and in the file.
const sectionStart: uint32 = 0x2000;
const fileStart: uint32 = 0x200;
const headerSize: uint32 = 72;
// The size of the row that names the debug file.
const debugSize: uint32 = 28;

export class PrintedAssembly {
    readonly assembly: Bytes;
    readonly lines: DebugFile;

    constructor(assembly: owned<Bytes>, lines: owned<DebugFile>) {
        this.assembly = move(assembly);
        this.lines = move(lines);
    }
}

function rounded(size: uint32, unit: uint32): uint32 { return (size + unit - 1) & ~(unit - 1); }

// The code of all methods. Its places are written into the rows of the methods.
function writeCode(tokens: mut<Tokens>, lines: mut<Lines>, tree: Tree, order: Order): Bytes {
    let code = new Bytes();
    for (let row: uint32 = 1; row <= tree.methods.count(); row += 1) {
        const method = tree.methods.at(order.methodAt(row));
        const printed = writeBody(code, tree, order, tokens, method);
        tokens.tables.replace(tableMethodDef, row, 0, sectionStart + headerSize + printed.start);
        lines.method(tree, row, method, printed);
    }
    code.align(4);
    return move(code);
}

function metadataOf(tokens: Tokens): Root {
    const names = tokens.heaps.nameBytes();
    const identities = tokens.heaps.identityBytes();
    const blobs = tokens.heaps.blobBytes();
    const rows = tokens.tables.write(new HeapSizes(names.count(), identities.count(), blobs.count()));
    let root = new Root("v4.0.30319");
    root.stream("#~", move(rows));
    root.stream("#Strings", move(names));
    root.stream("#US", tokens.heaps.literalBytes());
    root.stream("#GUID", move(identities));
    root.stream("#Blob", move(blobs));
    return move(root);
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

// Of the 16 parts that a program can have, there are two: the row that names the debug file, and the header of .NET.
function writeSection(file: mut<Bytes>, size: uint32, debug: uint32): void {
    file.zeros(6 * 8);
    file.word(sectionStart + debug);
    file.word(debugSize);
    file.zeros(7 * 8);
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

function writeRuntimeHeader(file: mut<Bytes>, metadata: uint32, size: uint32, start: uint32): void {
    file.word(headerSize);
    file.half(2);
    file.half(5);
    file.word(sectionStart + metadata);
    file.word(size);
    // Only IL.
    file.word(1);
    file.word(start);
    file.zeros(48);
}

// Names the debug file that belongs to this assembly. `place` is where the row begins in the section.
function debugRow(name: string, identity: Identity, place: uint32): Bytes {
    let entry = new Bytes();
    entry.text("RSDS");
    identity.write(entry);
    entry.word(1);
    entry.text(name);
    entry.byte(0);
    let bytes = new Bytes();
    bytes.word(0);
    bytes.word(0);
    // The portable format, version 1.0.
    bytes.word(0x504d_0100);
    bytes.word(2);
    bytes.word(entry.count());
    bytes.word(sectionStart + place + debugSize);
    bytes.word(fileStart + place + debugSize);
    bytes.append(entry);
    bytes.align(4);
    return move(bytes);
}

// The assembly and its debug file.
export function printAssembly(tree: Tree, names: Names): PrintedAssembly {
    const order = new Order(tree);
    let tokens = new Tokens(tree);
    let lines = new Lines();
    writeDefinitions(tokens, tree, names, order);
    const code = writeCode(tokens, lines, tree, order);
    const root = metadataOf(tokens);
    let metadata = new Bytes();
    root.write(metadata);
    const first = tree.start;
    const start: uint32 = first === null ? 0 : (tableMethodDef << 24) | order.method(first);
    const debug = lines.write(tokens.tables, start);
    const place = headerSize + code.count();
    const end = place + metadata.count();
    const row = debugRow(concat(tree.name, ".pdb"), debug.identity, end);
    const size = end + row.count();
    let file = new Bytes();
    writeHeaders(file, size, first !== null);
    writeSection(file, size, end);
    writeRuntimeHeader(file, place, metadata.count(), start);
    file.append(code);
    file.append(metadata);
    file.append(row);
    file.align(fileStart);
    const identity = identityOf(file);
    identity.replace(file, fileStart + place + root.offset("#GUID"));
    return new PrintedAssembly(move(file), move(debug));
}
