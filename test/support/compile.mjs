import { copyFile, mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { api, build, cases, outcomeOf } from "./frontend.mjs";

const runtime = fileURLToPath(new URL("../../dist/runtime/Tsonic.Runtime.dll", import.meta.url));

// Functions of .NET that the programs of the tests print with.
export const output = {
    text: ["print", "text: string"], integer: ["printInteger", "value: int64"], float: ["printFloat", "value: float64"], truth: ["printTruth", "value: boolean"],
};
const declared = Object.values(output).map(([name, input]) => `export declare function ${name}(${input}): void;\n`).join("");
const facts = { fails: "yes", ends: "yes", reenters: "no", thread: "any", requires: "nothing", inputs: [{ escapes: "no" }] };
const named = Object.values(output).map(([name]) => ({ id: "test:" + name, name, facts }));
const console = { instance: "test", module: "console", logical: "console.ts", path: "console.ts", text: declared, bytes: Buffer.from(declared), named };

function linked(name) {
    const options = api.createOptions(name);
    api.referAssembly(options, "System.Console", 11, 0xb03f5f7f, 0x11d50a3a);
    for (const { id } of named) api.linkFunction(options, id, "System.Console", "System", "Console", "WriteLine");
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

export async function write(target, name, project) {
    await mkdir(target, { recursive: true });
    await writeFile(join(target, name + ".dll"), Uint8Array.from(project.assembly.rows));
    if (project.project !== null) await writeFile(join(target, name + ".csproj"), project.project);
    await copyFile(runtime, join(target, "Tsonic.Runtime.dll"));
}
