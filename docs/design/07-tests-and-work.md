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
| test/memory | no loan points to a wrong place: programs with loans of all three forms, run while the collector runs after every allocation (`DOTNET_GCStress`), with the JIT |
| test/random | random programs, compared with the interpreter of the compiler |
| test/numbers | all operations near the limits of each width, against the interpreter |
| test/libraries | a small library in C# with every row of [part 6](06-libraries.md), described, compiled and run |
| test/runtime | the runtime for itself, in C# |
| test/cost | section 2 |

**Two ways to run.** Native programs take about two seconds each to build. So the shared cases are put together: one assembly contains many programs, and one native build runs them all. The JIT runs each one for itself while working on it.

**Verification of IL.** `ILVerify` is expected to refuse three things that this design uses: addresses of elements without a check, stored loans, and shared bytes. It runs for the programs that have none of these. The depth of the stack and the types of operands are checked by the printer for all.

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

Each slice ends with whole programs that run natively and with its tests. Slices 1 to 5 need only what `Program` has today, without parts 13 to 18.

| | Contents | First program that runs |
| --- | --- | --- |
| 1 | `metadata` for writing, tree, printer, project file, runtime with `Fault` and `Start`, selection. Numbers, booleans, texts as values, functions, branches, loops, classes, fields, loans for change and for reading, module constants, results at an address. One external function that prints, with a link written by hand. | `tick` with `Pixel` from the README of the compiler, a matrix, prime numbers, each with `main` |
| 2 | moves, releases, regions, flags, errors with their text, `try`, unions, absence, fixed arrays, numbers as text | the cases with a recorded order of releases |
| 3 | interfaces, function values, captures in frames and objects, stored loans, bridges | the samples for type constructors |
| 4 | `Shared`, `Weak`, `Atomic`, `Mutex`, external functions with their contracts | two threads that count |
| 5 | bodies that wait, sequences, the loop, tasks of .NET | a server and a client in one program |
| 6 | lists, slices, maps, text, positions, `for…of`, async sequences, `Unknown`. Needs parts 15, 17 and 18 in `Program`. | Tsumo, without files |
| 7 | the reader, links, native C# files, the command. Needs parts 13 and 14 in the compiler. | a program that reads files with `"System.IO"` |
| 8 | the compiler compiled by itself, `dotnet tool`, the libraries `node:` and `js:` for .NET | the compiler builds itself, and the assembly is the same byte for byte as the one that its JavaScript form builds |

- Slice 7 does not depend on 2 to 6. Its reader can be built beside them.
- The backend for JavaScript has about 11,600 lines in `src`. This one is expected to have 13,000 to 15,000 with `metadata`, the runtime about 3,000 lines of C#, and the reader about 2,000. These are estimates.

## 4. The old contents of this repository

The repository contains the C# target of the old compiler: 585 files in `src`, `test`, `scripts`, `tools` and the root. Nothing of it is used. The first commit of slice 1 removes it together with `package.json`, `tsconfig*.json`, `README.md` and the rules in `AGENTS.md` that describe it, and adds the new ones. The history keeps it.
