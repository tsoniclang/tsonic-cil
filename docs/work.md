# Work

The order in which the backend is built, and what has to be corrected or answered before. The design does not depend on this page, which goes away when the work ends.

## 1. Slices

A slice ends with a commit that builds, passes its tests and removes `(not written yet)` from the files that it adds. The tests run after a slice, not during it.

| | Contents | Done when | Needs |
| --- | --- | --- | --- |
| 1 | `metadata` for writing, tree, printer, project file. Numbers with their checks, truth values, texts as values, functions, branches, loops, classes, fields, loans as references, constants of modules, results at an address, failures of the language, external functions with links written by hand. **Done**, with the corrections of [section 2](#2-corrections-of-the-code). | | |
| 2 | The present shared compiler. Refusals with code and place, comparison of links with the signature, `mut` inputs and lent results of external functions. | every shared case is emitted or refused with `CIL_UNSUPPORTED` at a place; the cases that run today still run | |
| 3 | Native programs in the suite, the catalog against the runtime | the cases that run and `test/programs` pass with NativeAOT | |
| 4 | Releases, hooks, flags, regions, `throw`, `try`, `catch`, `finally`, errors with their text, the loop for types that contain themselves | the order of releases is that of the interpreter, natively and with the JIT | |
| 5 | Absence, unions, fixed arrays, records, destructuring, copies by arm, constants with parts, numbers as text | the shared cases about them | |
| 6 | Function values, interface values. What needs a stored loan is refused. | the shared cases about them | |
| 7 | Lists, slices, `split`, `exchange`, text with positions, maps, sets, `for…of` over all of these and `Indexed`; stored loans | the shared cases about them, the cost against C#, and the programs of [part 3](design/lld/03-loans-and-releases.md#11-tests) for loans, with collections. Those with a `Shared` or a `Mutex` follow in slice 8, those with tasks in slice 9. | |
| 8 | `Shared`, `Weak`, `Atomic`, `Mutex` | the races of `programs/threads` that need no task | |
| 9 | The loop, tasks, sequences, async sequences, the entry that waits | the proofs of [part 5](design/lld/05-tasks-and-threads.md#12-tests), and the cost of an async generator | W1 |
| 10 | The engine for patterns | the proofs of [part 4](design/lld/04-functions.md#14-tests) for patterns | slices 7 and 9 |
| 11 | Reader of assemblies, C# files, `Unknown`, delegates, bridges, manifest, command, exports | `tsonic-cil build` builds a program that uses `"System.IO"` and a small package | the name of a library for C# ([part 1](design/lld/01-output.md#9-files-of-a-build)) |
| 12 | The compiler compiles itself with this backend; the native command as a `dotnet tool` | the last two proofs of [part 7](design/lld/07-command.md#7-tests) | |

Slices 8 and 9 can change places. The reader in slice 11 needs only `metadata` and can be written beside the others.

**Size.** The backend for JavaScript has about 11,600 lines in `src`. This one is expected to have 13,000 to 15,000 with `metadata`, the runtime about 3,000 lines of C# without the engine for patterns, and the reader about 2,000. These are estimates.

**Slice 2 in detail.** Check these forms against [part 4](design/lld/04-functions.md): `do`, labels, `**`, `>>>`, `switch` over values, records and lists with `...`, `insert`, `replaceAll` with a text, several constructors and methods of one name, constants of a class, loops that wait:

| Change | Where |
| --- | --- |
| `OpenCompute` and `Quoted` are internal errors | `emit/compute`, `emit/body` |
| a slot can be without a name, and a field without an origin | `emit/source`, `selection/diagnostic` |
| the roles `constantSlot` and `loopSlot`, a return without a value | `emit/source`, `emit/control` |
| a file for a target as the third part of a module key | `selection/modules` |
| `spares`: operations without an output | `emit/source` |
| `Find.misses`, `Advance.waits`, `SharedStep`, `Unpack`, `UnpackList`, `Split`, records and patterns are refused with their place | the file that will write them |

## 2. Corrections of the code

| File | Today | Design |
| --- | --- | --- |
| `emit/call` (`hand`), `emit/link` (`external`) | A `mut` input of an external function is passed as a value, so a change by the function is lost. A lent result has the plain type and not a reference. | the address of the place, and a reference as the result ([part 6](design/lld/06-libraries.md#7-links-and-calls)). Until this is written both are refused. This comes first. |
| `selection/links` | does not compare the signature; `findLink` goes through all links for each operation | one index, and the comparison of [part 6](design/lld/06-libraries.md#7-links-and-calls) |
| `emit/call`, `control`, `build`, `place`, `compute`, `transfer`, `constant`, `body`, `layout/size`, `layout/shape` | `throw new Error("Not written yet: …")` without code and place | `CIL_UNSUPPORTED` with the place and the name of what is missing |
| `layout/shape`, for records | an internal error `Expected a class` | the same refusal, until slice 5 |
| `emit/compute` | the last `else` names a wrong reason for an operation that it does not know | the name of the operation |
| `selection/diagnostic` | `CIL01`, `CIL02` | the five codes of [HLD, section 5](design/HLD.md#5-limits-and-refusals). `Refusal`, `siteOf` and `unsupported("CIL", …)` come from `@program/refusal`, and only the other four codes and their texts stay here. |
| `src/index`, `compiler/target.d.ts` | the caller sets the name and supplies manual references. The declaration lists only `CIL02`, although `CIL01` also occurs | Match the [package interface](design/HLD.md#6-state) to the checked assembly identity, links, site and refusal codes. Test the declarations against emitted results, including a missing link and an oversized value. |
| `emit/source` | uses `nesting(code)` | use `lateNesting(contents, code)` and `spares`, preserving an empty evaluation stack at each protected region |
| `test/cases.test.mjs`, `test/support/compile.mjs` | a local loop takes certain thrown messages as pending | use `calledCases` and `runCalls` of the shared runner with a CIL adapter. Only a matching `CIL_UNSUPPORTED` may wait. Exceptions fail the test. |
| `scripts/runtime.mjs`, `test/support/dotnet.mjs`, `test/support/host.mjs` | the host and builds have no enforced common resource limits | bound the lifetime, memory, swap, processes and CPUs of each build and run, including the persistent host, as [part 8](design/lld/08-tests.md#7-limits-of-a-run) requires |
| `emit/source` (`last`) | takes the last result slot for the address of the result | `directResult` ([part 4](design/lld/04-functions.md#5-calls-and-results)) |
| `src/runtime/catalog` | `Bounds` of `Fault.cs` is missing, and no test compares the two | a test in the group `runtime` |
| `src/index` | an entry that returns a task is refused as an unknown type | `CIL_UNSUPPORTED` with the name of the feature, until slice 9 |
| `test/programs/matrix`, `primes`, `tick` | used by no test; only `test/cost` builds native programs | the group `programs` |
| `src/project/project-file` | gets the name of the project, `app`, from the caller | the constant `Tsonic.Program`, also as `AssemblyName` and `PackageId` ([part 1](design/lld/01-output.md#9-files-of-a-build)) |
| `runtime/` | the folder of the runtime | `src/runtime`, as in the other backends |
| `test/printer.test.mjs`, `test/printer/` | the name of the group | `output`, the common name; changed in part 1 and part 8 in the same commit |
| `test/architecture/rules.ts` | the comment names sections 3 and 4 of the HLD | part 1 and part 8 |
| `docs`, checks of links and lengths | not in the group `structure` | [part 8](design/lld/08-tests.md#5-structure) |

A renamed file changes the list of [part 1](design/lld/01-output.md#1-directory-structure) in the same commit.

## 3. Wishes for the shared compiler

An answer that is the same for every backend is given once, by the shared compiler. The answers stand in [part 24 of the specification](https://github.com/tsoniclang/tsonic/blob/main/spec/current/lld/24-native-targets.md), and those of part 14 in its [section 11](https://github.com/tsoniclang/tsonic/blob/main/spec/current/lld/14-descriptions.md#11-what-is-built-and-what-a-target-needs). A gap is never worked around here.

| Id | Question | Needed for | Answer |
| --- | --- | --- | --- |
| | which temporaries can be written at their use | order of reading | built: `lateNesting` |
| | from where a loan comes, its uses; which loans a type contains; whether a closed type has a copy | forms of loans, copies | built: `LoanFlow`, `LoanSources`, `TypeContents`, `Program.copies` |
| W1 | what is filled at each way out; what lives across a suspension | the object of a body that waits | built: `Exits` with the edge `closed`, `Facts.live`, `Fillers.lent` (part 24, sections 5 and 6). To be compared with [part 5](design/lld/05-tasks-and-threads.md#2-the-frame) before slice 9. |
| W2 | who made a task or a sequence; functions that wait and contain themselves | a sequence in the frame, a direct call of a body | built: `makerOf`, `Frames` |
| W3 | whether an environment outlives its function, or is alive when the same arrow makes a second one | captures in the frame | built: `Stays` |
| W4 | whether an owner of a `Shared` reaches another thread | plain counts | built: `SharedOwners` |
| W5 | which function of a library interface a position of a delivery fulfils | `emit/bridge` | built: `InterfaceLayout.requirements` |
| W6 | one link for each external function; the runner of the shared cases; the releases of a body | no second copy here | built: `Supply`, `runCalls`, `Releases`, `Exits`, `Regions`, `Numbers` |
| W7 | `for…of` over a class of a library whose index gives a value and no loan | the 23 classes of .NET with an index | answered: over `GetEnumerator()`, as for the others ([part 6](design/lld/06-libraries.md#9-loops-over-a-library)) |
| W8 | tasks and enumerators of a library | asynchronous functions, enumerators | answered: `Task<T>` and `Sequence<T>` in the text, without a fact. The fact `protocol` does not exist. |
| W9 | releases that come back to the same type, also through a function value, an interface value and a `Shared` | deep structures | built: `Releasing.group` |
| W10 | the tables of Unicode 17.0 as one list | `Unicode.cs` | built: `scripts/unicode.mjs` of the shared compiler. The script here writes the C# file, and a test compares it. Not written yet. |
| W11 | a common form for "not supported yet" | refusals of every target that is not finished | built: `program/refusal` (part 24, section 13) |
| W12 | interfaces of a library that a class of the program implements; documentation in the editor | `emit/bridge`, the reader | built: a class of a library with `implements` in its head. `stateSupplies`, `stateNote`, `open` and `provided` do not exist. |
| W13 | classes of a library with type parameters | `List<Point>` of .NET | built: `takes`, which is `plain` here |
| W14 | an `out` and a tuple become a record of the language | results of .NET with `out`, `ValueTuple` | in part 14, section 7 |

**Not there yet:** a function of the program that a library calls on another thread. The shared compiler refuses it (LINK10).

**Not needed:** instances for each known arrow, because the native compiler compares and inlines up to three bodies (F5); a shared step for the state machine of a waiting body, because the rest is about regions of IL; a second way to pass errors (E1).

## 4. Risks

| Risk | What limits it |
| --- | --- |
| Overlapping bytes, addresses of elements and stored loans are valid for .NET and not verifiable. A change of SDK can change these rules. | the version is pinned; the programs of the group `programs` run for each new one, with collections |
| A stored loan with a wrong distance reads other memory without an error | distances are made only in `emit/place`; the proofs of part 3 with `DOTNET_GCStress=1` |
| The native compiler leaves a method out and only prints a line (K10) | links are compared before, digests again before `publish`, and a warning fails a test |
| The loop is our own scheduler: a lost wake-up stops a program | one lock for the queue, the sleep and the sources; `runtime` tests with several threads |
| The engine for patterns gives another match than the language says | random patterns against the target for JavaScript |
| Adding and removing in turn in a map is up to 2.6 times slower than `Dictionary` (M6) | the limit of 2 times is not reached yet. It is measured in slice 7, before maps are finished. |
| `InlineArray` and `Nullable` get their speed from rules of the native compiler that .NET does not promise | the group `cost`, for each new version |
| Windows, macOS and ARM | nothing in the design depends on Linux x64. Until their tests run they are refused with `CIL_VERSION`. |
