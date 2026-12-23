import { Graph } from "@base/graph";
import { Id } from "@base/id";
import { type Uint32Vector, zeros } from "@base/uint32-vector";
import type { ClassLayout, Field } from "@core/layout";
import { domainFloat32, domainInt16, domainInt32, domainInt64, domainInt8, domainUInt16, domainUInt32, domainUInt64, domainUInt8, libraryIndex, NumericDomain } from "@names/standard";
import { appendRow, createList, type List, rowAt } from "@platform/list";
import { Error, type ImplicitlyCopyable, is, type mut, type uint32 } from "@platform/core";
import type { Program } from "@program/program";
import { type Kind, kindBoolean, kindNever, kindString, kindVoid } from "@types/domains";
import { ClassType, LibraryType, type PassingMode, Primitive, type TypeId, type TypeRow } from "@types/type-rows";
import { elementBoolean, elementFloat32, elementFloat64, elementInt16, elementInt32, elementInt64, elementInt8, elementText, elementUInt16, elementUInt32, elementUInt64, elementUInt8, elementVoid } from "../../metadata/signature.js";
import { Definition, type DefinitionForm, FieldRow, formObject, formStackValue, formValue } from "../tree/definition.js";
import { type FieldId, FieldKey } from "../tree/member.js";
import type { Tree } from "../tree/tree.js";
import { type ClrType, type ClrTypeId, DefinedType, type DefinitionId, PlainType } from "../tree/type.js";

export class NumberShape implements ImplicitlyCopyable {
    readonly domain: NumericDomain;

    constructor(domain: NumericDomain) { this.domain = domain; }
}

// A truth value, a text, an index or nothing: a type with a byte of its own in a signature.
export class PlainShape implements ImplicitlyCopyable {
    readonly element: uint32;

    constructor(element: uint32) { this.element = element; }
}

export class ClassShape implements ImplicitlyCopyable {
    readonly layout: ClassLayout;
    readonly form: DefinitionForm;

    constructor(layout: ClassLayout, form: DefinitionForm) {
        this.layout = layout;
        this.form = form;
    }

    // One object with several names.
    shared(): boolean { return this.form.same(formObject); }
}

// A type that this backend cannot translate yet.
export class LaterShape implements ImplicitlyCopyable {
    constructor() {}
}

export type Shape = NumberShape | PlainShape | ClassShape | LaterShape;

// The byte of a number in a signature.
export function numberElement(domain: NumericDomain): uint32 {
    if (domain.same(domainInt8)) return elementInt8;
    if (domain.same(domainInt16)) return elementInt16;
    if (domain.same(domainInt32)) return elementInt32;
    if (domain.same(domainInt64)) return elementInt64;
    if (domain.same(domainUInt8)) return elementUInt8;
    if (domain.same(domainUInt16)) return elementUInt16;
    if (domain.same(domainUInt32)) return elementUInt32;
    if (domain.same(domainUInt64)) return elementUInt64;
    return domain.same(domainFloat32) ? elementFloat32 : elementFloat64;
}

function primitiveShape(kind: Kind): Shape {
    const subject = kind.subject;
    if (is<NumericDomain>(subject)) return new NumberShape(subject);
    if (kind.same(kindBoolean)) return new PlainShape(elementBoolean);
    if (kind.same(kindString)) return new PlainShape(elementText);
    return kind.same(kindVoid) || kind.same(kindNever) ? new PlainShape(elementVoid) : new LaterShape();
}

function fieldAt(program: Program, layout: ClassLayout, position: uint32): Field {
    return program.rows.fields.at(program.rows.pool.at(layout.fields, position));
}

function classShape(program: Program, type: TypeId): Shape {
    const layout = program.rows.classLayout(type);
    if (layout === null || layout.form.category !== null || layout.form.external !== null) return new LaterShape();
    return new ClassShape(layout, layout.form.reference ? formObject : formValue);
}

function shapeOf(program: Program, type: TypeId): Shape {
    const row = program.types.at(type);
    if (row.open || row.patterned) return new LaterShape();
    const shape = row.shape;
    if (is<Primitive>(shape)) return primitiveShape(shape.domain);
    if (is<LibraryType>(shape)) return shape.family.same(libraryIndex) ? new PlainShape(elementUInt32) : new LaterShape();
    return is<ClassType>(shape) ? classShape(program, type) : new LaterShape();
}

function isReference(program: Program, type: TypeId): boolean {
    const layout = program.rows.classLayout(type);
    return layout !== null && layout.form.reference;
}

// The form of each type of a program.
export class Shapes {
    private rows: List<Shape>;

    constructor(program: Program) {
        const count = program.types.count();
        let unavailable = zeros(count);
        let loans = zeros(count);
        let allFields = new Graph(count);
        let inlineFields = new Graph(count);
        let base = createList<Shape>();
        for (let position: uint32 = 0; position < count; position += 1) {
            const shape = shapeOf(program, new Id<TypeRow>(position));
            appendRow(base, shape);
            if (is<LaterShape>(shape)) unavailable.replace(position, 1);
        }
        // Edges go from a field type to the classes that contain it in their fields.
        for (let position: uint32 = 0; position < program.rows.classes.count(); position += 1) {
            const layout = program.rows.classes.at(new Id<ClassLayout>(position));
            const owner = layout.type.position;
            const value = !layout.form.reference;
            for (let fieldPosition: uint32 = 0; fieldPosition < layout.fields.count; fieldPosition += 1) {
                const field = fieldAt(program, layout, fieldPosition);
                allFields.connect(field.type.position, owner);
                if (!field.content.owned()) {
                    loans.replace(owner, 1);
                } else if (value && !isReference(program, field.type)) {
                    // A reference has its own object, so its loans stay out of the outer value.
                    inlineFields.connect(field.type.position, owner);
                }
            }
        }
        allFields.spread(unavailable);
        inlineFields.spread(loans);
        this.rows = createList<Shape>();
        for (let position: uint32 = 0; position < count; position += 1) {
            const baseShape = rowAt(base, position);
            if (unavailable.at(position) !== 0) {
                appendRow<Shape>(this.rows, new LaterShape());
            } else if (is<ClassShape>(baseShape) && !baseShape.shared() && loans.at(position) !== 0) {
                appendRow<Shape>(this.rows, new ClassShape(baseShape.layout, formStackValue));
            } else {
                appendRow(this.rows, baseShape);
            }
        }
    }

    at(type: TypeId): Shape {
        const shape = rowAt(this.rows, type.position);
        if (is<LaterShape>(shape)) throw new Error("Not written yet: a type");
        return shape;
    }

    // Whether this backend can translate the type, with everything in it.
    known(type: TypeId): boolean { return !is<LaterShape>(rowAt(this.rows, type.position)); }

    // Whether the type has no value, as the result of a function that gives nothing.
    nothing(type: TypeId): boolean {
        const shape = rowAt(this.rows, type.position);
        return is<PlainShape>(shape) && shape.element === elementVoid;
    }

    // Null for a type that is not a class of the program, and for one that is not written yet.
    find(type: TypeId): ClassShape | null {
        const shape = rowAt(this.rows, type.position);
        return is<ClassShape>(shape) ? shape : null;
    }

    classAt(type: TypeId): ClassShape {
        const shape = this.find(type);
        if (shape === null) throw new Error("Expected a class");
        return shape;
    }

    field(program: Program, type: TypeId, position: uint32): Field { return fieldAt(program, this.classAt(type).layout, position); }
}

// The types of the output, made when they are used for the first time.
export class OutputTypes {
    // By type of the program: the type of the output plus one, its definition plus one, its first field.
    private types: Uint32Vector;
    private definitions: Uint32Vector;
    private fields: Uint32Vector;

    constructor(program: Program) {
        const count = program.types.count();
        this.types = zeros(count);
        this.definitions = zeros(count);
        this.fields = zeros(count);
    }

    // The form of a value of this type.
    of(this: mut<OutputTypes>, tree: mut<Tree>, program: Program, shapes: Shapes, type: TypeId): ClrTypeId {
        const known = this.types.at(type.position);
        if (known !== 0) return new Id<ClrType>(known - 1);
        const shape = shapes.at(type);
        if (is<ClassShape>(shape)) return this.define(tree, program, shapes, type);
        if (is<LaterShape>(shape)) throw new Error("Not written yet: a type");
        const element = is<NumberShape>(shape) ? numberElement(shape.domain) : shape.element;
        const id = tree.types.add(new PlainType(element));
        this.types.replace(type.position, id.position + 1);
        return id;
    }

    // The same for a loan of it.
    passed(this: mut<OutputTypes>, tree: mut<Tree>, program: Program, shapes: Shapes, slot: Content): ClrTypeId {
        const type = this.of(tree, program, shapes, slot.type);
        return slot.mode.owned() ? type : tree.reference(type);
    }

    private define(this: mut<OutputTypes>, tree: mut<Tree>, program: Program, shapes: Shapes, type: TypeId): ClrTypeId {
        const shape = shapes.classAt(type);
        const definition: DefinitionId = tree.define(new Definition(shape.layout.name, shape.form));
        const id = tree.types.add(new DefinedType(definition, !shape.shared()));
        this.types.replace(type.position, id.position + 1);
        this.definitions.replace(type.position, definition.position + 1);
        // The types of the fields come first, so the fields of this class stand together.
        let contents = zeros(shape.layout.fields.count);
        for (let position: uint32 = 0; position < shape.layout.fields.count; position += 1) {
            const field = fieldAt(program, shape.layout, position);
            contents.replace(position, this.passed(tree, program, shapes, new Content(field.type, field.content)).position);
        }
        this.fields.replace(type.position, tree.fields.count());
        for (let position: uint32 = 0; position < shape.layout.fields.count; position += 1) {
            const field = fieldAt(program, shape.layout, position);
            tree.addField(new FieldRow(definition, field.name, new Id<ClrType>(contents.at(position))));
        }
        return id;
    }

    // A field of a class whose type was asked for before.
    field(type: TypeId, position: uint32): FieldId {
        if (this.definitions.at(type.position) === 0) throw new Error("A field of a class that is not defined");
        return new Id<FieldKey>(this.fields.at(type.position) + position);
    }
}

// What a slot, an input, a result or a field contains: a value, or a loan of one.
export class Content implements ImplicitlyCopyable {
    readonly type: TypeId;
    readonly mode: PassingMode;

    constructor(type: TypeId, mode: PassingMode) {
        this.type = type;
        this.mode = mode;
    }
}
