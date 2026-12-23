import type { mut } from "@platform/core";
import type { Program } from "@program/program";
import type { TypeId } from "@types/type-rows";
import type { Tree } from "../tree/tree.js";
import type { ClrTypeId } from "../tree/type.js";
import { type Passing, passingOf } from "./result.js";
import { type Content, OutputTypes, Shapes } from "./shape.js";
import { Sizes } from "./size.js";

// The form of everything in one program.
export class Layout {
    readonly shapes: Shapes;
    readonly sizes: Sizes;
    types: OutputTypes;

    constructor(program: Program) {
        this.shapes = new Shapes(program);
        this.sizes = new Sizes(program, this.shapes);
        this.types = new OutputTypes(program);
    }

    type(this: mut<Layout>, tree: mut<Tree>, program: Program, type: TypeId): ClrTypeId {
        return this.types.of(tree, program, this.shapes, type);
    }

    content(this: mut<Layout>, tree: mut<Tree>, program: Program, content: Content): ClrTypeId {
        return this.types.passed(tree, program, this.shapes, content);
    }

    passing(content: Content): Passing { return passingOf(this.sizes, content); }
}
