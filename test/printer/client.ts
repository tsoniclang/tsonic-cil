import { IdList } from "@base/id-list";
import type { mut, uint32 } from "tsonic/core";
import { ilAdd, ilEndFinally, ilJump, ilJumpFalse, ilLeave, ilLoadInput, ilLoadLocal, ilLoadNull, ilLoadStatic, ilMultiply, ilNop, ilPop, ilReturn, ilStoreInput, ilStoreLocal,
    ilStoreStatic, ilSubtract, ilThrow, type OpCode } from "../../metadata/opcode.js";
import { elementInt32 } from "../../metadata/signature.js";
import { printAssembly, type PrintedAssembly } from "../../src/printer/image.js";
import { Names } from "../../src/printer/names.js";
import { typeException } from "../../src/runtime/framework.js";
import { Definition, FieldRow, formModule } from "../../src/tree/definition.js";
import { type Instruction, type InstructionId, Jump, Local, Mark, Plain, Region, regionCatch, regionFault, regionFinally, Spot, Target, type TargetId, WithField, WithInput,
    WithLocal, WithNumber } from "../../src/tree/instruction.js";
import type { FieldId } from "../../src/tree/member.js";
import { Method, MethodBody } from "../../src/tree/method.js";
import { Tree } from "../../src/tree/tree.js";
import type { ClrType, ClrTypeId, DefinitionId } from "../../src/tree/type.js";
import { Id } from "@base/id";

// A static class `main` whose functions take and give an `int32`, and the function that is written now.
class Sketch {
    tree: Tree;
    owner: DefinitionId;
    readonly number: ClrTypeId;
    // The digits that a function wrote, as one number.
    readonly digits: FieldId;
    items: IdList<Instruction>;
    locals: IdList<Local>;
    targets: uint32;

    constructor() {
        this.tree = new Tree("sketch");
        this.owner = this.tree.define(new Definition("main", formModule));
        this.number = this.tree.plain(elementInt32);
        this.digits = this.tree.addField(new FieldRow(this.owner, "digits", this.number));
        this.items = new IdList<Instruction>();
        this.locals = new IdList<Local>();
        this.targets = 0;
    }

    add(this: mut<Sketch>, row: Instruction): void {
        const id = this.tree.instructions.add(row);
        this.items.append(id);
    }

    run(this: mut<Sketch>, code: OpCode): void { this.add(new Plain(code)); }
    load(this: mut<Sketch>, value: uint32): void { this.add(new WithNumber(value)); }

    target(this: mut<Sketch>): TargetId {
        this.targets += 1;
        return new Id<Target>(this.targets - 1);
    }

    digit(this: mut<Sketch>, value: uint32): void {
        const digits = this.digits;
        this.add(new WithField(ilLoadStatic, digits));
        this.load(10);
        this.run(ilMultiply);
        this.load(value);
        this.run(ilAdd);
        this.add(new WithField(ilStoreStatic, digits));
    }

    // What was added since the last call, as one instruction.
    group(this: mut<Sketch>): InstructionId {
        const id = this.tree.group(this.items);
        this.items = new IdList<Instruction>();
        return id;
    }

    end(this: mut<Sketch>, name: string, path: string | null): void {
        const code = this.group();
        const locals = this.tree.locals.run(this.locals);
        let inputs = new IdList<ClrType>();
        inputs.append(this.number);
        const signature = this.tree.signature(inputs, this.number);
        const body = new MethodBody(locals, code, this.targets);
        this.tree.addMethod(new Method(this.owner, name, signature, path, body));
        this.locals = new IdList<Local>();
        this.targets = 0;
    }

    identity(this: mut<Sketch>, name: string): void {
        this.add(new WithInput(ilLoadInput, 0));
        this.run(ilReturn);
        this.end(name, "many.ts");
    }
}

function printed(sketch: Sketch): PrintedAssembly { return printAssembly(sketch.tree, new Names(sketch.tree)); }

// forward: 1 for 0, and otherwise 2, with a jump over `count` bytes. backward: the sum of 1 to the input, with a jump back.
export function jumps(count: uint32): PrintedAssembly {
    let sketch = new Sketch();
    const far = sketch.target();
    sketch.add(new WithInput(ilLoadInput, 0));
    sketch.add(new Jump(ilJumpFalse, far));
    for (let position: uint32 = 0; position < count; position += 1) sketch.run(ilNop);
    sketch.load(2);
    sketch.run(ilReturn);
    sketch.add(new Mark(far));
    sketch.load(1);
    sketch.run(ilReturn);
    sketch.end("forward", null);
    const again = sketch.target();
    const done = sketch.target();
    sketch.load(0);
    sketch.add(new Mark(again));
    sketch.add(new WithInput(ilLoadInput, 0));
    sketch.add(new Jump(ilJumpFalse, done));
    sketch.add(new WithInput(ilLoadInput, 0));
    sketch.run(ilAdd);
    sketch.add(new WithInput(ilLoadInput, 0));
    sketch.load(1);
    sketch.run(ilSubtract);
    sketch.add(new WithInput(ilStoreInput, 0));
    for (let position: uint32 = 0; position < count; position += 1) sketch.run(ilNop);
    sketch.add(new Jump(ilJump, again));
    sketch.add(new Mark(done));
    sketch.run(ilReturn);
    sketch.end("backward", null);
    return printed(sketch);
}

// A body in `fault` in `finally` in `catch`. Each part writes its digit, and the body fails if the input is not 0.
export function regions(): PrintedAssembly {
    let sketch = new Sketch();
    const end = sketch.target();
    const well = sketch.target();
    const digits = sketch.digits;
    sketch.digit(1);
    sketch.add(new WithInput(ilLoadInput, 0));
    sketch.add(new Jump(ilJumpFalse, well));
    sketch.run(ilLoadNull);
    sketch.run(ilThrow);
    sketch.add(new Mark(well));
    sketch.add(new Jump(ilLeave, end));
    const body = sketch.group();
    sketch.digit(2);
    sketch.run(ilEndFinally);
    const fault = sketch.group();
    const inner = sketch.tree.instructions.add(new Region(regionFault, body, fault, null));
    sketch.digit(3);
    sketch.run(ilEndFinally);
    const last = sketch.group();
    const middle = sketch.tree.instructions.add(new Region(regionFinally, inner, last, null));
    sketch.run(ilPop);
    sketch.digit(4);
    sketch.add(new Jump(ilLeave, end));
    const caught = sketch.group();
    const errors = sketch.tree.types.add(typeException);
    sketch.load(0);
    sketch.add(new WithField(ilStoreStatic, digits));
    sketch.add(new Region(regionCatch, middle, caught, errors));
    sketch.add(new Mark(end));
    sketch.add(new WithField(ilLoadStatic, digits));
    sketch.run(ilReturn);
    sketch.end("run", null);
    return printed(sketch);
}

// sum: adds `count` ones, all on the stack at the same time. bytes: `count` bytes of code before the last two.
export function sizes(count: uint32): PrintedAssembly {
    let sketch = new Sketch();
    for (let position: uint32 = 0; position < count; position += 1) sketch.load(1);
    for (let position: uint32 = 1; position < count; position += 1) sketch.run(ilAdd);
    sketch.run(ilReturn);
    sketch.end("sum", null);
    for (let position: uint32 = 0; position < count; position += 1) sketch.run(ilNop);
    sketch.load(1);
    sketch.run(ilReturn);
    sketch.end("bytes", null);
    return printed(sketch);
}

// A function with a named local and one without a name, and five parts of the source: far apart, and backwards.
export function spots(): PrintedAssembly {
    let sketch = new Sketch();
    const named = sketch.tree.locals.add(new Local("total", sketch.number));
    const unnamed = sketch.tree.locals.add(new Local(null, sketch.number));
    sketch.locals.append(unnamed);
    sketch.locals.append(named);
    // Nothing is written for the first one, because the second one begins at the same place.
    sketch.add(new Spot(9, 9, 9, 10));
    sketch.add(new Spot(3, 5, 3, 5));
    sketch.load(1);
    sketch.add(new WithLocal(ilStoreLocal, new Id<Local>(1)));
    sketch.add(new Spot(70_000, 300, 70_000, 9_000));
    sketch.add(new WithLocal(ilLoadLocal, new Id<Local>(1)));
    sketch.add(new Spot(1, 20_000, 200, 2));
    sketch.run(ilNop);
    sketch.add(new Spot(64, 64, 66, 1));
    sketch.run(ilReturn);
    sketch.end("run", "part/größe.ts");
    sketch.load(7);
    sketch.run(ilReturn);
    sketch.end("without", null);
    return printed(sketch);
}

// Two ways to one place with a different number of values on the stack.
export function uneven(): PrintedAssembly {
    let sketch = new Sketch();
    const end = sketch.target();
    sketch.load(1);
    sketch.add(new WithInput(ilLoadInput, 0));
    sketch.add(new Jump(ilJumpFalse, end));
    sketch.load(1);
    sketch.add(new Mark(end));
    sketch.run(ilReturn);
    sketch.end("run", null);
    return printed(sketch);
}

// So many functions `f`, that each give the input back. A type holds 32,768 of them, and the indexes get four bytes above 65,535 rows.
export function many(count: uint32): PrintedAssembly {
    let sketch = new Sketch();
    for (let position: uint32 = 0; position < count; position += 1) {
        if (position === 32_768) {
            const other = sketch.tree.define(new Definition("other", formModule));
            sketch.owner = other;
        }
        sketch.identity("f");
    }
    return printed(sketch);
}

// Five requests for names that collide in one type.
export function collisions(): PrintedAssembly {
    let sketch = new Sketch();
    sketch.identity("f");
    sketch.identity("f_1");
    sketch.identity("f");
    sketch.identity("f");
    sketch.identity("f_2");
    return printed(sketch);
}
