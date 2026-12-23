import { Id } from "@base/id";
import { type Uint32Vector, zeros } from "@base/uint32-vector";
import { findUnits, lastUnits, sliceUnits, unitLength } from "@platform/strings";
import { Error, type mut, type uint32 } from "@platform/core";
import type { Module } from "@program/boundary";
import type { Program } from "@program/program";
import type { ModuleId, ModuleKey } from "@source/project";
import { concat } from "../platform/format.js";
import { Definition, formModule } from "../tree/definition.js";
import type { Tree } from "../tree/tree.js";
import { type DefinitionId, DefinitionKey } from "../tree/type.js";

function part(text: string, start: uint32, end: uint32): string {
    const found = sliceUnits(text, start, end);
    if (found === null) throw new Error("A path that ends inside a character");
    return found;
}

// `text/render.ts` is `text.render`. A module of a library has the name of the library in front.
function moduleName(program: Program, module: Module): string {
    const dot = lastUnits(module.name, ".");
    let rest = dot === null ? module.name : part(module.name, 0, dot);
    let name = "";
    let slash = findUnits(rest, "/", 0);
    while (slash !== null) {
        name = concat(name, concat(part(rest, 0, slash), "."));
        rest = part(rest, slash + 1, unitLength(rest));
        slash = findUnits(rest, "/", 0);
    }
    name = concat(name, rest);
    const main = program.main;
    const own = main === null ? null : program.rows.modules.at(program.rows.instances.at(main).module).packageInstance;
    return own === null || own === module.packageInstance ? name : concat(concat(module.packageInstance, "."), name);
}

// The class with the functions and constants of each module, made when it is needed for the first time.
export class OutputModules {
    // By module: its definition plus one.
    private definitions: Uint32Vector;

    constructor(program: Program) { this.definitions = zeros(program.rows.modules.count()); }

    of(this: mut<OutputModules>, tree: mut<Tree>, program: Program, module: ModuleId): DefinitionId {
        const known = this.definitions.at(module.position);
        if (known !== 0) return new Id<DefinitionKey>(known - 1);
        const name = moduleName(program, program.rows.modules.at(new Id<ModuleKey>(module.position)));
        const definition = tree.define(new Definition(name, formModule));
        this.definitions.replace(module.position, definition.position + 1);
        return definition;
    }
}
