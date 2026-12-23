import assert from "node:assert/strict";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { compileClient } from "@tsonic/host/build";
import { target } from "../scripts/target.mjs";
import { startHost } from "./support/host.mjs";
import { folder, save } from "./support/compile.mjs";

// Trees that are made by hand, printed, read with the metadata library of .NET and run with the JIT.
let sketches, host, place, number = 0;

before(async () => {
    sketches = await compileClient("test/printer/client.ts", { contracts: target.contracts, extend: target.extend });
    host = await startHost();
    place = await folder();
});
after(() => host?.stop());

async function file(printed) {
    const own = join(place, String(number += 1));
    await save(own, "sketch", printed);
    return join(own, "sketch.dll");
}

async function results(path, method, ...inputs) {
    return (await host.call(path, inputs.map(input => ({ type: "main", method, with: [input] })))).map(row => row.gives);
}

test("a jump has its short form exactly where it reaches", async () => {
    for (const count of [0, 100, 116, 117, 118, 119, 124, 125, 126, 127, 128, 40_000]) {
        const path = await file(sketches.jumps(count));
        const text = await host.list(path);
        // Two more bytes stand between the first jump and its target, and twelve between the end of the last one and its own.
        assert.equal(/0001 brfalse\.s/.test(text), count + 2 <= 127, String(count));
        assert.equal(/ br\.s /.test(text), count + 12 <= 128, String(count));
        assert.deepEqual(await results(path, "forward", 0, 5), [1, 2]);
        assert.deepEqual(await results(path, "backward", 0, 1, 100), [0, 1, 5050]);
    }
});

test("regions stand from the inner one to the outer one, and run in this order", async () => {
    const path = await file(sketches.regions());
    assert.deepEqual((await host.list(path)).match(/(?:fault|finally|catch \S+) [0-9a-f]{4}-/g).map(row => row.slice(0, -6)), ["fault", "finally", "catch System.Exception"]);
    assert.deepEqual(await results(path, "run", 0, 1), [13, 1234]);
});

test("a method has the large header when the short one has no room", async () => {
    for (const count of [1, 8, 9, 61, 62, 300]) {
        const path = await file(sketches.sizes(count));
        assert.deepEqual(await results(path, "sum", 0), [count]);
        assert.deepEqual(await results(path, "bytes", 0), [1]);
        const stacks = [...(await host.list(path)).matchAll(/stack (\d+)/g)].map(row => Number(row[1]));
        // The short header always says 8.
        assert.deepEqual(stacks, [Math.max(count, 8), count + 2 < 64 ? 8 : 1]);
    }
});

test("the debug file has the places of the source and the names of locals", async () => {
    const text = await host.list(await file(sketches.spots()));
    assert.equal(text.slice(text.indexOf("    source")), [
        "    source part/größe.ts",
        "    0000 3:5-3:6",
        "    0002 70000:300-70000:9000",
        "    0003 1:20000-200:2",
        "    0004 64:64-66:1",
        "    local 1 total",
        "  method without(int32): int32",
        "    stack 8",
        "    0000 ldc.i4.7",
        "    0001 ret",
        "",
    ].join("\n"));
});

test("two ways to one place with different stacks are refused", () => {
    assert.throws(() => sketches.uneven(), /different stacks/);
});

test("the same tree gives the same bytes, and another one others", () => {
    const [first, second, other] = [sketches.sizes(9), sketches.sizes(9), sketches.sizes(10)].map(row => [row.assembly.rows, row.lines.bytes.rows]);
    assert.deepEqual(first, second);
    assert.notDeepEqual(first[0], other[0]);
});

test("indexes grow with the number of rows", async () => {
    for (const count of [65_534, 65_537]) {
        const path = await file(sketches.many(count));
        const text = await host.list(path);
        assert.equal(text.match(/ {2}method /g).length, count);
        assert.equal(text.match(/source many\.ts/g)?.length ?? 0, 0);
        const calls = [
            { type: "main", method: "f", with: [11] },
            { type: "main", method: "f_32767", with: [22] },
            { type: "other", method: "f", with: [33] },
            { type: "other", method: "f_" + (count - 32_769), with: [44] },
        ];
        assert.deepEqual((await host.call(path, calls)).map(row => row.gives), [11, 22, 33, 44]);
    }
});

test("requests with the same name get the next free name within one type", async () => {
    const path = await file(sketches.collisions());
    const methods = ["f", "f_1", "f_2", "f_3", "f_2_1"];
    const calls = methods.map((method, index) => ({ type: "main", method, with: [index + 1] }));
    assert.deepEqual((await host.call(path, calls)).map(row => row.gives), [1, 2, 3, 4, 5]);
});
