import { build } from "@tsonic/host/build";
import { buildRuntime } from "./runtime.mjs";
import { target } from "./target.mjs";

// The compiler as a package for Node in `dist`, with the runtime for .NET beside it.
await build({
    ...target,
    types: new URL("../compiler/target.d.ts", import.meta.url),
    assemble: buildRuntime,
});
