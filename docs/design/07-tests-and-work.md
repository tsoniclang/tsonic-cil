# 7. Tests and work

[Index](README.md)

## 1. Tests

| Test | Shows |
| --- | --- |
| test/structure | the list of files in the [HLD](HLD.md), the order of the folders, no circles, size of functions. The rules come from the compiler. |
| test/metadata | every table written and read again; the reader against the metadata library of .NET, on all reference assemblies |
| test/printer | small trees by hand: jumps of both lengths, regions in regions, a method that is too large for the short header; the debug file; the same bytes twice |
| test/layout | for each kind of type the .NET type, size and offsets; .NET itself loads each type once |
| test/programs | whole programs with their expected output: the cases of the compiler that all backends share, each run with the JIT and as a native program |
| test/order | the recorded order of releases for every kind of way out |
| test/loans | for each step of [part 2](02-loans-and-releases.md), section 3: the object and the distance; empty slices at the start and behind the end; both halves of a split; the fixed point with nested arrays, unions, `T \| null`, interface members and recursion, in two orders of the program; a small array whose slice leaves the function |
| test/memory | no loan points to a wrong place: the same programs with a collection at every allocation (`DOTNET_GCStress=1`, works with the released runtime and the JIT), and native ones while a second thread collects all the time |
| test/absence | the default `DateTime` against no `DateTime`; an empty list and an empty map that exist; a function without captures; `Unknown`; each of them widened, in an array, and through a call |
| test/size | the counted and the final size of every closed type; 256 views with a loan of each size; a `struct` of a library with an unknown layout as a field, an element and an arm |
| test/shared | the step to 0, an `upgrade` from inside the cleanup, a cleanup that releases the last `Weak`, and an `upgrade` on another thread at the same time, 1,000,000 times |
| test/release | the body fails with E and two releases then fail with A and B: the order of all steps and the final error, in one function, through 50 calls, in the loop of a type that contains itself, and while a task and a sequence close; a replacement whose release fails; a chain, a tree and a deep tree with work after each child, each with 1,000,000 nodes, compared with the order of the interpreter; each release once |
| test/tasks | Owner-thread checks of part 4 section 4, a task that wakes another one, close racing a worker delivery, late cleanup, a chain of 1,000,000 tasks that end |
| test/random | random programs, compared with the interpreter of the compiler |
| test/numbers | all operations near the limits of each width, against the interpreter |
| test/guarantees | the list of `libraries/guarantees` against the reference pack of .NET 11.0: every name exists, and every type of an interop namespace in a module without rules is either in the list or in a second list with the reason why not |
| test/libraries | a small library in C# with every row of [part 6](06-libraries.md), described, compiled and run. In it: a `struct` with a private list, one with a number that stands for a thread, and one that a method changes, each copied, changed and compared with `===`, which is refused; a member with ordinary inputs in a module with rules, in the framework, in a package, and behind a C# file with `rules.json`: called with `unsafe` and without; the whole text of a condition, for an operation that keeps an input and returns an object; a class of a package in `for…of`, as an interface that it supplies itself, and as one that the framework supplies; a `struct` with a public number that stands for a thread and one with a public list; the thread of each operation; a handle of the framework and a delegate that a package returns; attributes with the right short name and the wrong identity; a returned span whose origin is a span by value; a type that is forwarded; two types with one name; an assembly that changes between the two steps |
| test/runtime | the runtime for itself, in C# |
| test/cost | section 2 |

**Two ways to run.** Native programs take about two seconds each to build. So the shared cases are put together: one assembly contains many programs, and one native build runs them all. The JIT runs each one for itself while working on it.

**Verification of IL.** `ILVerify` is expected to refuse three things that this design uses: addresses of elements without a check, stored loans, and shared bytes. It runs for the programs that have none of these. The depth of the stack is checked by the printer for all.

## 2. Cost

For each row a program in Tsonic and one in C# by hand, both native, on the same machine in the same run.

| Program | Limit against C# |
| --- | --- |
| each row of the tables in parts 1 to 4 | 1.1 times the time, not more bytes |
| map with many removals | 2 times |
| a parser with positions, joining 100,000 parts, counting words, a matrix, sorting, a tree of objects | 1.1 times |
| a server that answers from memory, one thread each | to be fixed when the numbers exist |
| size of the program | recorded |

A number over its limit is a defect.

## 3. Slices

Each slice ends with whole programs that run natively and with its tests. Slices 1 to 5 need no part of 13 to 18. They need the answers of `Program` in part 0, section 7 of the compiler, which are built before the slice that uses them.

| | Contents | First program that runs |
| --- | --- | --- |
| 1 | `metadata` for writing, tree, printer, project file, runtime with `Fault` and `Start`, selection. Numbers, booleans, texts as values, functions, branches, loops, classes, fields, loans for change and for reading, module constants, results at an address. One external function that prints, with a link written by hand. | `tick` with `Pixel` from the README of the compiler, a matrix, prime numbers, each with `main` |
| 2 | moves, releases, regions, flags, errors with their text, `try`, unions with per-arm copies (M12), absence, fixed arrays, numbers as text | the cases with a recorded order of releases |
| 3 | interfaces, function values, captures in frames and objects, stored loans, bridges | the samples for type constructors |
| 4 | `Shared`, `Weak`, `Atomic`, `Mutex`, external functions with their contracts | a shared counter with one thread; with two as soon as part 14 supports a function that is called on another thread |
| 5 | bodies that wait, sequences, the loop | two tasks that wake each other |
| 6 | lists, slices, maps, text, positions, `for…of`, async sequences, `Unknown`. Needs parts 15, 17 and 18 in `Program`. | Tsumo, without files |
| 7 | the reader, links, native C# files, the command; tasks and enumerators of .NET as soon as `protocol` exists. Needs parts 13 and 14 in the compiler. | a program that reads files with `"System.IO"` |
| 8 | the compiler compiled by itself, `dotnet tool`, the libraries `node:` and `js:` for .NET | the compiler builds itself, and the assembly is the same byte for byte as the one that its JavaScript form builds |

- All work is done in this repository. What is missing in the shared compiler becomes a request in [part 8](08-shared-compiler.md) with its reason and an example. The owner of that code makes the change. A gap is never worked around here.
- Slice 7 does not depend on 2 to 6. Its reader can be built beside them.
- The backend for JavaScript has about 11,600 lines in `src`. This one is expected to have 13,000 to 15,000 with `metadata`, the runtime about 3,000 lines of C#, and the reader about 2,000. These are estimates.

## 4. The old contents of this repository

The first slice retired the old C# target. Its sources and tests remain in version control history.

## Shared case identities

The shared compiler owns the corpus. The backend owns the results of executing
its generated assemblies. In `test/cases.test.mjs`, `differences(content,
number)` builds and emits one checked program. Only a structured `later` result
from `test/support/compile.mjs` yields `null`. On success the function writes
the assembly, calls every selected export with the provided inputs, and returns
the differences from `compareCalls` as an array of strings. An empty array is
a pass. Diagnostics, mismatches and exceptions from the host are failures.

For each case with calls, accept its name only once. Assert that the sorted
array of names with a null result equals the lines of `test/pending.txt` in
their stored order. Keep the lines sorted and unique. If case A starts to run
and case B regresses to pending, the two differences must fail the test even
though their counts agree. An obsolete row also fails. Remove a row only
after execution agrees. Keep no exceptions for old compiler errors. An
inventory update is a review of individual names outside the test.

At the end of each slice and when changing an owner, compare the seven
folders, their imports and one representative operation with JS and Mojo.
Prefer at most 500 lines per file. The maximum is 600. Keep one subject per
file. Include the runtime, hand-written support code and tests. Prefer
functions shorter than 40 lines. The shared architecture rules allow 60
lines and five inputs, with eight inputs in the public index.

## Tree and operation boundaries

The tree represents a choice of handler using a closed set of named values
in `tree/instruction.ts`. Call this type `Handling`, in the style of
`DefinitionForm`. Register it as a choice owned by that file. A new value
cannot be created in the printer or emitter. Keep the three existing
constants, their labels, `Region.kind: Handling` and the IL forms unchanged.
The shared architecture check rejects the earlier primitive discriminant
class `RegionKind`. No other file imports this type.

The numeric emitter in `emit/number.ts` imports only domains that it uses.
Remove its unused import of `domainUInt64`. The new core operation `Find`
has its own branch in `emit/compute.ts`. Until the collection slice it
raises the translation error "Not written yet: a map lookup". A missing
key can mean absence or failure according to the checked operation. Do not
route this operation to the index or union checks or change other cases.

## Architecture checks

`test/architecture/rules.ts` exports `rules: Rules` for the seven folders in
HLD §3 and `metadataRules: Rules` for the separate metadata package. Use the
shared interface and checks in `@tsonic/host/test/architecture`, resolved
relative to the build entry. Refer to the interface by type only. The two
sets of files have separate relative roots. Use the same folder order as
JavaScript and Mojo. No imports from a backend into the shared compiler or
from a library reader into a backend.

* The tree, runtime, printer and metadata have access to `@base/` and
  `@platform/`. The build supplies the virtual `platform/format.ts` to src. Other source folders can also use `@program/`, `@core/`,
  `@types/`, `@syntax/operators`, `@names/standard` and `@source/project`.
  The printer can read metadata. The rest of src can name only the IL code
  and signature definitions from `../metadata/opcode.ts` and
  `../metadata/signature.ts` after path normalization.
* Choices have one owner and unique labels. Register `DefinitionForm` in
  `tree/definition.ts`, `Handling` in `tree/instruction.ts`, `Passing` in
  `layout/result.ts`, `TargetCode` in `selection/diagnostic.ts` and
  `OpCode` in the metadata root's `opcode.ts`.
* `test/structure.test.mjs` reads source files as relative paths. Call
  `checkStructure(rules, files)` and `unused(files)` on src. Check metadata
  independently for cycles, functions and unused names. Inspect negative
  examples for a later folder, a frontend typing import, a direct import of
  the table writer from emit and an import of src from metadata.
* Compare the complete inventory in HLD §6 with the actual files in its
  listed roots, in both directions. A directory is a token ending with a
  slash. Each level adds two spaces from a four-space root. Ignore blank
  lines within the indented listing. Include the three listed package and
  SDK files explicitly. A row ending in `*(not written yet)*` reserves a
  future path. Reject duplicates even across future and present paths.
  A test must fail on an unlisted file, a reserved file that exists or a
  missing file. Inspect all authored code in the inventory for the 600-line
  limit, counting a final unterminated line once and no empty phantom line
  after a newline. Use the shared limit check when it is available.

### Exact paths

The rules see paths relative to `src`, without that prefix. For example,
`emit/a.ts` can import `../../metadata/opcode.js`. The shared resolver gives
`outside` the normalized path `../metadata/opcode.ts`. Only that path and
`../metadata/signature.ts` permit a non-printer import from the metadata
package. The printer may also import `../../metadata/tables.js`. A request
for `../metadata/tables.js` from `printer/a.ts` would point into a fictitious
`src/metadata` and must fail. Exercise both spellings. Use exact directory
prefixes such as `tree/` to decide whether a file can read program rows.

### Coded indexes

A metadata coded index stores the position of the referenced table in a
specific ordered set of tables. Use `Schema.member(set: uint32, position:
uint32): uint32` in `metadata/tables.ts`. The loop counters of `coded` and
`wideSet` are positions in the same set. The position can be zero. An
unused position must be skipped when deciding the width. Preserve the
packing, table order, reserved positions and boundary tests. Only the
bytes in the file use the ECMA tag encoding. A new compiler choice or an
exemption from the shared rule on discriminants would be inappropriate.

## Checked layout cases

In `test/layout.test.mjs`, use the same shared compiler and the same
`emitCil` entry as the case runner. Build source text by field count so
the fixture remains small. The first class stores one `uint8`. Each next
one stores two values of the preceding class. Give each class a constructor
taking ownership of each nested input and moving it into its field.
A single class with one of each level from 0 through 15 has 65,535 bytes.
An input of that type is valid. With level 16 as an input the result must
be `CIL01`, a source site and no project. Repeat at level 33 or greater
to cross the limit of the old unsigned size calculation. No wall clock
threshold is required. Keep the case with an unused declaration valid.
Cover the same limit in a local slot and in a field with alignment padding.
Assert acceptance by the frontend before inspecting the backend result.
