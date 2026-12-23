import { TextIndex } from "@base/text-index";
import { rowAt, rowCount } from "@platform/list";
import { findUnits, sliceUnits, unitLength } from "@platform/strings";
import { Error, move, type mut, type owned, type uint32 } from "@platform/core";
import { Bytes } from "../../metadata/bytes.js";
import { Heaps } from "../../metadata/heaps.js";
import { compressed, compressedSigned } from "../../metadata/numbers.js";
import { Root } from "../../metadata/root.js";
import { HeapSizes, tableDocument, tableImportScope, tableLocalScope, tableLocalVariable, tableMethodDebug, tableMethodDef, Tables } from "../../metadata/tables.js";
import type { Local } from "../tree/instruction.js";
import type { Method } from "../tree/method.js";
import type { Run } from "../tree/rows.js";
import type { Tree } from "../tree/tree.js";
import type { PrintedBody } from "./body.js";
import { type Identity, identityOf } from "./identity.js";

export class DebugFile {
    readonly bytes: Bytes;
    readonly identity: Identity;

    constructor(bytes: owned<Bytes>, identity: Identity) {
        this.bytes = move(bytes);
        this.identity = identity;
    }
}

// The places of the source as differences from the place before.
function spotBytes(body: PrintedBody): Bytes {
    let bytes = new Bytes();
    compressed(bytes, body.locals & 0xff_ffff);
    let offset: uint32 = 0;
    let line: uint32 = 0;
    let column: uint32 = 0;
    for (let position: uint32 = 0; position < rowCount(body.spots); position += 1) {
        const row = rowAt(body.spots, position);
        const spot = row.spot;
        const lines = spot.endLine - spot.line;
        // An empty part gets one column, because the format has no empty ones.
        const width: uint32 = lines === 0 && spot.endColumn === spot.column ? 1 : spot.endColumn - spot.column;
        compressed(bytes, row.at - offset);
        compressed(bytes, lines);
        if (lines === 0) compressed(bytes, width);
        else compressedSigned(bytes, width);
        if (position === 0) {
            compressed(bytes, spot.line);
            compressed(bytes, spot.column);
        } else {
            compressedSigned(bytes, spot.line - line);
            compressedSigned(bytes, spot.column - column);
        }
        offset = row.at;
        line = spot.line;
        column = spot.column;
    }
    return move(bytes);
}

// The tables of the assembly that have rows, and how many. The rows of the debug file refer to them.
function assemblyRows(assembly: Tables, start: uint32): Bytes {
    let head = new Bytes();
    // The identity is written when the contents are known.
    head.zeros(20);
    head.word(start);
    let low: uint32 = 0;
    let high: uint32 = 0;
    for (let table: uint32 = 0; table < tableDocument; table += 1) {
        if (assembly.count(table) === 0) continue;
        if (table < 32) low = low | (1 << table);
        else high = high | (1 << (table - 32));
    }
    head.word(low);
    head.word(high);
    for (let table: uint32 = 0; table < tableDocument; table += 1) {
        const count = assembly.count(table);
        if (count !== 0) head.word(count);
    }
    return move(head);
}

// The debug file: the source of each instruction, and the names of locals (Portable PDB 1.0).
export class Lines {
    private tables: Tables;
    private heaps: Heaps;
    private documents: TextIndex;

    constructor() {
        this.tables = new Tables();
        this.heaps = new Heaps();
        this.documents = new TextIndex(0xffff_ffff);
        // Names that a method sees from outside. There are none, but every method refers to such a row.
        this.tables.cell(tableImportScope, 0);
        this.tables.cell(tableImportScope, 0);
    }

    // A path is stored as its parts, after the character between them.
    private pathBlob(this: mut<Lines>, path: string): uint32 {
        let name = new Bytes();
        name.byte(0x2f);
        let start: uint32 = 0;
        while (start <= unitLength(path)) {
            const end = findUnits(path, "/", start) ?? unitLength(path);
            const part = sliceUnits(path, start, end);
            if (part === null) throw new Error("A path that ends inside a character");
            let bytes = new Bytes();
            bytes.text(part);
            const row = this.heaps.blob(bytes);
            compressed(name, row);
            start = end + 1;
        }
        return this.heaps.blob(name);
    }

    private document(this: mut<Lines>, path: string): uint32 {
        const known = this.documents.lookup(path);
        if (known !== null) return known + 1;
        this.documents.intern(path);
        const name = this.pathBlob(path);
        this.tables.cell(tableDocument, name);
        this.tables.cell(tableDocument, 0);
        this.tables.cell(tableDocument, 0);
        this.tables.cell(tableDocument, 0);
        return this.tables.count(tableDocument);
    }

    // The next method, in the order of the rows of the assembly.
    method(this: mut<Lines>, tree: Tree, row: uint32, method: Method, printed: PrintedBody): void {
        const path = method.path;
        const body = method.body;
        if (path === null || body === null || rowCount(printed.spots) === 0) {
            this.tables.cell(tableMethodDebug, 0);
            this.tables.cell(tableMethodDebug, 0);
            return;
        }
        const document = this.document(path);
        const points = this.heaps.blob(spotBytes(printed));
        this.tables.cell(tableMethodDebug, document);
        this.tables.cell(tableMethodDebug, points);
        if (body.locals.count !== 0) this.scope(tree, row, body.locals, printed.size);
    }

    private scope(this: mut<Lines>, tree: Tree, row: uint32, locals: Run<Local>, size: uint32): void {
        const first = this.tables.count(tableLocalVariable) + 1;
        this.tables.cell(tableLocalScope, row);
        this.tables.cell(tableLocalScope, 1);
        this.tables.cell(tableLocalScope, first);
        this.tables.cell(tableLocalScope, 1);
        this.tables.cell(tableLocalScope, 0);
        this.tables.cell(tableLocalScope, size);
        for (let position: uint32 = 0; position < locals.count; position += 1) {
            const name = tree.locals.at(tree.locals.item(locals, position)).name;
            if (name === null) continue;
            const text = this.heaps.name(name);
            this.tables.cell(tableLocalVariable, 0);
            this.tables.cell(tableLocalVariable, position);
            this.tables.cell(tableLocalVariable, text);
        }
    }

    // The file, for an assembly with these tables and this token of its first method.
    write(this: mut<Lines>, assembly: Tables, start: uint32): DebugFile {
        this.tables.refer(tableMethodDef, assembly.count(tableMethodDef));
        const names = this.heaps.nameBytes();
        const identities = this.heaps.identityBytes();
        const blobs = this.heaps.blobBytes();
        const rows = this.tables.write(new HeapSizes(names.count(), identities.count(), blobs.count()));
        let root = new Root("PDB v1.0");
        root.stream("#Pdb", assemblyRows(assembly, start));
        root.stream("#~", move(rows));
        root.stream("#Strings", move(names));
        root.stream("#US", this.heaps.literalBytes());
        root.stream("#GUID", move(identities));
        root.stream("#Blob", move(blobs));
        let file = new Bytes();
        root.write(file);
        const identity = identityOf(file);
        identity.replace(file, root.offset("#Pdb"));
        return new DebugFile(move(file), identity);
    }
}
