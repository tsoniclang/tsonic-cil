# Measurements

## 1. How it was measured

- **Computer.** Linux x64, 24 processors, of which 8 were used, while other builds ran on the same machine.
- **Version.** SDK 11.0.100, NativeAOT, built for speed. Where the JIT was used, the row says so.
- **A time** is that of one operation, or of one element or unit where the row says so. Each case runs once to warm up and then five times, and the best time counts. The numbers compare forms with each other, on this machine. Differences below 15% say nothing.
- **Bytes** are what the collector gave out for one operation.
- **Date.** 2026-12-23, except for the rows with the programs `shapes` and `shapes2`, which are of 2026-12-22.
- **Programs.** They are written by hand in C# and IL and have the planned form. They are not output of this compiler. The last column names the folder or file, and says "not kept" because none is in the repository. They lie in `.temp/` of the worktree of the branch `native-backend`, `shapes` and `shapes2` in the folder of the first analysis. A slice that builds a form adds its program to `test/cost`.

## 2. Results

### Values

| Id | What | Result | Program (not kept) |
| --- | --- | --- | --- |
| V1 | `int32 \| null`, made and tested in one function: value and boolean; boolean first; `Nullable<int>` | 1.41; 1.67; 0.51 ns | limits |
| V2 | the same through a call: boolean first; `Nullable<int>` | 2.62; 2.18 ns | limits |
| V3 | `int32 \| float32` in one function: own fields; one field of bits; shared bytes | 2.23; 2.20; 7.80 ns | limits, unions |
| V4 | the same through a call | 3.71; 3.68; 7.70 ns | unions |
| V5 | two classes of 16 bytes in an array: own fields; shared bytes | 2.90; 2.92 ns | unions |
| V6 | arms that together take 48 bytes: own fields; shared bytes, 24 | 1.74; 1.10 ns | shapes |
| V7 | open a stored slice of 8 and add: stored slice; `Memory<int>`; `Span<int>` | 3.05; 3.92; 2.61 ns | stored |
| V8 | `Unknown`: ask for a text, then for an `int32` | 1.44 ns | loops |
| V9 | move of 1 KB; 4 KB; 16 KB | 20; 43; 190 ns | limits |
| V10 | a value type of 64 KB as an element of an array | `TypeLoadException` | limits |
| V11 | references and numbers at the same offset of a value type | `TypeLoadException` | not kept; tried on 2026-12-22 |

### Fixed arrays of `int32`, made in one function and read in another

| Id | Elements | In place, returned by .NET | In place, at an address | Heap | Program (not kept) |
| --- | ---: | ---: | ---: | ---: | --- |
| A1 | 2 | 6.4 ns | 2.3 ns | 4.2 to 5.3 ns, 32 B | forms/Arrays, Arrays2 |
| A2 | 4 | 6.8 ns | 2.1 ns | 5.5 to 7.2 ns, 40 B | the same |
| A3 | 16 | 15.2 ns | 10.2 ns | 12.1 to 15.3 ns, 88 B | the same |
| A4 | 64 | 43.5 ns | 32.1 ns | 38.2 to 47.2 ns, 280 B | the same |
| A5 | 256 | 199 ns | 126 ns | 155 to 191 ns, 1,048 B | the same |
| A6 | 1,024 | 689 ns | 472 ns | 564 to 686 ns, 4,120 B | the same |
| A7 | 4,096 | 2,724 ns | 1,861 ns | 2,211 to 2,666 ns, 16,408 B | the same |

### Lists

| Id | What | Result | Program (not kept) |
| --- | --- | --- | --- |
| L1 | `add` of `int32`: `List<int>`; ours for one type; ours generic | 4.66; 2.26; 1.92 ns, 8.4 B | forms/Lists |
| L2 | `add` of `string`: the same | 7.32; 6.33; 5.83 ns, 16.8 B | forms/Lists |
| L3 | `add` of 24 bytes: `List`; ours generic | 11.4 to 15.5; 15.1 to 15.8 ns, 50.3 B | forms/Lists |
| L4 | 200,000 lists of 3: `List`; ours | 10.1; 7.3 ns, 72; 40 B | forms/Lists |
| L5 | sum, for each element: `List` by index; no check; one check; `Span` | 0.44; 0.22; 0.42; 0.21 ns | forms/Lists |
| L6 | any index: `List`; check of the count; checks of count and block | 0.69; 0.68; 0.65 ns | forms/Lists |

### Maps

| Id | What | `Dictionary` | Ours | Program (not kept) |
| --- | --- | --- | --- | --- |
| M1 | count 200,000 words | 47.5 ns with two searches, 27.3 ns with one | 24.7 ns; 31.7 ns with the hash of .NET | forms/Maps |
| M2 | find a word | 26.0 ns | 19.2 ns | forms/Maps |
| M3 | add 1,000,000 `int32` | 16.5 to 17.7 ns, 53.9 B | 19.3 to 20.9 ns, 41.9 B | forms/Maps |
| M4 | find among 1,000,000 | 10.2 ns | 10.9 ns | forms/Maps |
| M5 | walk, for each entry | 1.71 ns | 0.65 ns | forms/Maps |
| M6 | add one and remove one in a map of 100 | 7.4 to 8.3 ns | 18.9 ns | forms/Maps |

### Generics, functions, results

| Id | What | Result | Program (not kept) |
| --- | --- | --- | --- |
| F1 | read texts of a list: one method for each type; .NET generic | 0.51; 0.50 ns | forms/Lists |
| F2 | count equal texts: one method for each type; shared body of .NET | 0.90; 2.05 ns | forms/Lists |
| F3 | function value as a pointer to code | 1.26 to 1.36 ns | forms/Functions, Codes |
| F4 | delegate | 1.05 ns | forms/Functions |
| F5 | object with a virtual method, one long run, with 1; 2; 3; 8 bodies in the program | 0.23; 0.45; 0.67; 1.09 ns | forms/Codes |
| F6 | called once each, in turn: pointer with 2 bodies; delegate with 2 | 3.40; 3.07 ns | forms/Codes |
| F7 | the same with an object: 1; 2; 3; 8 bodies. With 8 the processor cannot predict the jump. Eight delegates in turn were not measured. | 1.35; 1.55; 2.04; 8.77 ns | forms/Codes |
| F8 | made and called once: captures in the frame; owned; delegate | 2.53; 4.19; 8.74 ns, 0; 24; 72 B | forms/Functions |
| F9 | body known at the call | 0.21 ns | forms/Functions |
| F10 | a function with a loan leaves its frame: ours; C# with a lambda | 6.79; 11.98 ns, 32; 72 B | forms/Functions |
| F11 | 24 bytes as a result: .NET; address; object | 1.31; 1.09; 4.15 ns, 0; 0; 40 B | forms/Structs |
| F12 | 64 bytes as a result: .NET; address | 1.52; 1.39 ns | forms/Structs |
| F13 | input of 16; 24; 64 bytes as a value | 1.32; 1.32; 1.56 ns | forms/Structs |
| F14 | the same as a reference | 1.32; 1.31; 1.32 ns | forms/Structs |
| F15 | interface value: our two words; class of C#; `struct` of C#, an object at each conversion | 3.56; 3.81; 7.31 ns, 0; 0; 24 B | shapes2 |

### Loops

| Id | What | Result | Program (not kept) |
| --- | --- | --- | --- |
| P1 | own class with `count` and `at`: known; as an interface value | 0.72; 1.23 ns | loops |
| P2 | C#: `IReadOnlyList<int>` with an index; `IEnumerable<int>` of an own class | 2.38; 6.42 ns | loops |
| P3 | generator of 10 items, left at the sixth, whole loop: state in the frame; as a value; iterator of C# | 6.82; 13.58; 48.5 ns, 0; 32; 40 B | loops |
| P4 | step of a sequence, for each item: own state; iterator of C# | 1.89; 4.25 ns | shapes2 |

### Errors, releases, constants

| Id | What | Result | Program (not kept) |
| --- | --- | --- | --- |
| E1 | parser without a failure, for each character: exceptions; error as a result | 2.41; 3.31 ns | forms/Errors |
| E2 | the same with a failure 9 calls deep | 9,432 ns, 520 B; 62 ns, 24 B | forms/Errors |
| E3 | small function in a loop, inlined | 1.24; 1.25 ns | forms/Errors |
| E4 | throw through 1 call; through 50 calls | 1,367; 25,423 ns | forms/Errors |
| E5 | call with one release, 100,000,000 times, called; inlined: no region, wrong after a failure | 2.3; 0.39 ns | il/rel |
| E6 | the same with `finally` | 2.6; 0.40 ns | il/rel |
| E7 | the same with `fault`, and the release on the normal way | 2.5; 0.39 ns | il/rel |
| E8 | the same with a `catch` that throws again | 2.4; 2.4 ns | il/rel |
| E9 | release of 3 nodes with a value that has a hook, for each node: calls; loop | 2.53; 3.21 ns | drop |
| E10 | the same for a tree of 1,048,575 | 3.61; 5.62 ns | drop |
| E11 | the same for a chain of 1,000,000 | calls: the program ends, the stack is full; loop: 3.69 ns | drop |
| E12 | 1,000,000 levels, each with one more child after it | calls: not run, the same depth; loop: 5.77 ns, 16.8 B | drop |
| E13 | a replacement with the store in a `finally` region; without | 3.27; 3.69 ns | stored |
| E14 | read of a list that is a constant: field that a static constructor fills; field that was filled before `main` | 1.52; 1.08 ns | consts |

### Tasks and threads

| Id | Two async functions, 2,000,000 times | Nothing waits | One wait | Program (not kept) |
| --- | --- | ---: | ---: | --- |
| T1 | an object at the first wait | 0.22 ns, 0 B | 23.3 ns, 160 B | rasync/Late |
| T2 | an object for each task from the start | 10.0 to 11.5 ns, 128 B | 20.9 to 24.1 ns, 168 B | rasync/Tasks |
| T3 | `async Task` | 20.4 ns, 144 B | 113 ns, 320 B | forms/Tasks |
| T4 | `async ValueTask` | 22.2 ns, 0 B | 136 ns, 336 B | forms/Tasks |
| T5 | `async Task` of the runtime of .NET 11 (`runtime-async=on`, no preview switch) | 11.0 to 11.2 ns, 72 B | 97 to 111 ns, 328 B | rasync/Tasks |
| T6 | `async ValueTask` of the runtime | 9.3 to 9.4 ns, 0 B | 108 to 112 ns, 328 B | rasync/Tasks |

| Id | What | Result | Program (not kept) |
| --- | --- | --- | --- |
| T7 | next step through the own queue of a thread; through the pool | 9.7; 151 ns | loop |
| T8 | from the pool to a loop that sleeps | 720 ns | loop |
| T9 | `Lock`: take and give back; with the test for the same thread | 5.1; 6.8 ns | loop |
| T10 | `Shared`: copy and release with a plain count; with an atomic count | 1.50; 3.12 ns | shapes |

### Text

| Id | What | Result | Program (not kept) |
| --- | --- | --- | --- |
| X1 | each character, for each unit: own code; `EnumerateRunes`; positions | 0.68; 1.94; 0.68 ns | forms/Texts |
| X2 | join 100,000 parts, for each part: sizes first; `StringBuilder` | 4.6; 14.4 ns, 17.8; 35.8 B | forms/Texts |
| X3 | `+=` 10,000 times, for each | 13,200 ns, 77,900 B | forms/Texts |
| X4 | three parts and a number: text for the number; C# template; buffer in the frame | 22.3; 24.6; 20.3 ns, 95; 56; 56 B | forms/Texts |
| X5 | compare: by characters; `CompareOrdinal` | 5.6; 3.9 ns | forms/Texts |
| X6 | look for half pairs: for each unit of 1,000,000; a text of 20 units | 0.06; 3.6 ns | loop |

### Building and reading

| Id | What | Result | Program (not kept) |
| --- | --- | --- | --- |
| O1 | 2,500 functions, about 30,000 lines of IL: assembly and debug file; IL text; `ilasm` | 3; 3; 71 ms | writer, outil |
| O2 | 25,000 functions: the same | 33 to 37; 40; 1,320 to 1,360 ms | writer, outil |
| O3 | `dotnet publish`, 2,500 functions: from IL text; from the assembly | 1.9; 1.8 to 1.9 s | outil, outdll |
| O4 | `dotnet publish`, 25,000 functions, all reached | 10.1 s, 5.1 MB | outdll |
| O5 | program that prints one text: for speed; for size | 1.33; 1.18 MB | hello |
| O6 | start and end of a program | 3 ms | hello |
| O7 | names of 4,027 types in 176 files; signatures and attributes of 49,474 methods | 6; 31 ms, 25 MB | reader |

### Tried for correctness

| Id | What | Result | Program (not kept) |
| --- | --- | --- | --- |
| K1 | stored loans and stored slices into an array in place, inside a list, a cell, a `@reference` object and an entry of a map, kept in a list and in an arm of a union: 1,000 of them, 20 collections, changed through the loans | right, native and with the JIT | stored |
| K2 | the same with a collection at every allocation (`DOTNET_GCStress=1`, JIT) | right | stored |
| K3 | the same while a second thread collects all the time (native, 3,127,998 collections) | right | stored |
| K4 | empty slices at the start, behind the last element, of an empty block; both halves of a split | right | stored |
| K5 | a slice of a small array that was lent as a copy of its bits | wrong: `2 0` in place of `1 2`. By reference: right. | stored |
| K6 | a replacement whose release fails | the place has the new value, the error goes on, the next replacement releases the new value | stored |
| K7 | the order of a release in a loop against calls: tree, chain, chain with work after each child | the same | drop |
| K8 | `publish` after a library has changed since the build of Tsonic | stops with the name of the library. The same source compiled again gives the same assembly and passes. | check |
| K9 | a project whose compile step copies a finished assembly: build, publish, run, debug lines in the native program | works | outdll, pdbcheck |
| K10 | a call of a missing method | the native compiler prints a line and builds. The program fails with `MissingMethodException`. | missing |
| K11 | a body that waits twice inside two nested regions and goes on there, natively | right, also with a failure after the second wait: inner `fault`, outer `fault`, handler | flow |
| K12 | a filter that reads the text of an exception, while a release on the way changes this text | the filter has the text at the throw. A `catch` has the changed one. | flow |
| K13 | which constants the native compiler computes at build time | numbers, arrays of numbers, one text, objects of numbers. Not: arrays of texts, values with a text or an array in them, an array in place. | consts |
| K14 | `uint64` to `float32` for 9,223,372,586,610,589,697 | rounds once, right | numbers |
| K15 | `%` with infinity, −0 and a negative dividend | as the language says | numbers |
| K16 | upper case of `ß`, lower case of `ΑΣ`, text of `1e21` and `1e-7` | .NET differs from the language | numbers, names |

### Counted in .NET 11

| Id | What | Result | Program (not kept) |
| --- | --- | --- | --- |
| N1 | types with a name of the language | `System.Index`, `System.Threading.Mutex`, `System.Threading.Tasks.Task` | names |
| N2 | public types with `IEnumerable<T>` | 121, of which 23 have an index | reader |
| N3 | public methods in the 9 modules with the rules for memory safety; in the others | 25,417; 24,057 | rules |
| N4 | of the second number: without `ref`, `Span`, pointer, `nint` or `nuint` and of no listed type; left out by the signature; by the list | 22,823; 1,231; 3 | rules |
| N5 | with a reference or a span and not marked as unsafe; of these in the 9 modules; marked as unsafe | 3,294; 2,257; 83 | reader |
| N6 | with ordinary inputs only and marked as unsafe | 239 | reader |
| N7 | marks for unsafe members on `Marshal`: reference assembly; the assembly that runs | 97; 0 | reader |
| N8 | packages that can be shown to have no unchecked code, of 83 assemblies on this computer | 3, with a verification of all types on the stack (ILVerify 11.0.1) | proof |
| N9 | public structs that are no `ref struct` | 429: 47 with public fields only; 382 with hidden ones, 190 of them without a reference in a field; 13 with `Dispose` | rules |
| N10 | methods with `RequiresDynamicCode`, `RequiresUnreferencedCode`, `RequiresAssemblyFiles` | 415; 746; 7 | reader |

## 3. Not measured

- Any output of this compiler against C#, except by hand with `test/cost/run.mjs`.
- The choice of the forms of loans as an algorithm. Only its results were written by hand.
- Closing a task on its thread while another thread delivers a result.
- The release in a loop with errors in between, and for tasks.
- An async sequence: time and memory.
- `for…of` over a set, `split` of a slice, `asNumber` for all pairs of types, `exchange`.
- Records: the cost of a field that several members have at different offsets.
- The engine for patterns.
- Windows, macOS, ARM. A program with many threads.
