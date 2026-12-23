import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { startHost } from "./support/host.mjs";
import { emit, folder, write } from "./support/compile.mjs";
import { api, build, cases, compareCalls } from "./support/frontend.mjs";

// The cases belong to the shared compiler. Its own tests check what it accepts, and here the calls run.
const pending = new Set((await readFile(new URL("pending.txt", import.meta.url), "utf8")).split("\n").filter(Boolean));
// Gaps of the shared compiler that its owner knows, with the message.
const reported = new Map([["generics/kinds:type-and-width-of-an-instance", "Open type in a program"]]);
let host, place;

before(async () => {
    host = await startHost();
    place = await folder();
});
after(() => host?.stop());

async function differences(name, content, number) {
    const { program } = api.checkSource(build(api, cases.projectOf(content)));
    const { project, failed, later } = emit(program, "case" + number);
    if (later !== undefined) return ["not written yet: " + later];
    if (failed !== undefined) return ["not emitted: " + failed];
    const target = join(place, "case" + number);
    await write(target, "case" + number, project);
    const rows = content.calls.map(row => {
        const { type, method } = project.exports.find(({ name: known }) => known === row.call);
        return { type, method, with: row.with ?? [] };
    });
    return compareCalls(content.calls, await host.call(join(target, "case" + number + ".dll"), rows));
}

test("the calls of the shared cases give their results", async () => {
    const wrong = [], later = [];
    let ran = 0, number = 0;
    for (const { name, content } of await cases.readCases()) {
        if (content.calls === undefined) continue;
        number += 1;
        let found;
        try { found = await differences(name, content, number); } catch (error) { found = [error.message]; }
        if (found.length === 0) ran += 1;
        if (found[0]?.startsWith("not written yet")) later.push(name);
        else if (found.length !== 0 && found[0] !== reported.get(name)) wrong.push(name + ": " + found.join("; ").slice(0, 600));
        if (process.env.TSONIC_PENDING && found.length !== 0) console.log("pending " + name);
        else if (found.length === 0 && (pending.has(name) || reported.has(name))) wrong.push(name + " runs, and is still listed as one that cannot");
    }
    assert.deepEqual(wrong, []);
    // The list only gets shorter.
    assert.deepEqual(later.filter(name => !pending.has(name)), []);
    assert.ok(ran > 0);
    console.log(ran + " cases ran, " + later.length + " need a part that is not written yet, " + (number - ran - later.length) + " wait for the shared compiler");
});
