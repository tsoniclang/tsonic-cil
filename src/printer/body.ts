import type { Id } from "@base/id";
import { appendRow, createList, type List, replaceRow, rowAt, rowCount } from "@platform/list";
import { type borrow, Error, type ImplicitlyCopyable, is, move, type mut, type owned, type uint32 } from "@platform/core";
import type { Bytes } from "../../metadata/bytes.js";
import { ilEndFinally, ilJump, ilLeave, ilLoadNumber, ilLoadObject, ilLoadSingle, ilLoadText, ilNewObject, ilReturn, ilStoreObject, ilThrow, type OpCode } from "../../metadata/opcode.js";
import { elementVoid } from "../../metadata/signature.js";
import { tableField, tableMethodDef } from "../../metadata/tables.js";
import { Group, type InstructionId, Invoke, Jump, Mark, Plain, Region, regionCatch, regionFault, regionFinally, Spot, type WithBits, WithField, WithInput, WithLocal, WithNumber, WithText, WithType } from "../tree/instruction.js";
import { MethodKey, type Signature } from "../tree/member.js";
import type { Method, MethodBody } from "../tree/method.js";
import type { Tree } from "../tree/tree.js";
import { type ClrTypeId, PlainType } from "../tree/type.js";
import { loadForm, slotForm, storeForm } from "./forms.js";
import { Code, type Point } from "./jumps.js";
import type { Order } from "./order.js";
import { Depth } from "./stack.js";
import type { Tokens } from "./tokens.js";

// A protected region between places of the code.
class RegionRow implements ImplicitlyCopyable {
    readonly region: Region;
    readonly start: Point;
    readonly middle: Point;
    readonly end: Point;

    constructor(region: Region, start: Point, middle: Point, end: Point) {
        this.region = region;
        this.start = start;
        this.middle = middle;
        this.end = end;
    }
}

// Where the code of a part of the source begins.
export class SpotRow implements ImplicitlyCopyable {
    readonly at: uint32;
    readonly spot: Spot;

    constructor(at: uint32, spot: Spot) {
        this.at = at;
        this.spot = spot;
    }
}

// The same before the jumps have a length.
class OpenSpot implements ImplicitlyCopyable {
    readonly at: Point;
    readonly spot: Spot;

    constructor(at: Point, spot: Spot) {
        this.at = at;
        this.spot = spot;
    }
}

// What the debug file and the row of a method need to know about its code.
export class PrintedBody {
    readonly start: uint32;
    readonly size: uint32;
    // The token of the types of its locals, or zero.
    readonly locals: uint32;
    readonly spots: List<SpotRow>;

    constructor(start: uint32, size: uint32, locals: uint32, spots: owned<List<SpotRow>>) {
        this.start = start;
        this.size = size;
        this.locals = locals;
        this.spots = move(spots);
    }
}

// Whether the type has no value.
function nothing(tree: Tree, id: ClrTypeId): boolean {
    const type = tree.types.at(id);
    return is<PlainType>(type) && type.element === elementVoid;
}

// The bytes of one method.
class BodyWriter {
    private readonly tree: borrow<Tree, tree>;
    private readonly order: borrow<Order, order>;
    private tokens: mut<Tokens, tokens>;
    code: Code;
    depth: Depth;
    // An inner region stands before the one around it, as the format asks for.
    regions: List<RegionRow>;
    private spots: List<OpenSpot>;
    private readonly returns: boolean;

    constructor(tree: Tree, order: Order, tokens: mut<Tokens>, method: Method, body: MethodBody) {
        this.tree = tree;
        this.order = order;
        this.tokens = tokens;
        this.code = new Code(body.targets);
        this.depth = new Depth(body.targets);
        this.regions = createList<RegionRow>();
        this.spots = createList<OpenSpot>();
        this.returns = !nothing(tree, method.signature.result);
    }

    private opcode(this: mut<BodyWriter>, code: OpCode): void {
        if (code.code > 0xff) this.code.bytes.byte(code.code >> 8);
        this.code.bytes.byte(code.code);
    }

    write(this: mut<BodyWriter>, id: InstructionId): void {
        const row = this.tree.instructions.at(id);
        if (is<Group>(row)) {
            for (let position: uint32 = 0; position < row.items.count; position += 1) {
                const item = this.tree.instructions.item(row.items, position);
                this.write(item);
            }
        } else if (is<Mark>(row)) {
            this.depth.mark(row.target);
            this.code.mark(row.target);
        } else if (!this.depth.reached) {
            // What control never reaches is not written.
            return;
        } else if (is<Region>(row)) this.region(row);
        else if (is<Spot>(row)) this.spot(row);
        else if (is<Jump>(row)) this.jump(row);
        else if (is<Plain>(row)) this.plain(row.code);
        else if (is<Invoke>(row)) this.invoke(row);
        else if (is<WithLocal>(row)) this.slot(row.code, row.local.position);
        else if (is<WithInput>(row)) this.slot(row.code, row.position);
        else if (is<WithType>(row)) this.typed(row);
        else if (is<WithField>(row)) {
            this.opcode(row.code);
            this.code.bytes.word((tableField << 24) | this.order.field(row.field));
            this.depth.step(row.code.takes, row.code.gives);
        } else this.constant(row);
    }

    // Of several parts of the source at one place, the last one has code.
    private spot(this: mut<BodyWriter>, spot: Spot): void {
        const here = this.code.here();
        const count = rowCount(this.spots);
        const last = count === 0 ? null : rowAt(this.spots, count - 1).at;
        const row = new OpenSpot(here, spot);
        if (last !== null && last.bytes === here.bytes && last.jumps === here.jumps) replaceRow(this.spots, count - 1, row);
        else appendRow(this.spots, row);
    }

    // The parts of the source with offsets in the finished code.
    finished(): List<SpotRow> {
        let result = createList<SpotRow>();
        for (let position: uint32 = 0; position < rowCount(this.spots); position += 1) {
            const row = rowAt(this.spots, position);
            appendRow(result, new SpotRow(this.code.offset(row.at), row.spot));
        }
        return move(result);
    }

    private region(this: mut<BodyWriter>, region: Region): void {
        const start = this.code.here();
        this.write(region.body);
        const middle = this.code.here();
        this.depth.open(region.kind.same(regionCatch) ? 1 : 0);
        this.write(region.handler);
        this.depth.stop();
        const end = this.code.here();
        appendRow(this.regions, new RegionRow(region, start, middle, end));
    }

    private jump(this: mut<BodyWriter>, row: Jump): void {
        this.depth.step(row.code.takes, 0);
        this.code.jump(row.code, row.target);
        if (row.code.same(ilLeave)) this.depth.leave(row.target);
        else {
            this.depth.jump(row.target);
            if (row.code.same(ilJump)) this.depth.stop();
        }
    }

    private plain(this: mut<BodyWriter>, code: OpCode): void {
        this.opcode(code);
        if (code.same(ilReturn)) {
            this.depth.step(this.returns ? 1 : 0, 0);
            this.depth.end();
            return;
        }
        this.depth.step(code.takes, code.gives);
        if (code.same(ilThrow) || code.same(ilEndFinally)) this.depth.stop();
    }

    private invoke(this: mut<BodyWriter>, row: Invoke): void {
        this.opcode(row.code);
        const callee = row.callee;
        if (is<Id<MethodKey>>(callee)) {
            this.code.bytes.word((tableMethodDef << 24) | this.order.method(callee));
            const signature = this.tree.methods.at(callee).signature;
            this.called(row.code, signature);
        } else {
            const member = this.tokens.member(callee);
            this.code.bytes.word(member);
            const signature = this.tree.imports.at(callee).signature;
            this.called(row.code, signature);
        }
    }

    private called(this: mut<BodyWriter>, code: OpCode, signature: Signature): void {
        const makes = code.same(ilNewObject);
        const receiver: uint32 = signature.instance && !makes ? 1 : 0;
        this.depth.step(signature.inputs.count + receiver, makes || !nothing(this.tree, signature.result) ? 1 : 0);
    }

    // A local or an input by its position.
    private slot(this: mut<BodyWriter>, code: OpCode, position: uint32): void {
        const form = slotForm(code);
        if (position < 4 && form.first !== 0) this.code.bytes.byte(form.first + position);
        else if (position < 256) {
            this.code.bytes.byte(form.byte);
            this.code.bytes.byte(position);
        } else {
            this.opcode(code);
            this.code.bytes.half(position);
        }
        this.depth.step(code.takes, code.gives);
    }

    // A number, a text or an object has an instruction of its own for a load and a store.
    private typed(this: mut<BodyWriter>, row: WithType): void {
        const type = this.tree.types.at(row.type);
        const form: uint32 = row.code.same(ilLoadObject) ? loadForm(type) : row.code.same(ilStoreObject) ? storeForm(type) : 0;
        if (form !== 0) this.code.bytes.byte(form);
        else {
            this.opcode(row.code);
            const token = this.tokens.type(row.type);
            this.code.bytes.word(token);
        }
        this.depth.step(row.code.takes, row.code.gives);
    }

    private constant(this: mut<BodyWriter>, row: WithNumber | WithBits | WithText): void {
        this.depth.step(0, 1);
        if (is<WithNumber>(row)) {
            this.number(row.value);
            return;
        }
        if (is<WithText>(row)) {
            this.opcode(ilLoadText);
            const literal = this.tokens.heaps.literal(row.text);
            this.code.bytes.word(0x7000_0000 | literal);
            return;
        }
        this.opcode(row.code);
        this.code.bytes.word(row.low);
        if (!row.code.same(ilLoadSingle)) this.code.bytes.word(row.high);
    }

    private number(this: mut<BodyWriter>, value: uint32): void {
        // From -1 to 8 the number is in the instruction, and from -128 to 127 in one byte.
        if (value + 1 < 10) this.code.bytes.byte(0x16 + value);
        else if (value + 128 < 256) {
            this.code.bytes.byte(0x1f);
            this.code.bytes.byte(value);
        } else {
            this.opcode(ilLoadNumber);
            this.code.bytes.word(value);
        }
    }
}

function regionFlag(region: Region): uint32 { return region.kind.same(regionFinally) ? 2 : region.kind.same(regionFault) ? 4 : 0; }

// The table of protected regions behind the code.
function writeRegions(output: mut<Bytes>, tokens: mut<Tokens>, code: Code, regions: List<RegionRow>): void {
    const count = rowCount(regions);
    output.align(4);
    output.word(0x41 | ((count * 24 + 4) << 8));
    for (let position: uint32 = 0; position < count; position += 1) {
        const row = rowAt(regions, position);
        const start = code.offset(row.start);
        const middle = code.offset(row.middle);
        const type = row.region.type;
        output.word(regionFlag(row.region));
        output.word(start);
        output.word(middle - start);
        output.word(middle);
        output.word(code.offset(row.end) - middle);
        output.word(type === null ? 0 : tokens.type(type));
    }
}

// Adds the method to the code of the assembly.
export function writeBody(output: mut<Bytes>, tree: Tree, order: Order, tokens: mut<Tokens>, method: Method): PrintedBody {
    const body = method.body;
    if (body === null) throw new Error("A method without a body");
    let writer = new BodyWriter(tree, order, tokens, method, body);
    writer.write(body.code);
    const size = writer.code.measure();
    const spots = writer.finished();
    const locals = tokens.localTypes(body.locals);
    const regions = rowCount(writer.regions) !== 0;
    if (size < 64 && locals === 0 && !regions && writer.depth.most <= 8) {
        const start = output.count();
        output.byte((size << 2) | 2);
        writer.code.write(output);
        return new PrintedBody(start, size, locals, move(spots));
    }
    output.align(4);
    const start = output.count();
    // Locals are not set to zero: every slot has a value before it is read.
    output.half(regions ? 0x300b : 0x3003);
    output.half(writer.depth.most);
    output.word(size);
    output.word(locals);
    writer.code.write(output);
    if (regions) writeRegions(output, tokens, writer.code, writer.regions);
    return new PrintedBody(start, size, locals, move(spots));
}
