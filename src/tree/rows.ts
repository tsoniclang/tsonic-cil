import { Arena } from "@base/arena";
import { Id } from "@base/id";
import type { IdList } from "@base/id-list";
import { Uint32Vector } from "@base/uint32-vector";
import type { ImplicitlyCopyable, mut, origins, uint32 } from "@platform/core";

// Consecutive identities in the pool of one row type.
export class Run<Row> implements ImplicitlyCopyable {
    readonly first: uint32;
    readonly count: uint32;

    constructor(first: uint32, count: uint32) {
        this.first = first;
        this.count = count;
    }
}

// All rows of one type in a tree, and the pool for lists of them. Rows are small values, so reading one copies it.
export class Rows<Row extends ImplicitlyCopyable> {
    private rows: Arena<Row>;
    private pool: Uint32Vector;

    constructor() {
        this.rows = new Arena<Row>();
        this.pool = new Uint32Vector(0xffff_ffff);
    }

    count(): uint32 { return this.rows.count(); }
    add(this: mut<Rows<Row>>, row: Row): Id<Row> { return this.rows.add(row); }
    at(id: Id<Row>): origins<Row, this> { return this.rows.at(id); }

    run(this: mut<Rows<Row>>, ids: IdList<Row>): Run<Row> {
        const first = this.pool.count();
        const count = ids.count();
        for (let position: uint32 = 0; position < count; position += 1) this.pool.append(ids.at(position).position);
        return new Run<Row>(first, count);
    }

    item(run: Run<Row>, position: uint32): Id<Row> { return new Id<Row>(this.pool.at(run.first + position)); }
}
