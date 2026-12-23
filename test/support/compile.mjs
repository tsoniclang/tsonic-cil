import { copyFile, mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { api, build, cases, outcomeOf } from "./frontend.mjs";

const runtime = fileURLToPath(new URL("../../dist/runtime/Tsonic.Runtime.dll", import.meta.url));

const facts = { fails: "yes", ends: "yes", reenters: "no", thread: "any", requires: "nothing" };

// Functions of .NET for the programs of the tests: the declaration, and the static method behind it.
const natives = [
    ["print", "text: string", "void", "System.Console", "Console", "WriteLine"],
    ["printInteger", "value: int64", "void", "System.Console", "Console", "WriteLine"],
    ["printFloat", "value: float64", "void", "System.Console", "Console", "WriteLine"],
    ["printTruth", "value: boolean", "void", "System.Console", "Console", "WriteLine"],
    // Nanoseconds, on Linux.
    ["now", "", "int64", "System.Runtime", "Diagnostics.Stopwatch", "GetTimestamp"],
];
const declared = natives.map(([name, input, result]) => `export declare function ${name}(${input}): ${result};\n`).join("");
const named = natives.map(([name, input]) => ({ id: "test:" + name, name, facts: { ...facts, inputs: input === "" ? [] : [{ escapes: "no" }] } }));
const console = { instance: "test", module: "console", logical: "console.ts", path: "console.ts", text: declared, bytes: Buffer.from(declared), named };

function linked(name) {
    const options = api.createOptions(name);
    for (const assembly of new Set(natives.map(row => row[3]))) api.referAssembly(options, assembly, 11, 0xb03f5f7f, 0x11d50a3a);
    for (const [own, , , assembly, type, method] of natives) {
        const parts = ["System", ...type.split(".")], last = parts.pop();
        api.linkFunction(options, "test:" + own, assembly, parts.join("."), last, method);
    }
    return options;
}

// The assembly of a checked program: { project, failed }. A part that is not written yet gives its message as `later`.
export function emit(program, name) {
    try {
        const { project, diagnostic } = api.emitCil(program, linked(name));
        return diagnostic === null ? { project } : { failed: diagnostic.code + " " + diagnostic.message };
    } catch (error) {
        if (error.message.startsWith("Not written yet: ")) return { later: error.message.slice(17) };
        throw error;
    }
}

// Files with a `main`, or a library with the functions that `main.ts` exports. `console` has the functions that print.
export function compile(files, { name = "app", library = false } = {}) {
    const modules = Object.entries(files).map(([path, text]) =>
        ({ instance: "app", module: path, logical: path, path, text, bytes: Buffer.from(text) }));
    const project = build(api, {
        modules: [...modules, console], roots: [["app", "main.ts"]], library, limits: cases.limits,
        maps: modules.map(row => ["app", "console", ["test", "console"]]).slice(0, 1),
    });
    const check = api.checkSource(project);
    if (check.program === null) throw new Error(JSON.stringify(outcomeOf(api, check)));
    return emit(check.program, name);
}

// A new folder below .temp.
export async function folder() {
    await mkdir(".temp", { recursive: true });
    return await mkdtemp(resolve(".temp/case-"));
}

// The assembly and its debug file.
export async function save(target, name, { assembly, lines }) {
    await mkdir(target, { recursive: true });
    await writeFile(join(target, name + ".dll"), Uint8Array.from(assembly.rows));
    await writeFile(join(target, name + ".pdb"), Uint8Array.from(lines.bytes.rows));
}

export async function write(target, name, project) {
    await save(target, name, project.printed);
    if (project.project !== null) await writeFile(join(target, name + ".csproj"), project.project);
    await copyFile(runtime, join(target, "Tsonic.Runtime.dll"));
}
