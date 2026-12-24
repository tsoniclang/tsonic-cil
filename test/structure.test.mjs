import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import test from "node:test";
import { metadataRules, rules } from "./architecture/rules.ts";

const shared = name => import(new URL("../test/architecture/" + name, import.meta.resolve("@tsonic/host/build")));
const [{ checkStructure, inspect }, { unused }] = await Promise.all(["rules.ts", "unused.ts"].map(shared));

async function filesOf(folder) {
    if (!existsSync(folder)) return [];
    const rows = await readdir(folder, { recursive: true, withFileTypes: true });
    return rows.filter(row => row.isFile()).map(row => (row.parentPath + "/" + row.name).replaceAll("\\", "/"));
}

async function sourceFiles(folder, prefix) {
    const files = new Map();
    for (const path of await filesOf(folder)) {
        if (path.endsWith(".ts")) files.set(path.slice(prefix.length), await readFile(path, "utf8"));
    }
    return files;
}

function lines(text) {
    if (text.length === 0) return 0;
    const rows = text.split("\n");
    if (text.endsWith("\n")) rows.pop();
    return rows.length;
}

const rootFiles = ["package.json", "package-lock.json", "global.json"];
const code = /\.(?:ts|mjs|js|cs|csproj)$/;

function listing(design) {
    const start = design.indexOf("## 1. Directory structure");
    assert.ok(start >= 0, "Part 1 has no list of files");
    const written = [], planned = [], folders = [], path = [];
    let inside = false;
    for (const line of design.slice(start).split("\n")) {
        if (!line.trim()) continue;
        if (!/^ {4}/.test(line)) {
            if (inside) break;
            continue;
        }
        inside = true;
        const [, space = "", name = ""] = line.match(/^( +)(\S+)/) ?? [];
        if (!name) continue;
        path.length = (space.length - 4) / 2;
        const full = [...path, name].join("");
        if (name.endsWith("/")) {
            path.push(name);
            folders.push(full);
        } else if (line.trimEnd().endsWith("(not written yet)")) {
            planned.push(full);
        } else {
            written.push(full);
        }
    }
    const roots = folders.filter(folder => !folder.slice(0, -1).includes("/"));
    return { written, planned, roots };
}

test("a folder imports only from earlier ones, and nothing is declared without a use", async () => {
    const files = await sourceFiles("src", "src/");
    checkStructure(rules, files);
    assert.deepEqual(unused(files), []);

    const metadata = await sourceFiles("metadata", "metadata/");
    checkStructure(metadataRules, metadata);
    assert.deepEqual(unused(metadata), []);
});

test("the rules refuse a later folder, a frontend typing import, the table writer from emit and src from metadata", () => {
    const from = path => `import type { A } from "${path}";`;
    inspect(rules, "emit/a.ts", from("../selection/links.js") + from("../../metadata/opcode.js") + from("../platform/format.js") + from("@core/body"));
    inspect(rules, "printer/a.ts", from("../../metadata/tables.js"));
    for (const [file, path] of [
        ["selection/a.ts", "../emit/body.js"],
        ["printer/a.ts", "../layout/layout.js"],
        ["tree/a.ts", "@core/body"],
        ["emit/a.ts", "@typing/check"],
        ["emit/a.ts", "../../metadata/tables.js"],
        ["printer/a.ts", "../metadata/tables.js"],
    ]) {
        assert.throws(() => inspect(rules, file, from(path)), /imports/);
    }
    assert.throws(() => inspect(metadataRules, "opcode.ts", from("../src/tree/tree.js")), /imports/);
});

test("the files are the ones in the design, and no file is too long", async () => {
    const { written, planned, roots } = listing(await readFile("docs/design/lld/01-output.md", "utf8"));
    assert.equal(new Set([...written, ...planned]).size, written.length + planned.length);
    const actual = new Set();
    for (const file of rootFiles) if (existsSync(file)) actual.add(file);
    for (const root of roots) for (const file of await filesOf(root.replace(/\/$/, ""))) actual.add(file);
    const listed = new Set(written);
    const reserved = new Set(planned);
    assert.deepEqual([...actual].filter(file => !listed.has(file) && !reserved.has(file)).sort(), [], "not in the design");
    assert.deepEqual([...actual].filter(file => reserved.has(file)).sort(), [], "a reserved file exists");
    assert.deepEqual(written.filter(file => !actual.has(file)).sort(), [], "in the design, but there is no such file");
    const long = [];
    for (const file of written) {
        if (!code.test(file) || !actual.has(file)) continue;
        const count = lines(await readFile(file, "utf8"));
        if (count > 600) long.push(file + ": " + count + " lines");
    }
    assert.deepEqual(long, [], "a file is over 600 lines");
});
