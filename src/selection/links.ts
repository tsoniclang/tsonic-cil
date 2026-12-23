import { Id } from "@base/id";
import { type Uint32Vector, zeros } from "@base/uint32-vector";
import type { ExternalId, ExternalKey } from "@core/key";
import { rowAt, rowCount } from "@platform/list";
import { is, move, type mut, type uint32 } from "@platform/core";
import type { External } from "@program/boundary";
import type { Program } from "@program/program";
import { concat } from "../platform/format.js";
import { CilDiagnostic, codeLink, siteOf } from "./diagnostic.js";
import type { AssemblyRow, CilOptions, LinkRow } from "./options.js";

// The link of each function without a body, and the assembly of each link. Every one exists.
export class Links {
    private links: Uint32Vector;
    private assemblies: Uint32Vector;

    constructor(count: uint32) {
        this.links = zeros(count);
        this.assemblies = zeros(count);
    }

    set(this: mut<Links>, external: uint32, link: uint32, assembly: uint32): void {
        this.links.replace(external, link);
        this.assemblies.replace(external, assembly);
    }

    row(options: CilOptions, external: ExternalId): LinkRow { return rowAt(options.links, this.links.at(external.position)); }
    assembly(options: CilOptions, external: ExternalId): AssemblyRow { return rowAt(options.assemblies, this.assemblies.at(external.position)); }
}

function findLink(program: Program, options: CilOptions, external: External): uint32 | CilDiagnostic {
    let found: uint32 | null = null;
    for (let position: uint32 = 0; position < rowCount(options.links); position += 1) {
        if (rowAt(options.links, position).id !== external.rules.id) continue;
        if (found !== null) return new CilDiagnostic(codeLink, concat("Several links for ", external.name), siteOf(program, external.origin));
        found = position;
    }
    if (found !== null) return found;
    return new CilDiagnostic(codeLink, concat("No link for ", external.name), siteOf(program, external.origin));
}

function findAssembly(program: Program, options: CilOptions, external: External, name: string): uint32 | CilDiagnostic {
    for (let position: uint32 = 0; position < rowCount(options.assemblies); position += 1) {
        if (rowAt(options.assemblies, position).name === name) return position;
    }
    return new CilDiagnostic(codeLink, concat("Unknown assembly ", name), siteOf(program, external.origin));
}

export function selectLinks(program: Program, options: CilOptions): Links | CilDiagnostic {
    const count = program.rows.externals.count();
    let result = new Links(count);
    for (let position: uint32 = 0; position < count; position += 1) {
        const external = program.rows.externals.at(new Id<ExternalKey>(position));
        const link = findLink(program, options, external);
        if (is<CilDiagnostic>(link)) return link;
        const assembly = findAssembly(program, options, external, rowAt(options.links, link).assembly);
        if (is<CilDiagnostic>(assembly)) return assembly;
        result.set(position, link, assembly);
    }
    return move(result);
}
