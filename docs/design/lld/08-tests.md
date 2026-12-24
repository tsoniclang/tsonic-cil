# 8. Tests

The tests run after a piece of work is written, not after each change.

## 1. Files

| File | Owns | Excludes |
| --- | --- | --- |
| `<group>.test.mjs` | one group of section 2 | |
| a folder with the name of the group | its programs, expected results, packages | |
| `architecture/rules.ts` | the order of the folders, and what each may import | the disk |
| `support/frontend` | the shared compiler and its cases | |
| `support/compile` | emits a program and writes the assembly | the native compiler |
| `support/dotnet` | starts the SDK with the limits of section 7 | |
| `support/host` | the program that runs assemblies with the JIT: `Calls` calls their functions, `Listing` reads their tables with the metadata library of .NET | |
| `pending.txt` | the shared cases that need something that is not built | |

## 2. Groups

| Group | Proves | How |
| --- | --- | --- |
| structure | section 5 | reads files |
| printer | small trees by hand: jumps of both lengths, regions in regions, a method that is too large for the short header, 65,534 and 65,537 methods with equal names, the debug file, the same bytes twice | reads the assembly with the library of .NET and calls the methods |
| layout | for each kind of type the .NET type, size and offsets; .NET loads each type once; refusals of sizes with their places | asks `layout`, compiles small programs |
| runtime | each file of the runtime at its limits; the catalog against the assembly, in both directions | `Checks.cs` |
| programs | whole programs: output, error output, exit code, order of releases, loans while the collector runs | `dotnet publish`, section 4 |
| cases | the results of the shared cases | section 3 |
| libraries | descriptions, facts, links, calls; the list for the pinned framework: every name in it exists, and every type for unchecked memory in a module without rules is in it or in a second list with the reason why not | `Sample.cs` and the reference pack |
| command | what the command writes and says | runs the command in packages |
| cost | time and memory against C# written by hand | section 6 |

**What each kind of proof shows.** A test shows that a form works. That the design holds, and that a rule is checked in the right place, is shown by reading the source.

**The depth of the stack** is checked by the printer for every method it writes. `ILVerify` runs for the programs without the four things that it refuses ([part 3](03-loans-and-releases.md), section 5).

## 3. Shared cases

- The cases of the shared compiler that have calls are compiled, and their results compared. `compareCalls` of the shared compiler does the comparison.
- The JIT runs each case alone while a slice is written. The suite joins the cases into one assembly, because a native build takes about two seconds before it compiles anything (O3). Each case has modules with a name of its own in it.
- The joined program is built with the project file of [part 1](01-output.md), as a user builds it.
- **`pending.txt`** has the sorted names of the cases that are refused with `CIL_UNSUPPORTED`. `runCalls` of the shared runner gets it as `pending` ([part 12](https://github.com/tsoniclang/tsonic/blob/main/spec/current/lld/12-cases.md#all-cases-with-a-target) of the specification) and compares the lists as wholes: a case that is refused and not in the list, one that is in the list and does not wait, and a name twice fail. So a larger number of running cases cannot hide a lost one. The list is never made by a test run. It goes away when it is empty.
- Every other refusal, an exception of the backend, a failure of `dotnet publish` and a wrong result always fail.
- Random programs of the shared compiler run as well and are compared with its interpreter.

## 4. Native runs

| Programs | Built and run with |
| --- | --- |
| all of `programs`, and the joined cases | NativeAOT, with the project file of a user. This is what counts. |
| the same | the JIT. Results and the order of releases must be equal. |
| `loans`, `releases`, `tasks` | the JIT with a collection at every allocation (`DOTNET_GCStress=1`), and NativeAOT while a second thread collects all the time |
| `threads` | NativeAOT, each race repeated 1,000,000 times |

- A result of the JIT alone proves nothing for a slice: a method that is missing fails only when it runs (K10), and the two compilers treat loans differently.
- A program is refused if `dotnet publish` warns.

## 5. Structure

- The list of [part 1](01-output.md#1-directory-structure) and the disk agree in both directions. A file with the mark `(not written yet)` must not exist, and no path stands twice.
- A folder imports only from earlier ones, no file imports in a circle, and nothing is declared without a use. These rules, and the limits for functions (60 lines, five inputs, eight for `src/index.ts`), are those of the shared compiler. Functions should have less than 40 lines.
- `metadata` is checked as a package of its own. It imports nothing from `src` or `libraries`. `src/printer` and `libraries` import from it. The other folders of `src` can name only its instructions (`opcode`) and signatures (`signature`).
- A choice is a type with a closed set of named values and has one owner: `DefinitionForm` in `tree/definition`, `Handling` in `tree/instruction`, `Passing` in `layout/result`, `TargetCode` in `selection/diagnostic`, `OpCode` in `metadata/opcode`. No other file makes a new value of it.
- No authored file has more than 600 lines: TypeScript, JavaScript and C#, also in `test`. A last line without a line break counts once. The number replaces no review of what a file owns.
- Every link between the pages of `docs` leads to a page and a section that exist, and no page has more than 600 lines.

## 6. Cost

For each row of [the measurements](../measurements.md) that has a form of ours there is a program in Tsonic and one in C#, both native, on the same computer in the same run.

The programs in `test/cost/probes` are those of the measurements. They show how a form behaves before it is built, no test runs them, and `test/cost` has the lasting comparison.

- The limit is 1.1 times the time of C#, and not more bytes.
- For a map with many removals the limit is 2 times `Dictionary` ([part 2](02-values.md), section 8).
- Whole programs: a parser with positions, joining 100,000 parts, counting words, a matrix, sorting, a tree of objects.
- The size of the program and the time of the build are recorded and have no limit.
- Each function runs 15 times and the best time counts. The inputs come from outside, so that the native compiler cannot compute the result while it builds.

A number over its limit is a defect, or a decision that is written here with its reason.

## 7. Limits of a run

Every build and every program runs with a limit for memory (8 GB), without swap, with a limit for processes and processors, and with a limit of time. A program that is stopped by one of them has failed.
