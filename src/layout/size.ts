import { Id } from "@base/id";
import { type Uint32Vector, zeros } from "@base/uint32-vector";
import { type mut, is, type uint32 } from "@platform/core";
import type { Program } from "@program/program";
import type { TypeId, TypeRow } from "@types/type-rows";
import { elementBoolean, elementInt16, elementInt8, elementInt32, elementFloat32, elementUInt16, elementUInt32, elementUInt8, elementVoid } from "../../metadata/signature.js";
import { ClassShape, NumberShape, numberElement, PlainShape, type Shapes } from "./shape.js";

// A reference, on every platform with 64 bits.
const word: uint32 = 8;

function plainSize(element: uint32): uint32 {
    if (element === elementVoid) return 0;
    if (element === elementBoolean || element === elementInt8 || element === elementUInt8) return 1;
    if (element === elementInt16 || element === elementUInt16) return 2;
    return element === elementInt32 || element === elementUInt32 || element === elementFloat32 ? 4 : word;
}

function rounded(size: uint32, alignment: uint32): uint32 {
    const rest = size % alignment;
    return rest === 0 ? size : size + alignment - rest;
}

// The bytes that a value of each type takes.
export class Sizes {
    // Plus one, or zero before the type was measured.
    private bytes: Uint32Vector;
    private alignments: Uint32Vector;

    constructor(program: Program, shapes: Shapes) {
        const count = program.types.count();
        this.bytes = zeros(count);
        this.alignments = zeros(count);
        for (let position: uint32 = 0; position < count; position += 1) {
            const type = new Id<TypeRow>(position);
            if (shapes.known(type)) this.measure(program, shapes, type);
        }
    }

    of(type: TypeId): uint32 { return this.bytes.at(type.position) - 1; }

    private measure(this: mut<Sizes>, program: Program, shapes: Shapes, type: TypeId): void {
        if (this.bytes.at(type.position) !== 0) return;
        const shape = shapes.at(type);
        if (is<ClassShape>(shape)) {
            if (shape.shared()) this.set(type, word, word);
            else this.fields(program, shapes, type);
        } else {
            const element = is<NumberShape>(shape) ? numberElement(shape.domain) : is<PlainShape>(shape) ? shape.element : elementVoid;
            const size = plainSize(element);
            this.set(type, size, size === 0 ? 1 : size);
        }
    }

    private set(this: mut<Sizes>, type: TypeId, size: uint32, alignment: uint32): void {
        this.bytes.replace(type.position, size + 1);
        this.alignments.replace(type.position, alignment);
    }

    private fields(this: mut<Sizes>, program: Program, shapes: Shapes, type: TypeId): void {
        let size: uint32 = 0;
        let widest: uint32 = 1;
        const count = shapes.classAt(type).layout.fields.count;
        for (let position: uint32 = 0; position < count; position += 1) {
            const field = shapes.field(program, type, position);
            let bytes = word;
            let alignment = word;
            if (field.content.owned()) {
                this.measure(program, shapes, field.type);
                bytes = this.of(field.type);
                alignment = this.alignments.at(field.type.position);
            }
            size = rounded(size, alignment) + bytes;
            if (alignment > widest) widest = alignment;
        }
        // .NET gives a value without fields one byte.
        this.set(type, size === 0 ? 1 : rounded(size, widest), widest);
    }
}
