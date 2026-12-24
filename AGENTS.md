# Rules for this repository

Read and follow `../tsonic/docs/architecture/workspace-agent-policy.md` first. This file has only what is special here.

- The design is in `docs/design`. A decision, a file or a folder is changed there first, and in the code after that. `test/structure.test.mjs` compares the list of files in `docs/design/lld/01-output.md` with the disk.
- Native first: the types, the memory, the scheduling, the threads, the errors and the calls are those of .NET. Nothing imitates JavaScript, Node or another target. Section 1 of the HLD has the rule.
- The specification of the language is only in `tsonic/spec/current`. It is not repeated here.
- This repository owns the way from a checked `Program` to a native .NET program, and the reader of .NET libraries. It never decides whether a program is right, when something is released, or whether something is moved, copied or lent.
- What is missing in the shared compiler is a row of `docs/work.md`, section 3. It is never worked around here.
- The sources in `metadata`, `src`, `libraries` and `command` are written in Tsonic. The runtime is C# and knows no library.
- No reflection, no `dynamic`, no code that is made at run time, in the output and in the runtime.
- Only .NET 11 and later, and only NativeAOT as the result. The JIT is for tests and debugging.
