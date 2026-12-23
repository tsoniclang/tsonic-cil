import type { mut, uint32 } from "@platform/core";
import type { Program } from "@program/program";
import { type CilEmission, emitProject } from "./project/emission.js";
import { AssemblyRow, CilOptions, LinkRow, OwnerName } from "./selection/options.js";

// For a caller in JavaScript: numbers and texts, and objects that another function of this file returned.

// `name` is the name of the assembly.
export function createOptions(name: string): CilOptions { return new CilOptions(name); }

// An assembly that links refer to: its version, and the two halves of its public key token, or zeros without one.
export function referAssembly(options: mut<CilOptions>, name: string, major: uint32, high: uint32, low: uint32): void {
    options.refer(new AssemblyRow(name, major, high, low));
}

// The static method of .NET behind the function with this id.
export function linkFunction(options: mut<CilOptions>, id: string, assembly: string, space: string, type: string, method: string): void {
    options.link(new LinkRow(id, assembly, new OwnerName(space, type), method));
}

export function emitCil(program: Program, options: CilOptions): CilEmission { return emitProject(program, options); }
