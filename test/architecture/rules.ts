import type { Rules } from "../../node_modules/@tsonic/host/test/architecture/rules.ts";

const general = ["@base/", "@platform/", "platform/format.ts"];
const program = ["@program/", "@core/", "@types/", "@syntax/operators", "@names/standard", "@source/project"];
const il = ["../metadata/opcode.ts", "../metadata/signature.ts"];

// The rules of docs/design/HLD.md, sections 3 and 4.
export const rules: Rules = {
    folders: ["tree", "runtime", "printer", "layout", "selection", "emit", "project"],
    outside(source, target) {
        if (general.some(start => target.startsWith(start))) return true;
        if (target.startsWith("../metadata/")) {
            return source.startsWith("printer/") || il.includes(target);
        }
        return !["tree/", "runtime/", "printer/"].some(start => source.startsWith(start))
            && program.some(start => target.startsWith(start));
    },
    levels: [],
    choices: new Map([
        ["DefinitionForm", "tree/definition.ts"],
        ["Handling", "tree/instruction.ts"],
        ["Passing", "layout/result.ts"],
        ["TargetCode", "selection/diagnostic.ts"],
    ]),
};

export const metadataRules: Rules = {
    folders: [],
    outside(_source, target) {
        return target.startsWith("@base/") || target.startsWith("@platform/");
    },
    levels: [],
    choices: new Map([
        ["OpCode", "opcode.ts"],
    ]),
};
