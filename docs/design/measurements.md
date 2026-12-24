# Measurements

## 1. How it was measured

- **Computer.** Linux x64, 24 processors, of which 8 were used, while other builds ran on the same machine.
- **Version.** SDK 11.0.100, NativeAOT, built for speed. Where the JIT was used, the row says so.
- **A time** is that of one operation, or of one element or unit where the row says so. Each case runs once to warm up and then five times, and the best time counts. The numbers compare forms with each other, on this machine. Differences below 15% say nothing.
- **Bytes** are what the collector gave out for one operation.
- **Date.** 2026-12-23, except for the rows with `V6_shapes` and `F15_shapes2`, which are of 2026-12-22.
- **Programs.** Small programs in C# and IL, written by hand in the planned form, in [test/cost/probes](../../test/cost/probes). They are not output of this compiler and no part of the tests. A slice that builds a form adds its program to `test/cost`. `V1_unions` in the last column is the folder with this name. The names from `A1_Arrays` to `X1_Texts` that are no folder are files in `A1_forms`, one project that runs them all.
- **How to run one:** `dotnet publish -c Release test/cost/probes/V1_unions`, then the program in `bin/Release/net11.0/linux-x64/publish`. An argument selects the rows that begin with it.
    - `E5_regions` needs `python3 gen.py` before, which writes `rel.il`.
    - The programs that count in .NET (N, O7) get the folder with the reference assemblies as argument: `packs/Microsoft.NETCore.App.Ref/11.0.0/ref/net11.0` of the SDK. `N7_marks` gets `inside` as the second one.
    - `O1_writer 2500 made il` writes `made/many.il`, which belongs into `O3_text`. With `other` in place of `il` it writes `many.dll` and `many.pdb` into `made`, which belongs into `O3_assembly`.
    - `N4_packages/join.py` and `K8_check/app/app.csproj` say their steps in a comment.
- **Which program belongs to which id.** The ids were given to the programs after they had run. The copies in the repository share one `Bench.cs`, have no paths of the first computer, and `A1_forms` runs all of its files; nothing else was changed. On 2026-12-24 they were built and run again, except those for O1 to O4, K2, K3, K8, K9 and N8. What they print fits their rows, with two corrections: the numbers of E13 stood in the wrong order, and N1 had not asked for all names of the language. The table keeps the first times. In the second run V8, P1 with an interface value, P3 and X2 with `StringBuilder` took half of the time or less, T7 through the pool two thirds, and M4 three times as long for both sides. So these rows show the order of the forms, and their distance is not certain. F11 and T9 had their two nearest numbers in the other order.

## 2. Results

### Values

| Id | What | Result | Program |
| --- | --- | --- | --- |
| V1 | `int32 \| null`, made and tested in one function: value and boolean; boolean first; `Nullable<int>` | 1.41; 1.67; 0.51 ns | `V9_limits`, `V1_unions` |
| V2 | the same through a call: boolean first; `Nullable<int>` | 2.62; 2.18 ns | `V1_unions` |
| V3 | `int32 \| float32` in one function: own fields; one field of bits; shared bytes | 2.23; 2.20; 7.80 ns | `V9_limits`, `V1_unions` |
| V4 | the same through a call | 3.71; 3.68; 7.70 ns | `V1_unions` |
| V5 | two classes of 16 bytes in an array: own fields; shared bytes | 2.90; 2.92 ns | `V1_unions` |
| V6 | arms that together take 48 bytes: own fields; shared bytes, 24 | 1.74; 1.10 ns | `V6_shapes` |
| V7 | open a stored slice of 8 and add: stored slice; `Memory<int>`; `Span<int>` | 3.05; 3.92; 2.61 ns | `V7_stored` |
| V8 | `Unknown`: ask for a text, then for an `int32` | 1.44 ns | `P1_loops` |
| V9 | move of 1 KB; 4 KB; 16 KB | 20; 43; 190 ns | `V9_limits` |
| V10 | a value type of 64 KB as an element of an array | `TypeLoadException` | `V9_limits` |
| V11 | references and numbers at the same offset of a value type | `TypeLoadException` | not kept; tried on 2026-12-22 |

### Fixed arrays of `int32`, made in one function and read in another

| Id | Elements | In place, returned by .NET | In place, at an address | Heap | Program |
| --- | ---: | ---: | ---: | ---: | --- |
| A1 | 2 | 6.4 ns | 2.3 ns | 4.2 to 5.3 ns, 32 B | `A1_Arrays`, `A1_Arrays2` |
| A2 | 4 | 6.8 ns | 2.1 ns | 5.5 to 7.2 ns, 40 B | the same |
| A3 | 16 | 15.2 ns | 10.2 ns | 12.1 to 15.3 ns, 88 B | the same |
| A4 | 64 | 43.5 ns | 32.1 ns | 38.2 to 47.2 ns, 280 B | the same |
| A5 | 256 | 199 ns | 126 ns | 155 to 191 ns, 1,048 B | the same |
| A6 | 1,024 | 689 ns | 472 ns | 564 to 686 ns, 4,120 B | the same |
| A7 | 4,096 | 2,724 ns | 1,861 ns | 2,211 to 2,666 ns, 16,408 B | the same |

### Lists

| Id | What | Result | Program |
| --- | --- | --- | --- |
| L1 | `add` of `int32`: `List<int>`; ours for one type; ours generic | 4.66; 2.26; 1.92 ns, 8.4 B | `L1_Lists` |
| L2 | `add` of `string`: the same | 7.32; 6.33; 5.83 ns, 16.8 B | `L1_Lists` |
| L3 | `add` of 24 bytes: `List`; ours generic | 11.4 to 15.5; 15.1 to 15.8 ns, 50.3 B | `L1_Lists` |
| L4 | 200,000 lists of 3: `List`; ours | 10.1; 7.3 ns, 72; 40 B | `L1_Lists` |
| L5 | sum, for each element: `List` by index; no check; one check; `Span` | 0.44; 0.22; 0.42; 0.21 ns | `L1_Lists` |
| L6 | any index: `List`; check of the count; checks of count and block | 0.69; 0.68; 0.65 ns | `L1_Lists` |

### Maps

| Id | What | `Dictionary` | Ours | Program |
| --- | --- | --- | --- | --- |
| M1 | count 200,000 words | 47.5 ns with two searches, 27.3 ns with one | 24.7 ns; 31.7 ns with the hash of .NET | `M1_Maps` |
| M2 | find a word | 26.0 ns | 19.2 ns | `M1_Maps` |
| M3 | add 1,000,000 `int32` | 16.5 to 17.7 ns, 53.9 B | 19.3 to 20.9 ns, 41.9 B | `M1_Maps` |
| M4 | find among 1,000,000 | 10.2 ns | 10.9 ns | `M1_Maps` |
| M5 | walk, for each entry | 1.71 ns | 0.65 ns | `M1_Maps` |
| M6 | add one and remove one in a map of 100 | 7.4 to 8.3 ns | 18.9 ns | `M1_Maps` |

### Generics, functions, results

| Id | What | Result | Program |
| --- | --- | --- | --- |
| F1 | read texts of a list: one method for each type; .NET generic | 0.51; 0.50 ns | `L1_Lists` |
| F2 | count equal texts: one method for each type; shared body of .NET | 0.90; 2.05 ns | `L1_Lists` |
| F3 | function value as a pointer to code | 1.26 to 1.36 ns | `F3_Functions`, `F3_Codes` |
| F4 | delegate | 1.05 ns | `F3_Functions` |
| F5 | object with a virtual method, one long run, with 1; 2; 3; 8 bodies in the program | 0.23; 0.45; 0.67; 1.09 ns | `F3_Codes` |
| F6 | called once each, in turn: pointer with 2 bodies; delegate with 2 | 3.40; 3.07 ns | `F3_Codes` |
| F7 | the same with an object: 1; 2; 3; 8 bodies. With 8 the processor cannot predict the jump. Eight delegates in turn were not measured. | 1.35; 1.55; 2.04; 8.77 ns | `F3_Codes` |
| F8 | made and called once: captures in the frame; owned; delegate | 2.53; 4.19; 8.74 ns, 0; 24; 72 B | `F3_Functions` |
| F9 | body known at the call | 0.21 ns | `F3_Functions` |
| F10 | a function with a loan leaves its frame: ours; C# with a lambda | 6.79; 11.98 ns, 32; 72 B | `F3_Functions` |
| F11 | 24 bytes as a result: .NET; address; object | 1.31; 1.09; 4.15 ns, 0; 0; 40 B | `F11_Structs` |
| F12 | 64 bytes as a result: .NET; address | 1.52; 1.39 ns | `F11_Structs` |
| F13 | input of 16; 24; 64 bytes as a value | 1.32; 1.32; 1.56 ns | `F11_Structs` |
| F14 | the same as a reference | 1.32; 1.31; 1.32 ns | `F11_Structs` |
| F15 | interface value: our two words; class of C#; `struct` of C#, an object at each conversion | 3.56; 3.81; 7.31 ns, 0; 0; 24 B | `F15_shapes2` |

### Loops

| Id | What | Result | Program |
| --- | --- | --- | --- |
| P1 | own class with `count` and `at`: known; as an interface value | 0.72; 1.23 ns | `P1_loops` |
| P2 | C#: `IReadOnlyList<int>` with an index; `IEnumerable<int>` of an own class | 2.38; 6.42 ns | `P1_loops` |
| P3 | generator of 10 items, left at the sixth, whole loop: state in the frame; as a value; iterator of C# | 6.82; 13.58; 48.5 ns, 0; 32; 40 B | `P1_loops` |
| P4 | step of a sequence, for each item: own state; iterator of C# | 1.89; 4.25 ns | `F15_shapes2` |

### Errors, releases, constants

| Id | What | Result | Program |
| --- | --- | --- | --- |
| E1 | parser without a failure, for each character: exceptions; error as a result | 2.41; 3.31 ns | `E1_Errors` |
| E2 | the same with a failure 9 calls deep | 9,432 ns, 520 B; 62 ns, 24 B | `E1_Errors` |
| E3 | small function in a loop, inlined | 1.24; 1.25 ns | `E1_Errors` |
| E4 | throw through 1 call; through 50 calls | 1,367; 25,423 ns | `E1_Errors` |
| E5 | call with one release, 100,000,000 times, called; inlined: no region, wrong after a failure | 2.3; 0.39 ns | `E5_regions` |
| E6 | the same with `finally` | 2.6; 0.40 ns | `E5_regions` |
| E7 | the same with `fault`, and the release on the normal way | 2.5; 0.39 ns | `E5_regions` |
| E8 | the same with a `catch` that throws again | 2.4; 2.4 ns | `E5_regions` |
| E9 | release of 3 nodes with a value that has a hook, for each node: calls; loop | 2.53; 3.21 ns | `E9_drop` |
| E10 | the same for a tree of 1,048,575 | 3.61; 5.62 ns | `E9_drop` |
| E11 | the same for a chain of 1,000,000 | calls: the program ends, the stack is full; loop: 3.69 ns | `E9_drop` |
| E12 | 1,000,000 levels, each with one more child after it | calls: not run, the same depth; loop: 5.77 ns, 16.8 B | `E9_drop` |
| E13 | a replacement: release, then store; with the store in a `finally` region. Five runs on 2026-12-24: 3.0 to 3.2; 3.5 to 3.9 ns | 3.27; 3.69 ns | `V7_stored` |
| E14 | read of a list that is a constant: field that a static constructor fills; field that was filled before `main` | 1.52; 1.08 ns | `E14_consts` |

### Tasks and threads

| Id | Two async functions, 2,000,000 times | Nothing waits | One wait | Program |
| --- | --- | ---: | ---: | --- |
| T1 | an object at the first wait | 0.22 ns, 0 B | 23.3 ns, 160 B | `T1_tasks/Late` |
| T2 | an object for each task from the start | 10.0 to 11.5 ns, 128 B | 20.9 to 24.1 ns, 168 B | `T3_Tasks` in `T1_tasks` |
| T3 | `async Task` | 20.4 ns, 144 B | 113 ns, 320 B | `T3_Tasks` |
| T4 | `async ValueTask` | 22.2 ns, 0 B | 136 ns, 336 B | `T3_Tasks` |
| T5 | `async Task` of the runtime of .NET 11 (`runtime-async=on`, no preview switch) | 11.0 to 11.2 ns, 72 B | 97 to 111 ns, 328 B | `T3_Tasks` in `T1_tasks` |
| T6 | `async ValueTask` of the runtime | 9.3 to 9.4 ns, 0 B | 108 to 112 ns, 328 B | `T3_Tasks` in `T1_tasks` |

| Id | What | Result | Program |
| --- | --- | --- | --- |
| T7 | next step through the own queue of a thread; through the pool | 9.7; 151 ns | `T7_loop` |
| T8 | from the pool to a loop that sleeps | 720 ns | `T7_loop` |
| T9 | `Lock`: take and give back; with the test for the same thread | 5.1; 6.8 ns | `T7_loop` |
| T10 | `Shared`: copy and release with a plain count; with an atomic count | 1.50; 3.12 ns | `V6_shapes` |

### Text

| Id | What | Result | Program |
| --- | --- | --- | --- |
| X1 | each character, for each unit: own code; `EnumerateRunes`; positions | 0.68; 1.94; 0.68 ns | `X1_Texts` |
| X2 | join 100,000 parts, for each part: sizes first; `StringBuilder` | 4.6; 14.4 ns, 17.8; 35.8 B | `X1_Texts` |
| X3 | `+=` 10,000 times, for each | 13,200 ns, 77,900 B | `X1_Texts` |
| X4 | three parts and a number: text for the number; C# template; buffer in the frame | 22.3; 24.6; 20.3 ns, 95; 56; 56 B | `X1_Texts` |
| X5 | compare: by characters; `CompareOrdinal` | 5.6; 3.9 ns | `X1_Texts` |
| X6 | look for half pairs: for each unit of 1,000,000; a text of 20 units | 0.06; 3.6 ns | `T7_loop` |

### Building and reading

| Id | What | Result | Program |
| --- | --- | --- | --- |
| O1 | 2,500 functions, about 30,000 lines of IL: assembly and debug file; IL text; `ilasm` | 3; 3; 71 ms | `O1_writer`, `O3_text` |
| O2 | 25,000 functions: the same | 33 to 37; 40; 1,320 to 1,360 ms | `O1_writer`, `O3_text` |
| O3 | `dotnet publish`, 2,500 functions: from IL text; from the assembly | 1.9; 1.8 to 1.9 s | `O1_writer`, `O3_text`, `O3_assembly` |
| O4 | `dotnet publish`, 25,000 functions, all reached | 10.1 s, 5.1 MB | `O1_writer`, `O3_assembly` |
| O5 | program that prints one text: for speed; for size | 1.33; 1.18 MB | `O5_hello`. It is set to size; for speed without `OptimizationPreference` |
| O6 | start and end of a program | 3 ms | `O5_hello` |
| O7 | names of 4,027 types in 176 files; signatures and attributes of 49,474 methods | 6; 31 ms, 25 MB | `O7_reader` |

### Tried for correctness

| Id | What | Result | Program |
| --- | --- | --- | --- |
| K1 | stored loans and stored slices into an array in place, inside a list, a cell, a `@reference` object and an entry of a map, kept in a list and in an arm of a union: 1,000 of them, 20 collections, changed through the loans | right, native and with the JIT | `V7_stored` |
| K2 | the same with a collection at every allocation (`DOTNET_GCStress=1`, JIT) | right | `V7_stored` |
| K3 | the same while a second thread collects all the time (native, 3,127,998 collections) | right | `V7_stored beside` |
| K4 | empty slices at the start, behind the last element, of an empty block; both halves of a split | right | `V7_stored` |
| K5 | a slice of a small array that was lent as a copy of its bits | wrong: `2 0` in place of `1 2`. By reference: right. | `V7_stored` |
| K6 | a replacement whose release fails | the place has the new value, the error goes on, the next replacement releases the new value | `V7_stored` |
| K7 | the order of a release in a loop against calls: tree, chain, chain with work after each child | the same | `E9_drop` |
| K8 | `publish` after a library has changed since the build of Tsonic | stops with the name of the library. The same source compiled again gives the same assembly and passes. | `K8_check` |
| K9 | a project whose compile step copies a finished assembly: build, publish, run, debug lines in the native program | works | `O3_assembly`, `K9_lines` |
| K10 | a call of a missing method | the native compiler prints a line and builds. The program fails with `MissingMethodException`. | `K10_missing` |
| K11 | a body that waits twice inside two nested regions and goes on there, natively | right, also with a failure after the second wait: inner `fault`, outer `fault`, handler | `K11_flow` |
| K12 | a filter that reads the text of an exception, while a release on the way changes this text | the filter has the text at the throw. A `catch` has the changed one. | `K11_flow` |
| K13 | which constants the native compiler computes at build time | numbers, arrays of numbers, one text, objects of numbers. Not: arrays of texts, values with a text or an array in them, an array in place. | `E14_consts` |
| K14 | `uint64` to `float32` for 9,223,372,586,610,589,697 | rounds once, right | `K14_numbers` |
| K15 | `%` with infinity, −0 and a negative dividend | as the language says | `K14_numbers` |
| K16 | upper case of `ß`, lower case of `ΑΣ`, text of `1e21` and `1e-7` | .NET differs from the language | `K14_numbers`; the numbers in `X1_Texts` |
| K17 | a project of the output with a name of its own beside the project of the user `app.csproj`: `publish` and run, with a call into the C# file | works. With the name `app` for both, the restore ends with `Ambiguous project name`. With `AssemblyName` and `PackageId` in `Directory.Build.props` it works only if the output sets both itself. | not kept; tried on 2026-12-24 |

### Counted in .NET 11

| Id | What | Result | Program |
| --- | --- | --- | --- |
| N1 | types with a name of the language | `System.Index`, `System.Threading.Mutex`, `System.Threading.Tasks.Task`, `System.Text.RegularExpressions.Match`, `System.Reflection.Metadata.TypeReference` | `N1_names` |
| N2 | public types with `IEnumerable<T>` | 121, of which 23 have an index | `N1_names` |
| N3 | public methods in the 9 modules with the rules for memory safety; in the others | 25,417; 24,057 | `N3_rules` |
| N4 | of the second number: without `ref`, `Span`, pointer, `nint` or `nuint` and of no listed type; left out by the signature; by the list | 22,823; 1,231; 3 | `N4_packages/scan` |
| N5 | with a reference or a span and not marked as unsafe; of these in the 9 modules; marked as unsafe | 3,294; 2,257; 83 | `O7_reader`, with `unsafe` |
| N6 | with ordinary inputs only and marked as unsafe | 239 | `O7_reader`, with `unsafe` |
| N7 | marks for unsafe members on `Marshal`: reference assembly; the assembly that runs | 97; 0 | `N7_marks` |
| N8 | packages that can be shown to have no unchecked code, of 83 assemblies on this computer | 3, with a verification of all types on the stack (ILVerify 11.0.1) | `N4_packages` |
| N9 | public structs that are no `ref struct` | 429: 47 with public fields only; 382 with hidden ones, 190 of them without a reference in a field; 13 with `Dispose` | `N3_rules` |
| N10 | methods with `RequiresDynamicCode`, `RequiresUnreferencedCode`, `RequiresAssemblyFiles` | 415; 746; 7 | `O7_reader` |

## 3. Not measured

- Any output of this compiler against C#, except by hand with `test/cost/run.mjs`.
- The choice of the forms of loans as an algorithm. Only its results were written by hand.
- Closing a task on its thread while another thread delivers a result.
- The release in a loop with errors in between, and for tasks.
- An async sequence: time and memory.
- `for…of` over a set, `split` of a slice, `asNumber` for all pairs of types, `exchange`.
- Records: the cost of a field that several members have at different offsets.
- A loan of a union as a number and a reference to the arm ([part 3](lld/03-loans-and-releases.md), section 2). An interface value is lent in the same way (F15).
- The engine for patterns.
- Windows, macOS, ARM. A program with many threads.
