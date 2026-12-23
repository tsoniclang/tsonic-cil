// The time of each part of a program against the same work in C#, both native: node test/cost/run.mjs slice1 name …
import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { compile, folder, write } from "../support/compile.mjs";
import { publish, run } from "../support/dotnet.mjs";

const [program, ...names] = process.argv.slice(2);
const project = `<Project Sdk="Microsoft.NET.Sdk"><PropertyGroup><OutputType>Exe</OutputType><TargetFramework>net11.0</TargetFramework><Nullable>enable</Nullable>
<PublishAot>true</PublishAot><InvariantGlobalization>true</InvariantGlobalization></PropertyGroup></Project>`;

async function native() {
    const own = await folder(), other = join(own, "csharp");
    const made = compile({ "main.ts": await readFile(new URL(program + ".ts", import.meta.url), "utf8") });
    if (made.project === undefined) throw new Error(JSON.stringify(made));
    await write(join(own, "tsonic"), "app", made.project);
    await mkdir(other);
    await copyFile(new URL(program + ".cs", import.meta.url), join(other, "app.cs"));
    await writeFile(join(other, "app.csproj"), project);
    return [await publish(join(own, "tsonic"), "app"), await publish(other, "app")];
}

// Results and then times, once for each round. The least time of a part counts.
function split(out) {
    const lines = out.trim().split("\n"), size = names.length;
    const rounds = Array.from({ length: lines.length / (2 * size) }, (_, i) => lines.slice(i * 2 * size, (i + 1) * 2 * size));
    return { results: rounds[0].slice(0, size), times: names.map((_, i) => Math.min(...rounds.map(row => Number(row[size + i])))) };
}

const files = await native();
const found = [[], []];
// In turns, so that both see the same machine.
for (let turn = 0; turn < 3; turn += 1) for (const side of [0, 1]) {
    const { code, out, error } = await run(files[side], []);
    if (code !== 0) throw new Error(error);
    found[side].push(split(out));
}
const best = found.map(rows => names.map((_, i) => Math.min(...rows.map(row => row.times[i]))));
if (found[0][0].results.join() !== found[1][0].results.join()) throw new Error("Different results: " + found.map(rows => rows[0].results.join()).join(" and "));
for (const [i, name] of names.entries()) console.log(name.padEnd(12), (best[0][i] / 1e6).toFixed(1).padStart(8), "ms", (best[1][i] / 1e6).toFixed(1).padStart(8), "ms in C#", (best[0][i] / best[1][i]).toFixed(2).padStart(6));
console.log(files[0]);
