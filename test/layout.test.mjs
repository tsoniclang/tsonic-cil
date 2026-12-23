import assert from "node:assert/strict";
import { test } from "node:test";
import { api, build, cases } from "./support/frontend.mjs";

const path = "main.ts";

function classText(name, types) {
    const fields = types.map((type, index) => `    readonly f${index}: ${type};\n`).join("");
    const inputs = types.map((type, index) => `v${index}: owned<${type}>`).join(", ");
    const moves = types.map((_, index) => `        this.f${index} = move(v${index});\n`).join("");
    return `class ${name} {\n${fields}\n    constructor(${inputs}) {\n${moves}    }\n}\n\n`;
}

function levels(max) {
    let text = "";
    for (let level = 0; level <= max; level += 1) {
        const type = level === 0 ? "uint8" : `N${level - 1}`;
        text += classText(`N${level}`, level === 0 ? [type] : [type, type]);
    }
    return text;
}

function accepted(text) {
    const project = build(api, {
        modules: [{ instance: "app", module: path, logical: path, path, text, bytes: Buffer.from(text) }],
        roots: [["app", path]],
        maps: [],
        limits: cases.limits,
        library: true,
    });
    const check = api.checkSource(project);
    assert.notEqual(check.program, null);
    return check.program;
}

function emit(text) {
    return api.emitCil(accepted(text), api.createOptions("test"));
}

function fits(text) {
    const result = emit(text);
    assert.equal(result.diagnostic, null);
    assert.notEqual(result.project, null);
}

function fails(text, marker) {
    const result = emit(text);
    assert.equal(result.project, null);
    assert.notEqual(result.diagnostic, null);
    assert.equal(result.diagnostic.code, "CIL01");
    assert.notEqual(result.diagnostic.site, null);
    assert.equal(result.diagnostic.site.path, path);
    assert.equal(result.diagnostic.site.start, text.indexOf(marker));
}

function sumTypes() {
    const types = [];
    for (let level = 0; level <= 15; level += 1) types.push(`N${level}`);
    return types;
}

function alignedTypes() {
    const types = [];
    for (let level = 15; level >= 2; level -= 1) types.push(`N${level}`);
    types.push("uint8", "uint16");
    return types;
}

test("every level from N0 to N15 fits exactly", () => {
    const text = levels(15) + classText("Sum", sumTypes()) + "export function go(x: Sum): void {}\n";
    fits(text);
});

test("level N16 as an input is too large", () => {
    const text = levels(16) + "export function go(x: N16): void {}\n";
    fails(text, "export function go");
});

test("level N33 as an input does not wrap around", () => {
    const text = levels(33) + "export function go(x: N33): void {}\n";
    fails(text, "export function go");
});

test("an unused level above the limit is accepted", () => {
    const text = levels(16) + "export function go(): void {}\n";
    fits(text);
});

test("a local slot of level N16 is too large", () => {
    const text = levels(16) + "export function go():void {let z:N16;}";
    fails(text, "z:N16");
});

test("a result of level N16 is too large", () => {
    const text = levels(16) + 'export function go(): N16 { throw new Error("bad"); }';
    fails(text, "export function go");
});

test("alignment padding pushes a field past the limit", () => {
    const text = levels(15) + classText("Aligned", alignedTypes()) + "export function go(x: Aligned): void {}\n";
    fails(text, "export function go");
});
