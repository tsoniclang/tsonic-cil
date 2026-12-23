# Design of the backend for .NET

State: proposed on 2026-12-23. No product code exists yet. The old contents of this repository are replaced when the first slice is built.

| Document | Contents |
| --- | --- |
| [High-level design](HLD.md) | input, output, stages, decisions, limits, the complete list of files |
| [1. Values](01-values.md) | the .NET form of every type |
| [2. Loans and releases](02-loans-and-releases.md) | references, loans that are stored in objects, moves, releases, copies |
| [3. Functions](03-functions.md) | calls, results, generics, function values, interfaces, control flow, errors, numbers |
| [4. Tasks, sequences, threads](04-tasks-and-threads.md) | waiting, items, `Shared`, `Mutex`, threads |
| [5. Output](05-output.md) | the tree, the assembly, the project file, the runtime, the command |
| [6. Libraries](06-libraries.md) | reading assemblies, forms, facts, links, native C# files |
| [7. Tests and work](07-tests-and-work.md) | proofs, cost tests, the slices of the work |
| [8. What the shared compiler needs](08-shared-compiler.md) | changes that this backend asks for, each with its reason and an example |
| [Measurements](measurements.md) | all numbers that the design refers to, and how they were taken |

The design of the compiler itself is in the repository `tsonic`, `spec/current`. "Part 14" and similar names mean the files `spec/current/lld/14-…` there. "HLD of the compiler" is `spec/current/HLD.md` there.

**Rule.** A change of the design comes first, in these documents. Code follows.

## Coverage of the language PR

Every feature of parts 9, 11 and 13 to 18 of the compiler, read at commit 2df41aa12, with the corrections of the review of 2026-12-23. **Measured** means that the form was tried natively on .NET 11 with C# or IL by hand. Nothing here is built. A name such as A8 in the last column is an entry of [part 8](08-shared-compiler.md); "-" means that nothing is open.

### Loops, sequences, tasks

| Feature | Form in CIL | Section | Measured | Open |
| --- | --- | --- | --- | --- |
| `for…of` over `T[N]` | index in a local, address of the array, no check | 3.10 | yes | - |
| over `T[]` | count and address of the block in locals, no check | 3.10 | yes | - |
| over `Slice<T>` | the same from the span | 3.10 | yes | - |
| over text | offset in a local, one or two units | 3.9, 3.10 | yes | - |
| over `Map` | number in the block of entries, references to key and value | 1.5, 3.10 | yes | B7: an entry has no type |
| over `Set` | the same, key only | 1.5, 3.10 | no | - |
| over `Sequence<T>` | known: state in the frame; else a virtual step | 3.10, 4.3 | yes | - |
| over a class with `implements Indexed<T>` | `count()` once, `at(i)` as a direct call; an interface value through two words | 3.10 | yes | - |
| over a class of a library with an index | `Count` and the indexer, the value in a slot of the round | 6.8 | no | A8: how a description states it |
| over any other class of a library | `GetEnumerator` as a `Sequence` | 6.8 | no | **A8**: left out until its protocol is defined |
| release on `break`, `return`, error | item, then `Close` of the sequence, once: in the plan on normal ways, in `fault` on an error | 3.10, 2.6 | yes, `break` | - |
| `function*`, `yield`, `yield*` | a body with a state; the inner sequence is a field of the state | 4.3 | yes, without `yield*` | B2 |
| `async function`, `await` | runs in the frame, an object at the first real wait | 4.2 | yes, both forms of A6 | **A6** (Jeswin); A1 as a proposal; B2 |
| async methods | the same, the receiver is the first input | 4.3 | as functions | A1 |
| async arrows | the same, captures are lent; what is needed later is copied into the object of the call | 4.3 | no | A1 |
| `async function*`, `for await` | step that can wait, no task object; state number | 4.3 | no | A1, A6, B2 |
| their close | table of states, one ordinary call; nested ones in a loop | 4.3 | going on in regions: yes; closing: no | - |
| asynchronous functions of a library | the task of .NET registers our object | 4.5 | the change of thread: yes | **C3**: left out until `protocol` exists |

### Errors

| Feature | Form in CIL | Section | Measured | Open |
| --- | --- | --- | --- | --- |
| `Error`, `throw`, `try`, `finally` | exception class `Fault`; `catch`, `fault`, `finally` | 3.6, 3.7, 2.6 | yes | - |
| `error.message` | a field of `Fault`, fixed texts for errors of the language | 3.7 | as a field: not needed | - |
| exception of a library as an `Error` | a filter at the handler reads the text at the throw | 3.7 | tried, right | - |

### Arrays, text, maps

| Feature | Form in CIL | Section | Measured | Open |
| --- | --- | --- | --- | --- |
| `int32[3]` | value with `InlineArray` up to 4 KB, else a block | 1.3 | yes | - |
| `int32[2][3]`, `int32[][3]` | nested values; list of values | 1.3, 1.4 | no | - |
| `int32[]` | block and count, in place at the owner | 1.4 | yes | - |
| `Slice<T>` | `ReadOnlySpan<T>`; stored in an object: owner, offset, length | 1.2, 2.2 to 2.4 | yes, both | - |
| `mut<Slice<T>>` | `Span<T>` | 1.2 | as for reading | - |
| `a.split(at)` | two slices, each in the form that it needs | 1.2, 2.3 | tried, right | B7: the result has no type |
| `Index<N>` | `uint`, no check for the same `N` | 1.2, 1.3 | yes, without a check | - |
| text: `+`, templates, `join` | sizes first, one text | 3.9 | yes | B4 |
| text: order, find, trim, upper, lower | .NET with ordinal rules, tables for the exceptions | 3.9 | order: yes | - |
| `"a".code`, `parse`, `fromCode`, `fromBytes`, `toBytes` | constant; functions of the runtime | 3.8, 5.6 | no | - |
| numbers as text | digits of .NET, notation of the language | 3.8 | in a buffer: yes | - |
| `Position` | text and offset, comparison of references first | 1.2, 3.9 | yes | B7: when no check is needed |
| `Map`, `Set` | block of entries in order, table of heads | 1.5 | yes | many removals are 2.3 times slower than `Dictionary`; B3 |

### Values at compile time, abilities, sharing

| Feature | Form in CIL | Section | Measured | Open |
| --- | --- | --- | --- | --- |
| `comptime(…)`, module constants | literal, data in the assembly, or a field filled before `main` | 1.9 | yes | - |
| static parameters | gone: a constant in each closed instance | 1.9, 3.2 | not needed | B6: their place in names |
| `Movable`, `Copyable`, `ImplicitlyCopyable` | nothing; `Move` and `Copy` are operations of core | 1.8, 2.5 | yes, moves | - |
| `Sendable`, `Shareable` | nothing, except for the kind of count of a `Shared` | 4.6 | - | A1 |
| `Shared`, `Weak` | object with a count: none, plain or atomic | 4.6 | yes | - |
| releases of values that contain themselves | a loop with pending work | 2.6 | yes | A13 (Jeswin) |
| `Atomic` | field in place with `Interlocked` | 4.7 | no | - |
| `Mutex` and its guard | object with `Lock`, test for the same thread first | 4.7 | yes | - |

### Libraries

| Feature | Form in CIL | Section | Measured | Open |
| --- | --- | --- | --- | --- |
| `Unknown` | a value with one `object`, tests of the type | 6.9 | yes, two tests | A9: no handle of .NET can become one, by decision |
| handles | the object | 1.2, 6.4 | not needed | A1, A9 |
| plain values that cross | a copy of the bits; lists and arrays by element; text with a check for half pairs | 6.4, 6.6 | the check: yes | - |
| `struct` with hidden fields | its .NET type, opaque, nothing claimed about copies and threads | 6.4, 1.2 | counted | **A12** |
| functions that cross | a delegate, one object | 6.6 | as in C#: yes | A9: careful values, by decision |
| slices that cross | the span itself, where the module has the rules | 6.4, 6.5 | - | - |
| `wantedModules`, `spelledMembers` | used by the command, given to the reader in one batch | 6.10 | - | - |
| `describeModule`, `declareItem`, `declareMember`, `referTo`, `passOn` | rows of the reader | 6.10 | reading: yes | - |
| the `state…` functions | table of facts, table of functions | 6.5, 6.10 | - | **A11**: `requires` for modules without the rules |
| `omitItem`, `omittedInput` | rows with a reason | 6.10 | - | - |
| ids and links | id from the defining assembly and the .NET signature; table checked before anything is written | 6.3, 6.6, 6.10 | the failure without the check: yes | - |
| suppliers of interfaces, `open`, `provided` | a sealed class made by `emit/bridge` | 6.6 | no | C4 |
| native C# files, `nameItem` | compiled first, then read as a library; `publish` compares again | 6.7, 5.5 | the comparison: yes | - |
| files for one target (`x.cil.ts`) | nothing: `Program` has one module | 6.7 | not needed | - |
| ambient modules | nothing in the output; the reader answers for candidates | 6.10 | - | `"System"`, `"System.Threading"` and `"System.Threading.Tasks"` can never be ambient |
| `import * as` | nothing | - | not needed | - |

**Findings.** What .NET cannot do well as it is specified, or not at all:

1. **Most calls of .NET have no proof of memory safety** (A11). `Console.WriteLine`, `List<T>`, `HttpClient`, `Regex` and nearly every package are left out unless the project says that it trusts them. This has to be decided before the reader is built.
2. **No handle and no `DateTime` can live across an `await`** as long as SEND01 stays (A1).
3. **Asynchronous functions, enumerators and `IAsyncEnumerable` of .NET** are left out until `protocol` is defined (A8, C3). Functions with a loan as an input, and those whose late result has a `Dispose`, stay out longer.
4. **Functions that .NET calls** cannot change what they have captured and cannot use a handle, and no handle becomes an `Unknown` (A9, decided). A C# file is the way out.
5. **A `struct` with hidden fields** has no fitting category (A12).
6. **An `await` of something that has ended** costs 0.2 ns or about 30 ns, depending on a decision about the language (A6).
