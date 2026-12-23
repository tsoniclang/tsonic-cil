import type { List } from "@platform/list";
import { is, move, type owned } from "@platform/core";
import type { Program } from "@program/program";
import { Link } from "../emit/link.js";
import type { Bytes } from "../../metadata/bytes.js";
import { emitTree } from "../emit/module.js";
import { Layout } from "../layout/layout.js";
import { concat } from "../platform/format.js";
import { printAssembly } from "../printer/image.js";
import { Names } from "../printer/names.js";
import { CilDiagnostic } from "../selection/diagnostic.js";
import { selectLinks } from "../selection/links.js";
import type { CilOptions } from "../selection/options.js";
import { Tree } from "../tree/tree.js";
import { type CilExport, exportRows } from "./manifest.js";
import { projectFile } from "./project-file.js";
import { addStart } from "./start.js";

export class CilProject {
    // The file with the program.
    readonly assembly: Bytes;
    // The project file, or null for a library.
    readonly project: string | null;
    readonly exports: List<CilExport>;

    constructor(assembly: owned<Bytes>, project: string | null, exports: owned<List<CilExport>>) {
        this.assembly = move(assembly);
        this.project = project;
        this.exports = move(exports);
    }
}

// One of the two is null.
export class CilEmission {
    readonly project: CilProject | null;
    readonly diagnostic: CilDiagnostic | null;

    constructor(project: owned<CilProject | null>, diagnostic: CilDiagnostic | null) {
        this.project = move(project);
        this.diagnostic = diagnostic;
    }
}

export function emitProject(program: Program, options: CilOptions): CilEmission {
    const links = selectLinks(program, options);
    if (is<CilDiagnostic>(links)) return new CilEmission(null, links);
    let link = new Link(program, options, links, new Layout(program), new Tree(options.name));
    emitTree(link, program);
    const main = program.main;
    if (main !== null) addStart(link, main);
    const names = new Names(link.tree);
    let assembly = printAssembly(link.tree, names);
    const exports = exportRows(program, link, names);
    const project = main === null ? null : projectFile(concat(options.name, ".dll"));
    return new CilEmission(new CilProject(move(assembly), project, move(exports)), null);
}
