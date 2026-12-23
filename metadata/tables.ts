import { Uint32Vector, zeros } from "@base/uint32-vector";
import { appendRow, createList, editRow, type List, rowAt } from "@platform/list";
import { Error, move, type mut, type uint32 } from "@platform/core";
import { Bytes } from "./bytes.js";

// The tables of an assembly by their numbers (ECMA-335, II.22).
export const tableModule: uint32 = 0x00;
export const tableTypeRef: uint32 = 0x01;
export const tableTypeDef: uint32 = 0x02;
export const tableField: uint32 = 0x04;
export const tableMethodDef: uint32 = 0x06;
export const tableParam: uint32 = 0x08;
export const tableInterfaceImpl: uint32 = 0x09;
export const tableMemberRef: uint32 = 0x0a;
export const tableConstant: uint32 = 0x0b;
export const tableCustomAttribute: uint32 = 0x0c;
export const tableDeclSecurity: uint32 = 0x0e;
export const tableClassLayout: uint32 = 0x0f;
export const tableFieldLayout: uint32 = 0x10;
export const tableStandAloneSig: uint32 = 0x11;
export const tableEvent: uint32 = 0x14;
export const tableProperty: uint32 = 0x17;
export const tableMethodImpl: uint32 = 0x19;
export const tableModuleRef: uint32 = 0x1a;
export const tableTypeSpec: uint32 = 0x1b;
export const tableFieldRVA: uint32 = 0x1d;
export const tableAssembly: uint32 = 0x20;
export const tableAssemblyRef: uint32 = 0x23;
export const tableFile: uint32 = 0x26;
export const tableExportedType: uint32 = 0x27;
export const tableManifestResource: uint32 = 0x28;
export const tableGenericParam: uint32 = 0x2a;
export const tableMethodSpec: uint32 = 0x2b;
export const tableConstraint: uint32 = 0x2c;
// Those of a debug file (Portable PDB 1.0). Its rows also refer to the methods of the assembly.
export const tableDocument: uint32 = 0x30;
export const tableMethodDebug: uint32 = 0x31;
export const tableLocalScope: uint32 = 0x32;
export const tableLocalVariable: uint32 = 0x33;
const tableLocalConstant: uint32 = 0x34;
export const tableImportScope: uint32 = 0x35;
const tableCount: uint32 = 0x36;

// Indexes that can refer to several tables. The low bits of such an index say which one.
export const typeOrReference: uint32 = 0;
const hasConstant: uint32 = 1;
export const hasAttribute: uint32 = 2;
const hasMarshal: uint32 = 3;
const hasSecurity: uint32 = 4;
export const memberParent: uint32 = 5;
const hasSemantics: uint32 = 6;
export const methodOrReference: uint32 = 7;
const memberForwarded: uint32 = 8;
const implementation: uint32 = 9;
export const attributeType: uint32 = 10;
export const resolutionScope: uint32 = 11;
export const typeOrMethod: uint32 = 12;
const setCount: uint32 = 13;

// What a column contains. Above `index` stands the table, above `several` one of the sets.
const nothing: uint32 = 0;
const two: uint32 = 1;
const four: uint32 = 2;
const name: uint32 = 3;
const identity: uint32 = 4;
const blob: uint32 = 5;
const index: uint32 = 0x100;
const several: uint32 = 0x200;
// A tag that no table has.
const unused: uint32 = 0xff;

// The columns of every table, and the tables of every set.
class Schema {
    private columns: List<Uint32Vector>;
    private sets: List<Uint32Vector>;

    constructor() {
        this.columns = createList<Uint32Vector>();
        this.sets = createList<Uint32Vector>();
        for (let table: uint32 = 0; table < tableCount; table += 1) appendRow(this.columns, new Uint32Vector(9));
        for (let set: uint32 = 0; set < setCount; set += 1) appendRow(this.sets, new Uint32Vector(32));
        this.definitions();
        this.members();
        this.assemblies();
        this.debug();
        this.pairs();
        this.attributed();
        this.others();
    }

    private add(this: mut<Schema>, table: uint32, column: uint32): void {
        if (column !== nothing) editRow(this.columns, table).append(column);
    }

    private table(this: mut<Schema>, table: uint32, first: uint32, second: uint32, third: uint32, fourth: uint32): void {
        this.add(table, first);
        this.add(table, second);
        this.add(table, third);
        this.add(table, fourth);
    }

    private definitions(this: mut<Schema>): void {
        this.table(tableModule, two, name, identity, identity);
        this.add(tableModule, identity);
        this.table(tableTypeRef, several + resolutionScope, name, name, nothing);
        this.table(tableTypeDef, four, name, name, several + typeOrReference);
        this.table(tableTypeDef, index + tableField, index + tableMethodDef, nothing, nothing);
        this.table(0x03, index + tableField, nothing, nothing, nothing);
        this.table(tableField, two, name, blob, nothing);
        this.table(0x05, index + tableMethodDef, nothing, nothing, nothing);
        this.table(tableMethodDef, four, two, two, name);
        this.table(tableMethodDef, blob, index + tableParam, nothing, nothing);
        this.table(0x07, index + tableParam, nothing, nothing, nothing);
        this.table(tableParam, two, two, name, nothing);
        this.table(tableInterfaceImpl, index + tableTypeDef, several + typeOrReference, nothing, nothing);
        this.table(tableMemberRef, several + memberParent, name, blob, nothing);
        this.table(tableConstant, two, several + hasConstant, blob, nothing);
        this.table(tableCustomAttribute, several + hasAttribute, several + attributeType, blob, nothing);
        this.table(0x0d, several + hasMarshal, blob, nothing, nothing);
        this.table(tableDeclSecurity, two, several + hasSecurity, blob, nothing);
    }

    private members(this: mut<Schema>): void {
        this.table(tableClassLayout, two, four, index + tableTypeDef, nothing);
        this.table(tableFieldLayout, four, index + tableField, nothing, nothing);
        this.table(tableStandAloneSig, blob, nothing, nothing, nothing);
        this.table(0x12, index + tableTypeDef, index + tableEvent, nothing, nothing);
        this.table(0x13, index + tableEvent, nothing, nothing, nothing);
        this.table(tableEvent, two, name, several + typeOrReference, nothing);
        this.table(0x15, index + tableTypeDef, index + tableProperty, nothing, nothing);
        this.table(0x16, index + tableProperty, nothing, nothing, nothing);
        this.table(tableProperty, two, name, blob, nothing);
        this.table(0x18, two, index + tableMethodDef, several + hasSemantics, nothing);
        this.table(tableMethodImpl, index + tableTypeDef, several + methodOrReference, several + methodOrReference, nothing);
        this.table(tableModuleRef, name, nothing, nothing, nothing);
        this.table(tableTypeSpec, blob, nothing, nothing, nothing);
        this.table(0x1c, two, several + memberForwarded, name, index + tableModuleRef);
        this.table(tableFieldRVA, four, index + tableField, nothing, nothing);
        this.table(0x1e, four, four, nothing, nothing);
        this.table(0x1f, four, nothing, nothing, nothing);
    }

    private assemblies(this: mut<Schema>): void {
        this.table(tableAssembly, four, two, two, two);
        this.table(tableAssembly, two, four, blob, name);
        this.add(tableAssembly, name);
        this.table(0x21, four, nothing, nothing, nothing);
        this.table(0x22, four, four, four, nothing);
        this.table(tableAssemblyRef, two, two, two, two);
        this.table(tableAssemblyRef, four, blob, name, name);
        this.add(tableAssemblyRef, blob);
        this.table(0x24, four, index + tableAssemblyRef, nothing, nothing);
        this.table(0x25, four, four, four, index + tableAssemblyRef);
        this.table(tableFile, four, name, blob, nothing);
        this.table(tableExportedType, four, four, name, name);
        this.add(tableExportedType, several + implementation);
        this.table(tableManifestResource, four, four, name, several + implementation);
        this.table(0x29, index + tableTypeDef, index + tableTypeDef, nothing, nothing);
        this.table(tableGenericParam, two, two, several + typeOrMethod, name);
        this.table(tableMethodSpec, several + methodOrReference, blob, nothing, nothing);
        this.table(tableConstraint, index + tableGenericParam, several + typeOrReference, nothing, nothing);
    }

    private debug(this: mut<Schema>): void {
        this.table(tableDocument, blob, identity, blob, identity);
        this.table(tableMethodDebug, index + tableDocument, blob, nothing, nothing);
        this.table(tableLocalScope, index + tableMethodDef, index + tableImportScope, index + tableLocalVariable, index + tableLocalConstant);
        this.table(tableLocalScope, four, four, nothing, nothing);
        this.table(tableLocalVariable, two, two, name, nothing);
        this.table(tableLocalConstant, name, blob, nothing, nothing);
        this.table(tableImportScope, index + tableImportScope, blob, nothing, nothing);
    }

    private group(this: mut<Schema>, set: uint32, first: uint32, second: uint32, third: uint32, fourth: uint32): void {
        editRow(this.sets, set).append(first);
        editRow(this.sets, set).append(second);
        editRow(this.sets, set).append(third);
        editRow(this.sets, set).append(fourth);
    }

    private pair(this: mut<Schema>, set: uint32, first: uint32, second: uint32): void {
        editRow(this.sets, set).append(first);
        editRow(this.sets, set).append(second);
    }

    private pairs(this: mut<Schema>): void {
        this.pair(hasMarshal, tableField, tableParam);
        this.pair(hasSemantics, tableEvent, tableProperty);
        this.pair(methodOrReference, tableMethodDef, tableMemberRef);
        this.pair(memberForwarded, tableField, tableMethodDef);
        this.pair(typeOrMethod, tableTypeDef, tableMethodDef);
    }

    private attributed(this: mut<Schema>): void {
        this.group(hasAttribute, tableMethodDef, tableField, tableTypeRef, tableTypeDef);
        this.group(hasAttribute, tableParam, tableInterfaceImpl, tableMemberRef, tableModule);
        this.group(hasAttribute, tableDeclSecurity, tableProperty, tableEvent, tableStandAloneSig);
        this.group(hasAttribute, tableModuleRef, tableTypeSpec, tableAssembly, tableAssemblyRef);
        this.group(hasAttribute, tableFile, tableExportedType, tableManifestResource, tableGenericParam);
        this.pair(hasAttribute, tableConstraint, tableMethodSpec);
    }

    private others(this: mut<Schema>): void {
        this.group(typeOrReference, tableTypeDef, tableTypeRef, tableTypeSpec, unused);
        this.group(hasConstant, tableField, tableParam, tableProperty, unused);
        this.group(hasSecurity, tableTypeDef, tableMethodDef, tableAssembly, unused);
        this.group(memberParent, tableTypeDef, tableTypeRef, tableModuleRef, tableMethodDef);
        this.group(memberParent, tableTypeSpec, unused, unused, unused);
        this.group(implementation, tableFile, tableAssemblyRef, tableExportedType, unused);
        this.group(attributeType, unused, unused, tableMethodDef, tableMemberRef);
        this.group(attributeType, unused, unused, unused, unused);
        this.group(resolutionScope, tableModule, tableModuleRef, tableAssemblyRef, tableTypeRef);
    }

    width(table: uint32): uint32 { return rowAt(this.columns, table).count(); }
    column(table: uint32, position: uint32): uint32 { return rowAt(this.columns, table).at(position); }
    size(set: uint32): uint32 { return rowAt(this.sets, set).count(); }
    member(set: uint32, position: uint32): uint32 { return rowAt(this.sets, set).at(position); }

    // How many times the row is doubled to make room for the tag.
    bits(set: uint32): uint32 {
        const count = this.size(set);
        let bits: uint32 = 1;
        let room: uint32 = 2;
        while (room < count) {
            room = room * 2;
            bits += 1;
        }
        return bits;
    }
}

// How wide the indexes into the heaps are.
export class HeapSizes {
    readonly names: uint32;
    readonly identities: uint32;
    readonly blobs: uint32;

    constructor(names: uint32, identities: uint32, blobs: uint32) {
        this.names = names;
        this.identities = identities;
        this.blobs = blobs;
    }

    flags(): uint32 {
        const names: uint32 = this.names > 0xffff ? 1 : 0;
        const identities: uint32 = this.identities > 0xffff ? 2 : 0;
        const blobs: uint32 = this.blobs > 0xffff ? 4 : 0;
        return names | identities | blobs;
    }
}

// The rows of an assembly that is written. A row is a list of cells, and rows are counted from 1.
export class Tables {
    private readonly schema: Schema;
    private cells: List<Uint32Vector>;
    // How many rows of each table are in the assembly, for a debug file.
    private outside: Uint32Vector;

    constructor() {
        this.schema = new Schema();
        this.cells = createList<Uint32Vector>();
        this.outside = zeros(tableCount);
        for (let table: uint32 = 0; table < tableCount; table += 1) appendRow(this.cells, new Uint32Vector(0xffff_ffff));
    }

    count(table: uint32): uint32 {
        const width = this.schema.width(table);
        return width === 0 ? 0 : rowAt(this.cells, table).count() / width;
    }

    // The rows of a debug file refer to so many rows of the assembly.
    refer(this: mut<Tables>, table: uint32, count: uint32): void { this.outside.replace(table, count); }
    // The next cell of the last row, or the first one of a new row.
    cell(this: mut<Tables>, table: uint32, value: uint32): void { editRow(this.cells, table).append(value); }

    at(table: uint32, row: uint32, position: uint32): uint32 {
        return rowAt(this.cells, table).at((row - 1) * this.schema.width(table) + position);
    }

    replace(this: mut<Tables>, table: uint32, row: uint32, position: uint32, value: uint32): void {
        const width = this.schema.width(table);
        editRow(this.cells, table).replace((row - 1) * width + position, value);
    }

    // An index into one of several tables.
    coded(set: uint32, table: uint32, row: uint32): uint32 {
        for (let position: uint32 = 0; position < this.schema.size(set); position += 1) {
            if (this.schema.member(set, position) === table) return (row << this.schema.bits(set)) | position;
        }
        throw new Error("The index cannot refer to this table");
    }

    private wideSet(set: uint32): boolean {
        const limit: uint32 = 0x1_0000 >> this.schema.bits(set);
        for (let position: uint32 = 0; position < this.schema.size(set); position += 1) {
            const table = this.schema.member(set, position);
            if (table !== unused && this.count(table) >= limit) return true;
        }
        return false;
    }

    // Whether the column takes four bytes.
    private wide(column: uint32, heaps: HeapSizes): boolean {
        if (column >= several) return this.wideSet(column - several);
        if (column >= index) return this.count(column - index) + this.outside.at(column - index) > 0xffff;
        if (column === name) return heaps.names > 0xffff;
        if (column === identity) return heaps.identities > 0xffff;
        if (column === blob) return heaps.blobs > 0xffff;
        return column === four;
    }

    private writeRows(output: mut<Bytes>, table: uint32, heaps: HeapSizes): void {
        const width = this.schema.width(table);
        let wide = new Uint32Vector(width);
        for (let position: uint32 = 0; position < width; position += 1) {
            wide.append(this.wide(this.schema.column(table, position), heaps) ? 1 : 0);
        }
        const count = rowAt(this.cells, table).count();
        for (let cell: uint32 = 0; cell < count; cell += 1) output.number(rowAt(this.cells, table).at(cell), wide.at(cell % width) !== 0);
    }

    // The stream with all tables. `sorted` names those that the format wants in an order; they are in this order already.
    write(heaps: HeapSizes): Bytes {
        let output = new Bytes();
        output.word(0);
        output.half(2);
        output.byte(heaps.flags());
        output.byte(1);
        let low: uint32 = 0;
        let high: uint32 = 0;
        for (let table: uint32 = 0; table < tableCount; table += 1) {
            if (this.count(table) === 0) continue;
            if (table < 32) low = low | (1 << table);
            else high = high | (1 << (table - 32));
        }
        output.word(low);
        output.word(high);
        output.word(0x3301_fa00);
        // The scopes of a debug file have an order too.
        output.word(this.count(tableLocalScope) === 0 ? 0x1600 : 0x04_1600);
        for (let table: uint32 = 0; table < tableCount; table += 1) {
            const count = this.count(table);
            if (count !== 0) output.word(count);
        }
        for (let table: uint32 = 0; table < tableCount; table += 1) this.writeRows(output, table, heaps);
        output.align(4);
        return move(output);
    }
}
