import { Graph } from "@base/graph";
import { Id } from "@base/id";
import { Uint32Vector, zeros } from "@base/uint32-vector";
import { Error, is, type mut, type uint32 } from "@platform/core";
import type { Program } from "@program/program";
import type { TypeId, TypeRow } from "@types/type-rows";
import { elementBoolean, elementFloat32, elementInt16, elementInt32, elementInt8, elementUInt16, elementUInt32, elementUInt8, elementVoid } from "../../metadata/signature.js";
import { ClassShape, NumberShape, numberElement, PlainShape, type Shapes } from "./shape.js";

// A reference, on every platform with 64 bits.
const word: uint32 = 8;
// The largest size that one value may take.
const maxBytes: uint32 = 65535;

function plainSize(element: uint32): uint32 {
    if (element === elementVoid) return 0;
    if (element === elementBoolean || element === elementInt8 || element === elementUInt8) return 1;
    if (element === elementInt16 || element === elementUInt16) return 2;
    return element === elementInt32 || element === elementUInt32 || element === elementFloat32 ? 4 : word;
}

function padding(size: uint32, alignment: uint32): uint32 {
    const rest = size % alignment;
    return rest === 0 ? 0 : alignment - rest;
}

function fits(current: uint32, added: uint32): boolean {
    return added <= maxBytes - current;
}

function inlineField(shapes: Shapes, type: TypeId, owned: boolean): boolean {
    if (!owned) return false;
    const shape = shapes.at(type);
    return !(is<ClassShape>(shape) && shape.shared());
}

// The bytes that a value of each type takes.
export class Sizes {
    private bytes: Uint32Vector;
    private alignments: Uint32Vector;
    private measured: Uint32Vector;
    private overflow: Uint32Vector;

    constructor(program: Program, shapes: Shapes) {
        const count = program.types.count();
        this.bytes = zeros(count);
        this.alignments = zeros(count);
        this.measured = zeros(count);
        this.overflow = zeros(count);
        this.measureAll(program, shapes, count);
    }

    of(type: TypeId): uint32 {
        if (this.measured.at(type.position) === 0) throw new Error("Not written yet: a type");
        if (this.invalid(type)) throw new Error("A layout has no size");
        return this.bytes.at(type.position);
    }

    invalid(type: TypeId): boolean { return this.overflow.at(type.position) !== 0; }

    private measureAll(this: mut<Sizes>, program: Program, shapes: Shapes, count: uint32): void {
        let allFields = new Graph(count);
        let inlineFields = new Graph(count);
        let waiting = zeros(count);
        for (let position: uint32 = 0; position < count; position += 1) {
            const type = new Id<TypeRow>(position);
            if (!shapes.known(type)) continue;
            const shape = shapes.at(type);
            if (!is<ClassShape>(shape)) continue;
            for (let fieldPosition: uint32 = 0; fieldPosition < shape.layout.fields.count; fieldPosition += 1) {
                const field = shapes.field(program, type, fieldPosition);
                allFields.connect(field.type.position, position);
                if (!shape.shared() && inlineField(shapes, field.type, field.content.owned())) {
                    inlineFields.connect(field.type.position, position);
                    const before = waiting.at(position);
                    waiting.replace(position, before + 1);
                }
            }
        }
        let ready = new Uint32Vector(0xffff_ffff);
        for (let position: uint32 = 0; position < count; position += 1) {
            if (shapes.known(new Id<TypeRow>(position)) && waiting.at(position) === 0) ready.append(position);
        }
        while (ready.count() !== 0) {
            const node = ready.pop();
            if (this.measured.at(node) !== 0) continue;
            this.compute(program, shapes, new Id<TypeRow>(node));
            for (let edge = inlineFields.first(node); edge !== 0; edge = inlineFields.next(edge)) {
                const parent = inlineFields.target(edge);
                const prior = waiting.at(parent);
                waiting.replace(parent, prior - 1);
                if (prior === 1) ready.append(parent);
            }
        }
        for (let position: uint32 = 0; position < count; position += 1) {
            if (shapes.known(new Id<TypeRow>(position)) && this.measured.at(position) === 0) throw new Error("A value contains itself");
        }
        allFields.spread(this.overflow);
    }

    private compute(this: mut<Sizes>, program: Program, shapes: Shapes, type: TypeId): void {
        const shape = shapes.at(type);
        if (is<ClassShape>(shape) && !shape.shared()) {
            this.fields(program, shapes, type);
            return;
        }
        if (is<ClassShape>(shape)) {
            this.store(type, word, word);
            return;
        }
        const element = is<NumberShape>(shape) ? numberElement(shape.domain) : is<PlainShape>(shape) ? shape.element : elementVoid;
        const size = plainSize(element);
        this.store(type, size, size === 0 ? 1 : size);
    }

    private fields(this: mut<Sizes>, program: Program, shapes: Shapes, type: TypeId): void {
        const count = shapes.classAt(type).layout.fields.count;
        let size: uint32 = 0;
        let widest: uint32 = 1;
        let over = false;
        for (let position: uint32 = 0; position < count; position += 1) {
            const field = shapes.field(program, type, position);
            let bytes = word;
            let alignment = word;
            if (inlineField(shapes, field.type, field.content.owned())) {
                if (this.overflow.at(field.type.position) !== 0) {
                    over = true;
                    break;
                }
                bytes = this.of(field.type);
                alignment = this.alignments.at(field.type.position);
            }
            if (alignment > widest) widest = alignment;
            const pad = padding(size, alignment);
            if (!fits(size, pad)) {
                over = true;
                break;
            }
            size = size + pad;
            if (!fits(size, bytes)) {
                over = true;
                break;
            }
            size = size + bytes;
        }
        if (!over) {
            // .NET gives a value without fields one byte.
            if (size === 0) size = 1;
            const pad = padding(size, widest);
            if (!fits(size, pad)) over = true;
            else size = size + pad;
        }
        if (over) this.fail(type);
        else this.store(type, size, widest);
    }

    private store(this: mut<Sizes>, type: TypeId, size: uint32, alignment: uint32): void {
        this.bytes.replace(type.position, size);
        this.alignments.replace(type.position, alignment);
        this.measured.replace(type.position, 1);
    }

    private fail(this: mut<Sizes>, type: TypeId): void {
        this.overflow.replace(type.position, 1);
        this.measured.replace(type.position, 1);
    }
}
