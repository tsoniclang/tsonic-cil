# Design of the backend for .NET

State: agreed with Codex and approved by Jeswin on 2026-12-23. In work, slice by slice ([part 7](07-tests-and-work.md)). The first slice replaced the old compiler.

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
| [8. What the shared compiler needs](08-shared-compiler.md) | where the accepted requests stand in `tsonic`, what is missing there, what is open |
| [Measurements](measurements.md) | all numbers that the design refers to, and how they were taken |

The specification and the design of the compiler are in the repository `tsonic`, `spec/current`, and only there. These documents refer to a shared rule and do not repeat it. "Part 14" and similar names mean the files `spec/current/lld/14-…` there. "HLD of the compiler" is `spec/current/HLD.md` there.

**Rule.** A change of the design comes first, in these documents. Code follows.

## Coverage of the language PR

Every feature of parts 9, 11 and 13 to 18 of the compiler, read at commit 329e47e7b. **Measured** means that the form was tried natively on .NET 11 with C# or IL by hand. These measurements describe prototypes. See the [file inventory](HLD.md) and the [execution checks](07-tests-and-work.md) for implementation status. A name such as A6 or M7 in the last column is an entry of [part 8](08-shared-compiler.md); "-" means that nothing is open.

### Loops, sequences, tasks

| Feature | Form in CIL | Section | Measured | Open |
| --- | --- | --- | --- | --- |
| `for…of` over `T[N]` | index in a local, address of the array, no check | 3.10 | yes | - |
| over `T[]` | count and address of the block in locals, no check | 3.10 | yes | - |
| over `Slice<T>` | the same from the span | 3.10 | yes | - |
| over text | offset in a local, one or two units | 3.9, 3.10 | yes | - |
| over `Map` | number in the block of entries, references to key and value | 1.5, 3.10 | yes | - |
| over `Set` | the same, key only | 1.5, 3.10 | no | - |
| over `Sequence<T>` | known: state in the frame; else a virtual step | 3.10, 4.3 | yes | - |
| over a class with `implements Indexed<T>` | `count()` once, `at(i)` as a direct call; an interface value through two words | 3.10 | yes | - |
| over a class of a library with an index | `Count` and the indexer, the value in a slot of the round | 6.8 | no | **M7**: how a description states it |
| over any other class of a library | `GetEnumerator` as a `Sequence` | 6.8 | no | left out until its protocol is defined |
| release on `break`, `return`, error | item, then `Close` of the sequence, once: in the plan on normal ways, in `fault` on an error | 3.10, 2.6 | yes, `break` | - |
| `function*`, `yield`, `yield*` | a body with a state; the inner sequence is a field of the state | 4.3 | yes, without `yield*` | - |
| `async function`, `await` | runs in the frame, an object at the first real wait | 4.2 | yes, both forms of A6 | A6, owner loop pending |
| async methods | the same, the receiver is the first input | 4.3 | as functions | owner loop pending |
| async arrows | the same, captures are lent; what is needed later is copied into the object of the call | 4.3 | no | owner loop pending |
| `async function*`, `for await` | step that can wait, no task object; state number | 4.3 | no | A6, owner loop pending |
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
| `a.split(at)` | two slices, each in the form that it needs | 1.2, 2.3 | tried, right | - |
| `Index<N>` | `uint`, no check for the same `N` | 1.2, 1.3 | yes, without a check | - |
| text: `+`, templates, `join` | sizes first, one text | 3.9 | yes | - |
| text: order, find, trim, upper, lower | .NET with ordinal rules, tables for the exceptions | 3.9 | order: yes | - |
| `"a".code`, `parse`, `fromCode`, `fromBytes`, `toBytes` | constant; functions of the runtime | 3.8, 5.6 | no | - |
| numbers as text | digits of .NET, notation of the language | 3.8 | in a buffer: yes | - |
| `Position` | text and offset, comparison of references first | 1.2, 3.9 | yes | - |
| `Map`, `Set` | block of entries in order, table of heads | 1.5 | yes | many removals are 2.3 times slower than `Dictionary` |

### Values at compile time, abilities, sharing

| Feature | Form in CIL | Section | Measured | Open |
| --- | --- | --- | --- | --- |
| `comptime(…)`, module constants | literal, data in the assembly, or a field filled before `main` | 1.9 | yes | - |
| static parameters | gone: a constant in each closed instance | 1.9, 3.2 | not needed | - |
| `Movable`, `Copyable`, `ImplicitlyCopyable` | nothing; `Move` and `Copy` are operations of core | 1.8, 2.5 | yes, moves | - |
| `Sendable`, `Shareable` | nothing, except for the kind of count of a `Shared` | 4.6 | - | shared part 9 section 6 |
| `Shared`, `Weak` | object with a count: none, plain or atomic | 4.6 | yes | - |
| releases of values that contain themselves | a loop with pending work | 2.6 | yes | **A13** (Jeswin) |
| `Atomic` | field in place with `Interlocked` | 4.7 | no | - |
| `Mutex` and its guard | object with `Lock`, test for the same thread first | 4.7 | yes | - |

### Libraries

| Feature | Form in CIL | Section | Measured | Open |
| --- | --- | --- | --- | --- |
| `Unknown` | a value with one `object`, tests of the type | 6.9 | yes, two tests | - (no handle of .NET can become one) |
| handles | the object | 1.2, 6.4 | not needed | host delivery requires evidence |
| plain values that cross | a copy of the bits; lists and arrays by element; text with a check for half pairs | 6.4, 6.6 | the check: yes | - |
| `struct` | a handle without `===`, in the form of its .NET type | 6.4, 1.2 | counted | - |
| functions that cross | a delegate, one object | 6.6 | as in C#: yes | not supported at first (part 14, section 9) |
| slices that cross | the span itself, where the module has the rules | 6.4, 6.5 | - | - |
| `wantedModules`, `spelledMembers` | used by the command, given to the reader in one batch | 6.10 | - | - |
| `describeModule`, `declareType`, `declareMember`, `referTo` | rows of the reader | 6.10 | reading: yes | - |
| the `state…` functions | table of facts, table of functions | 6.5, 6.10 | - | - |
| functions in modules without rules | nothing; `requires` has a text for a package outside of the framework, and steps without a place for `unsafe` are left out there | 6.5 | counted | - |
| `omitItem`, `omittedInput` | rows with a reason | 6.10 | - | - |
| ids and links | id from the defining assembly and the .NET signature; table checked before anything is written | 6.3, 6.6, 6.10 | the failure without the check: yes | - |
| suppliers of interfaces, `open`, `provided` | a sealed class made by `emit/bridge` | 6.6 | no | - |
| native C# files, `nameItem` | compiled first, then read as a library; `publish` compares again | 6.7, 5.5 | the comparison: yes | - |
| files for one target (`x.cil.ts`) | nothing: `Program` has one module | 6.7 | not needed | - |
| ambient modules | nothing in the output; the reader answers for candidates | 6.10 | - | `"System"`, `"System.Threading"` and `"System.Threading.Tasks"` can never be ambient |
| `import * as` | nothing | - | not needed | - |

**Findings.** What .NET cannot do well as it is specified, or not at all:

1. **Functions of the program cannot be passed to .NET at first.** .NET does not say on which thread it calls them, and the shared compiler does not support another thread yet (part 14, section 9). So `list.ForEach`, `list.Sort` with a comparison, events, timers and `Thread` are left out. Afterwards such a function cannot change what it has captured and cannot use a handle. Generic classes such as `List<T>` and `Dictionary` wait for the same part.
2. **Every call of a package outside of the framework stands in `unsafe(() => …)`,** or in a C# file with `rules.json`. A class of such a package cannot be the source of `for…of` and does not implement an interface by its own methods, because these steps have no place for `unsafe` ([part 6](06-libraries.md), section 5). Nothing in the metadata of a package proves that it has no unchecked code. For the framework itself the question is settled: 22,823 of the 24,057 public methods in modules without rules are safe, and in the others all without a mark.
3. **Owner dispatch is required at async entry.** An owned handle may live across a wait. A host without a supported owner loop fails before the body runs ([part 4](04-tasks-and-threads.md), section 4).
4. **Asynchronous functions, enumerators and `IAsyncEnumerable` of .NET** are left out until `protocol` is defined (C3). Functions with a loan as an input, and those whose late result has a `Dispose`, stay out longer.
5. **An `await` of something that has ended** costs 0.2 ns or about 30 ns, depending on a decision about the language (A6).
