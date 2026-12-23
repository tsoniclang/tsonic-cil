# Measurements

[Index](README.md)

**How.** Linux x64, 24 processors, of which 8 were used, while other builds ran on the same machine. SDK 11.0.100, NativeAOT, built for speed. Each case runs once to warm up and then five times; the best time counts. The numbers compare forms with each other, on this machine. Differences below 15% say nothing. Taken on 2026-12-23, except where the text names 2026-12-22 (`native-backends/notes/measurements.md`).

They were made with programs in C# and IL that have the planned form, not with output of a compiler. The programs are not in the repository, because `.temp` is not tracked. Slice 1 adds those that become cost tests.

## 1. Forms of values

| Case | Time | Bytes |
| --- | ---: | ---: |
| `int32 \| null`: value and boolean, inlined | 1.41 ns | 0 |
| the same: boolean first | 1.67 ns | 0 |
| the same: `Nullable<int>` | 0.51 ns | 0 |
| the same through a call: boolean first, `Nullable` | 2.62 ns, 2.18 ns | 0 |
| `int32 \| float32`, inlined: own fields, one field of bits, shared bytes | 2.23, 2.20, 7.80 ns | 0 |
| the same through a call | 3.71, 3.68, 7.70 ns | 0 |
| two classes of 16 bytes in an array: own fields, shared bytes | 2.90, 2.92 ns | 0 |
| open a stored slice of 8 and add: stored slice, `Memory<int>`, `Span<int>` | 3.05, 3.92, 2.61 ns | 0 |
| `Unknown`: ask for a text, then for an `int32` | 1.44 ns | 0 |
| move of 1 KB, 4 KB, 16 KB | 20, 43, 190 ns | 0 |
| value type of 64 KB as an element of an array | `TypeLoadException` | |

## 2. Fixed arrays of `int32`: made in one function, read in another

| Elements | In place, returned by .NET | In place, at an address | Heap |
| ---: | ---: | ---: | ---: |
| 2 | 6.4 ns | 2.3 ns | 4.2 to 5.3 ns, 32 B |
| 4 | 6.8 ns | 2.1 ns | 5.5 to 7.2 ns, 40 B |
| 16 | 15.2 ns | 10.2 ns | 12.1 to 15.3 ns, 88 B |
| 64 | 43.5 ns | 32.1 ns | 38.2 to 47.2 ns, 280 B |
| 256 | 199 ns | 126 ns | 155 to 191 ns, 1,048 B |
| 1,024 | 689 ns | 472 ns | 564 to 686 ns, 4,120 B |
| 4,096 | 2,724 ns | 1,861 ns | 2,211 to 2,666 ns, 16,408 B |

## 3. Lists

| Case | Time | Bytes |
| --- | ---: | ---: |
| `add` of `int32`: `List<int>`, ours for one type, ours generic | 4.66, 2.26, 1.92 ns | 8.4 |
| `add` of `string`: the same | 7.32, 6.33, 5.83 ns | 16.8 |
| `add` of 24 bytes: `List`, ours generic | 11.4 to 15.5, 15.1 to 15.8 ns | 50.3 |
| 200,000 lists of 3: `List`, ours | 10.1, 7.3 ns | 72, 40 |
| sum: `List`, no check, one check, `Span` | 0.44, 0.22, 0.42, 0.21 ns | 0 |
| any index: `List`, check of the count, checks of count and block | 0.69, 0.68, 0.65 ns | 0 |

## 4. Maps

| Case | `Dictionary` | Ours |
| --- | ---: | ---: |
| count 200,000 words | 47.5 ns with two searches, 27.3 ns with one | 24.7 ns; 31.7 ns with the hash of .NET |
| find a word | 26.0 ns | 19.2 ns |
| add 1,000,000 `int32` | 16.5 to 17.7 ns, 53.9 B | 19.3 to 20.9 ns, 41.9 B |
| find among 1,000,000 | 10.2 ns | 10.9 ns |
| walk | 1.71 ns | 0.65 ns |
| add and remove in a map of 100 | 7.4 to 8.3 ns | 18.9 ns |

## 5. Generics, functions, results

| Case | Time | Bytes |
| --- | ---: | ---: |
| read texts of a list: one type, generic | 0.51, 0.50 ns | 0 |
| count equal texts: one type, shared body of .NET | 0.90, 2.05 ns | 0 |
| function value: pointer to code | 1.26 to 1.36 ns | 0 |
| delegate | 1.05 ns | 0 |
| object with a virtual method, 1, 2, 3, 8 bodies in the program | 0.23, 0.45, 0.67, 1.09 ns | 0 |
| called once each, in turn: pointer with 2 bodies, delegate with 2 | 3.40, 3.07 ns | 0 |
| the same with an object: 1, 2, 3, 8 bodies | 1.35, 1.55, 2.04, 8.77 ns | 0 |
| made and called once: captures in the frame, owned, delegate | 2.53, 4.19, 8.74 ns | 0, 24, 72 |
| a function with a loan leaves its frame: ours, C# | 6.79, 11.98 ns | 32, 72 |
| 24 bytes as a result: .NET, address, object | 1.31, 1.09, 4.15 ns | 0, 0, 40 |
| 64 bytes as a result: .NET, address | 1.52, 1.39 ns | 0 |
| input of 16, 24, 64 bytes: value | 1.32, 1.32, 1.56 ns | 0 |
| the same: reference | 1.32, 1.31, 1.32 ns | 0 |

With eight bodies called in turn (8.77 ns) the processor cannot predict the jump. Eight delegates in turn were not measured.

## 6. Loops

| Case | Time | Bytes |
| --- | ---: | ---: |
| own class with `count` and `at`: known, as an interface value | 0.72, 1.23 ns | 0 |
| C#: `IReadOnlyList<int>` with an index, `IEnumerable<int>` of an own class | 2.38, 6.42 ns | 0 |
| generator of 10 items, left at the sixth, whole loop: in the frame, as a value | 6.82, 13.58 ns | 0, 32 |
| the same with an iterator of C# | 48.5 ns | 40 |

## 7. Errors, releases, constants

| Case | Exceptions | Error as a result |
| --- | ---: | ---: |
| parser, no failure, for each character | 2.41 ns | 3.31 ns |
| failure 9 calls deep | 9,432 ns, 520 B | 62 ns, 24 B |
| small function in a loop, inlined | 1.24 ns | 1.25 ns |
| throw through 1 and 50 calls | 1,367 and 25,423 ns | |

Releases (`fault`, `finally`, `catch`): table in [part 2](02-loans-and-releases.md), section 6.

| Release of nodes with a hook, for each node | Calls | Loop with pending work |
| --- | ---: | ---: |
| 3 nodes | 2.53 ns | 3.21 ns |
| tree of 1,048,575 | 3.61 ns | 5.62 ns |
| chain of 1,000,000 | the program ends, stack full | 3.69 ns |
| 1,000,000 levels, each with one more child after it | the program ends (not run, the same depth) | 5.77 ns, 16.8 B |

A replacement with the store in a `finally` region: 3.27 ns. Without: 3.69 ns.

| Read of a list that is a constant | Time |
| --- | ---: |
| field that a static constructor fills | 1.52 ns |
| field that was filled before `main` | 1.08 ns |

## 8. Tasks and threads

| Two async functions, 2,000,000 times | Nothing waits | One wait |
| --- | ---: | ---: |
| an object for each task from the start | 10.0 to 11.5 ns, 128 B | 20.9 to 24.1 ns, 168 B |
| **an object at the first wait** | 0.22 ns, 0 B | 23.3 ns, 160 B |
| `async Task` | 20.4 ns, 144 B | 113 ns, 320 B |
| `async ValueTask` | 22.2 ns, 0 B | 136 ns, 336 B |
| `async Task` of the runtime of .NET 11 | 11.0 to 11.2 ns, 72 B | 97 to 111 ns, 328 B |
| `async ValueTask` of the runtime | 9.3 to 9.4 ns, 0 B | 108 to 112 ns, 328 B |

The runtime form needs `runtime-async=on` in the project and no preview switch.

| Case | Time |
| --- | ---: |
| next step through the own queue of a thread | 9.7 ns |
| next step through the pool | 151 ns |
| from the pool to a loop that sleeps | 720 ns |
| `Lock`: take and give back; with the test for the same thread | 5.1, 6.8 ns |

## 9. Text

| Case | Time | Bytes |
| --- | ---: | ---: |
| each character, for each unit: own code, `EnumerateRunes`, positions | 0.68, 1.94, 0.68 ns | 0 |
| join 100,000 parts: sizes first, `StringBuilder` | 4.6, 14.4 ns for each part | 17.8, 35.8 |
| `+=` 10,000 times | 13,200 ns each | 77,900 |
| three parts and a number: text for the number, C# template, buffer in the frame | 22.3, 24.6, 20.3 ns | 95, 56, 56 |
| compare: by characters, `CompareOrdinal` | 5.6, 3.9 ns | 0 |
| look for half pairs: for each unit of 1,000,000, a text of 20 units | 0.06 ns, 3.6 ns | 0 |

## 10. Building

| Case | |
| --- | ---: |
| 2,500 functions: assembly and debug file, IL text, `ilasm` | 3 ms, 3 ms, 71 ms |
| 25,000 functions: the same | 33 to 37 ms, 40 ms, 1,320 to 1,360 ms |
| `dotnet publish`, 2,500 functions: from IL text, from the assembly | 1.9 s, 1.8 to 1.9 s |
| `dotnet publish`, 25,000 functions, all reached | 10.1 s, 5.1 MB |
| program that prints one text: for speed, for size | 1.33 MB, 1.18 MB |
| start and end of a program | 3 ms |
| reader: names of 4,027 types in 176 files; signatures and attributes of 49,474 methods | 6 ms; 31 ms |

## 11. Tried for correctness

| Question | Result |
| --- | --- |
| stored loans and stored slices into an array in place, inside a list, a cell, a `@reference` object and an entry of a map, kept in a list and in an arm of a union: 1,000 of them, 20 collections, changed through the loans | right, native and with the JIT |
| the same with a collection at every allocation (`DOTNET_GCStress=1`, JIT) | right |
| the same while a second thread collects all the time (native, 3,127,998 collections) | right |
| empty slices at the start, behind the last element, of an empty block; both halves of a split | right |
| a slice of a small array that was lent as a copy of its bits | wrong: `2 0` in place of `1 2`. By reference: right. |
| a replacement whose release fails | the place has the new value, the error goes on, the next replacement releases the new value |
| the order of a release in a loop against calls: tree, chain, chain with work after each child | the same |
| `publish` after a library has changed since `tsonic-cil build` | stops with the name of the library. The same source compiled again gives the same assembly and passes. |
| a project whose compile step copies a finished assembly: build, publish, run, debug lines in the native program | works |
| a call of a missing method | the native compiler prints a line and builds. The program fails with `MissingMethodException`. |
| a body that waits twice inside two nested regions and goes on there, natively | right, also with a failure after the second wait: inner `fault`, outer `fault`, handler |
| a filter that reads the text of an exception, while a release on the way changes this text | the filter has the text at the throw. A `catch` has the changed one. |
| which constants the native compiler computes at build time | numbers, arrays of numbers, one text, objects of numbers. Not: arrays of texts, values with a text or an array in them, an array in place. |
| `uint64` to `float32` for 9,223,372,586,610,589,697 | rounds once, right |
| `%` with infinity, −0 and a negative dividend | as the language says |
| upper case of `ß`, lower case of `ΑΣ`, text of `1e21` and `1e-7` | .NET differs from the language |
| types of .NET with a name of the language | `System.Index`, `System.Threading.Mutex`, `System.Threading.Tasks.Task` |
| public types with `IEnumerable<T>` | 121, of which 23 have an index |
| public methods in modules with the rules for memory safety, and without | 25,417 and 24,057 |
| of the second number: without `ref`, `Span`, pointer, `nint` or `nuint` and of no listed type; left out by the signature; by the list | 22,823; 1,231; 3 |
| marks for unsafe members on `Marshal`: reference assembly, and the assembly that runs | 97, 0 |
| a library with a native import and an explicit layout: what its reference assembly shows | the layout, not the import. `UnverifiableCode` is in neither, because C# asks for no `unsafe` here. |
| a text and an array of `int64` at the same offset of a `struct`, without `unsafe` | builds without a warning, and the text is read as an array of length 8 |
| `UnsafeAccessor` on the size of a `List<int>`, without `unsafe` | builds without a warning, a list with 2 numbers has the count 9 |
| 83 assemblies of the NuGet packages on this computer, one version of each, without .NET itself | `UnverifiableCode`: 29; native imports: 21; explicit layout: 9; a reference to a marked member or a listed type: 50 |
| of these, nothing of that and no reference to: a member with `ref`, `Span` or an address; only unchecked members; also no call through reflection | 5; 28; 12, and 15 with the constructor of a span for `stackalloc` |
| of these 15: no instruction that decides alone; verified by ILVerify 11.0.1; also every assembly that they refer to | 15; 8; **3** |
| ILVerify on all 83 | 27 without an error |
| `ldarg.0, ret` in a method that takes an `object` and returns an `int64[]`, with a text of 8 characters | runs, length 8. ILVerify finds it. |
| `stfld` to the private `_size` of `List<int>` from another assembly | native: builds without a warning and prints 9. JIT: `FieldAccessException`. |
| instructions in safe C#: `stackalloc` with a count; with values; `nint` | `localloc` before the constructor of a span; also `cpblk`, `initblk`, `unaligned.`; `conv.i` |
| public structs that are no `ref struct` | 429: 47 with public fields only; 382 with hidden ones, 190 of them without a reference in a field; 13 with `Dispose` |

## 12. Not tried yet

- The choice of the forms of loans as an algorithm. Only its results were written by hand.
- Closing a task that runs on another thread at this moment.
- The release in a loop with errors in between, and for tasks.
- An async generator as a whole: time and memory.
- `for…of` over a set, `split` of a slice, `asNumber` for all pairs of types.
- Windows, macOS, ARM.
- A program with many threads.
