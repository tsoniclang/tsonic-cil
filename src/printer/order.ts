import { Id } from "@base/id";
import { type Uint32Vector, zeros } from "@base/uint32-vector";
import { move, type uint32 } from "@platform/core";
import { type FieldId, FieldKey, type MethodId, MethodKey } from "../tree/member.js";
import type { Tree } from "../tree/tree.js";
import type { DefinitionId } from "../tree/type.js";

// The rows of members. The members of one type stand together, in the order of the types.
class MemberOrder {
    // By type: the row of its first member, counted from 1.
    private readonly firsts: Uint32Vector;
    // By member: its row.
    private readonly rows: Uint32Vector;
    // By row, from 0: the member.
    private readonly members: Uint32Vector;

    // `owners` has the type of each member.
    constructor(owners: Uint32Vector, types: uint32) {
        const count = owners.count();
        let firsts = zeros(types);
        for (let member: uint32 = 0; member < count; member += 1) {
            const owner = owners.at(member);
            const size = firsts.at(owner) + 1;
            firsts.replace(owner, size);
        }
        let next: uint32 = 1;
        for (let type: uint32 = 0; type < types; type += 1) {
            const size = firsts.at(type);
            firsts.replace(type, next);
            next += size;
        }
        let used = zeros(types);
        let rows = zeros(count);
        let members = zeros(count);
        for (let member: uint32 = 0; member < count; member += 1) {
            const owner = owners.at(member);
            const before = used.at(owner);
            const row = firsts.at(owner) + before;
            used.replace(owner, before + 1);
            rows.replace(member, row);
            members.replace(row - 1, member);
        }
        this.firsts = move(firsts);
        this.rows = move(rows);
        this.members = move(members);
    }

    first(type: DefinitionId): uint32 { return this.firsts.at(type.position); }
    row(member: uint32): uint32 { return this.rows.at(member); }
    member(row: uint32): uint32 { return this.members.at(row - 1); }
}

export class Order {
    private readonly fields: MemberOrder;
    private readonly methods: MemberOrder;

    constructor(tree: Tree) {
        const types = tree.definitions.count();
        let fields = zeros(tree.fields.count());
        for (let position: uint32 = 0; position < fields.count(); position += 1) {
            fields.replace(position, tree.fields.at(new Id<FieldKey>(position)).owner.position);
        }
        let methods = zeros(tree.methods.count());
        for (let position: uint32 = 0; position < methods.count(); position += 1) {
            methods.replace(position, tree.methods.at(new Id<MethodKey>(position)).owner.position);
        }
        this.fields = new MemberOrder(fields, types);
        this.methods = new MemberOrder(methods, types);
    }

    field(id: FieldId): uint32 { return this.fields.row(id.position); }
    method(id: MethodId): uint32 { return this.methods.row(id.position); }
    fieldAt(row: uint32): FieldId { return new Id<FieldKey>(this.fields.member(row)); }
    methodAt(row: uint32): MethodId { return new Id<MethodKey>(this.methods.member(row)); }
    firstField(type: DefinitionId): uint32 { return this.fields.first(type); }
    firstMethod(type: DefinitionId): uint32 { return this.methods.first(type); }
}
