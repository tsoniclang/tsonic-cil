// What the tests use from the repository of the shared compiler. The installed `@tsonic/host` is a link to its checkout.
import * as api from "../../dist/index.js";

const load = path => import(new URL("../test/" + path, import.meta.resolve("@tsonic/host/build")));

export const cases = await load("cases/read.mjs");
export const { build, outcomeOf } = await load("cases/current.mjs");
export const { compareCalls } = await load("cases/compare.mjs");
export const { checkStructure, inspect } = await load("architecture/rules.ts");
export const { unused } = await load("architecture/unused.ts");
export { api };
