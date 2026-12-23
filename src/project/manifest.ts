import { Id } from "@base/id";
import { type ImplicitlyCopyable, move, type uint32 } from "@platform/core";
import { appendRow, createList, type List } from "@platform/list";
import type { Entry } from "@program/boundary";
import type { Program } from "@program/program";
import type { Link } from "../emit/link.js";
import type { Names } from "../printer/names.js";

// Where a function that a root module exports is in the assembly.
export class CilExport implements ImplicitlyCopyable {
    readonly module: string;
    readonly name: string;
    readonly type: string;
    readonly method: string;

    constructor(module: string, name: string, type: string, method: string) {
        this.module = module;
        this.name = name;
        this.type = type;
        this.method = method;
    }
}

export function exportRows(program: Program, link: Link, names: Names): List<CilExport> {
    let rows = createList<CilExport>();
    for (let position: uint32 = 0; position < program.rows.entries.count(); position += 1) {
        const entry = program.rows.entries.at(new Id<Entry>(position));
        const id = link.method(entry.instance);
        const owner = names.type(link.tree.methods.at(id).owner);
        appendRow(rows, new CilExport(program.rows.modules.at(entry.root).name, entry.name, owner.text(), names.method(id)));
    }
    return move(rows);
}
