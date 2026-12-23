import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { startHost } from "./support/host.mjs";
import { emit, folder, write } from "./support/compile.mjs";
import { api, build, cases, compareCalls } from "./support/frontend.mjs";

// The cases belong to the shared compiler. Its own tests check what it accepts, and here the calls run.
const pending = (await readFile(new URL("pending.txt", import.meta.url), "utf8")).split("\n").filter(Boolean);
let host, place;

before(async () => {
    host = await startHost();
    place = await folder();
});
after(() => host?.stop());

async function differences(content, number) {
    const { program } = api.checkSource(build(api, cases.projectOf(content)));
    const { project, failed, later } = emit(program, "case" + number);
    if (later !== undefined) return null;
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
    const wrong = [], later = [], seen = new Set();
    let ran = 0, number = 0;
    for (const { name, content } of await cases.readCases()) {
        if (content.calls === undefined) continue;
        if (seen.has(name)) wrong.push(name + ": the case appears more than once");
        seen.add(name);
        number += 1;
        let found;
        try { found = await differences(content, number); } catch (error) { found = [error.message]; }
        if (found === null) later.push(name);
        else if (found.length === 0) ran += 1;
        else wrong.push(name + ": " + found.join("; ").slice(0, 600));
    }
    assert.deepEqual(wrong, []);
    later.sort();
    assert.deepEqual(later, pending);
    assert.ok(ran > 0);
    console.log(ran + " cases ran, " + later.length + " need a part that is not written yet, " + (number - ran - later.length) + " wait for the shared compiler");
});
