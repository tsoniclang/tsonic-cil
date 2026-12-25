# High-level design

## 1. Task

The backend turns a checked `Program` of the shared compiler into a program for .NET, which NativeAOT compiles to native code.

| | |
| --- | --- |
| Input | `Program` ([part 0](https://github.com/tsoniclang/tsonic/blob/main/spec/current/lld/00-core-and-program.md) of the specification), which is closed: no open type, no choice of an overload, no question about ownership is left |
| Output | an assembly with its debug file, a project file, the runtime assembly, a manifest |
| .NET | 11 and later. SDK 11.0.100 is the first one that is supported. |
| Platforms | Linux x64 is tested first. Others need no change in the design, and are refused until their tests run. |

**First condition: native first.** The backend uses the types, the memory, the scheduling, the threads, the errors and the calls of the platform. Nothing stands above native correctness and performance. It does not imitate JavaScript, Node or another target. Where the platforms differ and the specification does not fix the result, the result of this platform is right, and a program must not rely on it. A form of our own exists only where the platform cannot give what the specification fixes, or for a technical reason that section 3 names.

The packages behind `node:` and `js:` supply the [common library contracts](https://github.com/tsoniclang/tsonic/blob/main/spec/current/lld/16-our-libraries.md). They implement the specified Node and JavaScript results using .NET facilities. The backend and its runtime have no special knowledge of these packages. The [library notes](../node.md) identify candidate .NET calls and the differences to test.

**Second condition: the tools of the platform build.** It is that of the [specification](https://github.com/tsoniclang/tsonic/blob/main/spec/current/HLD.md#second-condition-the-tools-of-the-platform-build). For this backend the tools are `dotnet` and NativeAOT.

What follows from native first here:

1. **Compared with C#.** For each form there is a program that a good C# programmer writes by hand. Ours must not take more time or memory than that one. Where it does, the text says so.
2. **Values stay values.** A class is a value type, a small array stands in its place, a loan is a managed reference. An object is made only where the program itself needs one: a `@reference` class, a list, a map, a `Shared`, a function that leaves its frame, a task that really waits.
3. **.NET never decides about ownership.** The collector gives memory back. It decides no release.
4. **One form for one closed type** in the whole program. No conversion at a call between functions of the program.
5. **A static program.** No reflection, no `dynamic`, no code that is made at run time.

The backend decides how a value looks and how an operation is written. It never decides whether a program is right, when something is released, or whether something is copied, moved or lent. It knows no library.

The language, its rules and the shared compiler are described only in [`tsonic/spec/current`](https://github.com/tsoniclang/tsonic/tree/main/spec/current). "Part 14 of the specification" is a file there. "Part 4" alone is a part of this design.

## 2. From Program to the native program

    Program -> selection -> layout -> emit -> tree -> printer -> assembly, debug file
                                                                 -> dotnet publish -> native program

| Step | Folder | Gives | Part |
| --- | --- | --- | --- |
| choose what is emitted, compare the links with the signatures | `src/selection` | names, links, refusals | [1](lld/01-output.md) |
| find the form of each type, loan, function and result | `src/layout` | `Layout`, which answers for each closed type | [2](lld/02-values.md), [3](lld/03-loans-and-releases.md) |
| translate the operations of each body | `src/emit` | instructions in the tree | [3](lld/03-loans-and-releases.md), [4](lld/04-functions.md), [5](lld/05-tasks-and-threads.md) |
| IL as data | `src/tree` | `Tree` | [1](lld/01-output.md) |
| write the file format | `src/printer`, `metadata` | bytes | [1](lld/01-output.md) |
| order of these steps, project file, start | `src/project` | the files of a build | [1](lld/01-output.md) |
| what the output calls | `src/runtime` | the catalog, and the runtime in C# | [1](lld/01-output.md) |
| describe .NET libraries for the checker | `libraries` | descriptions, facts, links | [6](lld/06-libraries.md) |
| the command `tsonic-cil` | `command` | the target for the shared command line | [7](lld/07-command.md) |
| proof | `test` | | [8](lld/08-tests.md) |

In a build, selection resolves assembly and method references before layout chooses their IL representations. The import order is a separate constraint. The seven folders of `src` and their import order are those of every target (section 9 of the [HLD](https://github.com/tsoniclang/tsonic/blob/main/spec/current/HLD.md) of the compiler). `metadata` exists only here: the printer writes assemblies, the reader of libraries reads them, and neither may import the other.

**Example.**

    class Pixel { red: int32; constructor(red: int32) { this.red = red; } }
    function tick(p: mut<Pixel>): void { p.red += 1; }

The class becomes a value type with one field, the loan for change a managed reference, the function a static method:

    .class public sealed value main/Pixel { .field public int32 red }
    .method public static void tick(valuetype Pixel& p) {
        ldarg.0   ldarg.0   ldfld int32 Pixel::red   ldc.i4.1   add   stfld int32 Pixel::red   ret
    }

In C# this is `static void tick(ref Pixel p) => p.red += 1;`.

## 3. Native forms

| Subject | Form | Reason | Part |
| --- | --- | --- | --- |
| output | an assembly with its debug file, written directly, no IL text and no C# | IL text needs `ilasm` from NuGet in each build and more time (O1 to O3). C# cannot express three things that the compiler has proved. | [1](lld/01-output.md) |
| generic functions | one method for each closed instance | .NET shares one body only for classes, and a shared body takes twice the time (F2). Static arguments and type constructors have no .NET generic. | [4](lld/04-functions.md) |
| class | value type; `@reference` class: sealed class | the language gives a class one owner, so it needs no object | [2](lld/02-values.md) |
| record | one value type for each closed record type | the same | [2](lld/02-values.md) |
| `string` | `string` of .NET | what every library takes | [2](lld/02-values.md) |
| `T \| null` | null reference where `T` always has one, else `Nullable<T>` | the native compiler knows `Nullable` (V1), and libraries use it | [2](lld/02-values.md) |
| fixed array | in place up to 4 KB with `InlineArray`, else one block | A1 to A7, V9 | [2](lld/02-values.md) |
| loan | managed reference; `Span<T>` and `ReadOnlySpan<T>` for slices | they are the loans of .NET | [3](lld/03-loans-and-releases.md) |
| release on a failure | `fault` and `finally` regions | cost nothing measurable (E5 to E7) | [3](lld/03-loans-and-releases.md) |
| result over 16 bytes | written to an address that the caller gives | no second copy (F11, F12, A1 to A7) | [4](lld/04-functions.md) |
| error | a .NET exception | the way without a failure is faster than results (E1), and errors of libraries are exceptions already | [4](lld/04-functions.md) |
| the release of a type that can contain itself | a loop with a list of pending work, never nested calls | A chain of any length can be released (part 0 of the specification, section 5). Calls end the native stack at some depth, and no program can catch that (E11). The loop takes up to 1.6 times the time of calls (E9 to E12). | [3](lld/03-loans-and-releases.md#9-deep-structures) |
| `await` of something finished | the body goes on at once | what .NET does | [5](lld/05-tasks-and-threads.md) |
| `Atomic`, `Mutex` | `Interlocked`, `System.Threading.Lock` | | [2](lld/02-values.md) |
| library call | one instruction with the exact method, no wrapper | IL names the method with its signature | [6](lld/06-libraries.md) |
| `struct` of a library | its own .NET type | a copy copies the bits, as in C# | [6](lld/06-libraries.md) |

**Forms of our own.** Each has a reason that the platform does not remove.

| Own form | Native type not used | Reason |
| --- | --- | --- |
| list as a block and a count in place | `List<T>` | A list has one owner, so an object around the block is not needed: 40 and not 72 bytes for a small list, and faster `add` (L1 to L4). `List<T>` gives no reference to an element, and a loan of an element is one. |
| map and set as entries in order | `Dictionary`, `HashSet`, `OrderedDictionary` | The specification fixes the order of insertion (part 18, section 3). `Dictionary` does not keep it after a removal, and `OrderedDictionary` moves all later entries at a removal. The first two give no loan of a value. |
| function value as captures and an object with the code | delegate | A loan of captures in the frame needs no object (F8), a release needs the captures, and up to three bodies are inlined (F5). A delegate is used where a library asks for one. |
| interface value as value and object with the code | .NET interface | A value type behind a .NET interface becomes an object at each conversion (F15), and a lent value would be a copy. |
| stored loan as object, distance, length | `Memory<T>` | A managed reference can be only on the stack. `Memory<T>` does the same for arrays only. |
| counted `Shared` | an ordinary object | The value is released with its last owner, at once and in order (`RESOURCES.md` of the specification). The collector gives no such moment. No count is written if nobody can notice it. |
| body that waits with its own object | `async` of .NET, `Task<T>` | A task can be closed at the place where it waits, with its releases in order, and a sequence gives items (parts 9 and 15 of the specification). A task of .NET can do neither. Also faster (T1 to T6). |
| loop of a thread | `SynchronizationContext`, thread pool | A task stays on its thread (part 9 of the specification, section 6). The pool gives none. |
| numbers as text | `ToString()` | Part 18 of the specification, section 1, fixes the text, also for constants that the compiler computes. The digits are those of .NET, only the notation differs (K16). |
| order, trimming, upper and lower of texts | `CompareOrdinal`, `Trim`, `ToUpperInvariant` | Part 18 of the specification fixes the results. .NET orders by units and has only simple case mapping (K16). |
| engine for `/…/` | `System.Text.RegularExpressions` | Part 19 of the specification fixes what matches, on every target. The class of .NET differs in case, classes of characters and references back. Whoever wants the class of .NET imports it. |

## 4. What the platform does not give

| Difference | What we do | Owner |
| --- | --- | --- |
| .NET does not check loans | nothing at run time. The compiler has proved them. | `Program` |
| a managed reference cannot stand in an object, and .NET does not say in which object it points | loans that will be stored have another form from their origin on | `layout/loan-stored` |
| .NET has no release at a fixed time | every release is written, for normal ways and for failures | `emit/release`, `emit/cases` |
| integers wrap without a sign, `/` fails for the smallest value and −1, a shift takes the count modulo the width | a test before the operation where the compiler says that it can fail | `emit/number` |
| a conversion of a float outside of the range has no defined result | a test of the range | `emit/number` |
| the exception of .NET for an index or a divisor has no place in the source | our own test and our own error with the place | `emit/fault` |
| an error of a library is an exception of any class | the filter of a handler reads its text at the throw and makes a `Fault` | `emit/protect`, runtime `Fault` |
| a method that is missing is no error for the native compiler (K10) | the links are compared with the assemblies before anything is written | `selection/links` |
| `dotnet publish` can find another version of a library | the digests are compared again | `project/project-file` |
| the stack is limited and an overflow ends the process | releases, texts, patterns: loops where the depth depends on data | `emit/release`, runtime |
| the culture of the computer changes texts of numbers and case | functions without a culture, and `InvariantGlobalization` | `project/project-file`, runtime |
| half of a surrogate pair in a text from a library | the operation fails. Only in the text of an error of a library it becomes U+FFFD (part 18 of the specification, section 1). | `emit/convert` |
| .NET does not say on which thread a task ends | the result goes to the loop of the thread that waits | runtime `Loop`, `LibraryTask` |
| a `Lock` can be taken twice by one thread | a test for the same thread before it, only where the compiler could not prove that the lock is free | `emit/shared` |

## 5. Limits and refusals

What the backend cannot translate ends with a code, a message and the place in the source. An internal error is a defect of the compiler and never the answer to a correct program. No file is written after a refusal.

| Code | When | Owner |
| --- | --- | --- |
| `CIL_LINK` | an external function has no link or two, its link does not fit the closed signature, or the C# file does not have the declared function | `selection/links`, `libraries/native` |
| `CIL_EXPORT` | a function for callers in C# has an input or a result that has no form there | `selection/exports` |
| `CIL_LIMIT` | a value has 64 KB or more, or can become as large and its size is not known; a loan would have to be stored, and the object in which it points is not known | `layout/size`, `layout/loan-stored` |
| `CIL_VERSION` | the SDK or the platform is not supported, two versions of one assembly are needed, or an assembly has a name of ours (`Tsonic.Program`). A .NET program can load only one of each name. | `command/describe`, `libraries/find` |
| `CIL_UNSUPPORTED` | the feature is not written yet. The message names it. | `selection/diagnostic` |

**Limits of .NET that a program can meet when it runs.** A list, an array or the entries of a map have at most 2,147,483,591 elements, and a text about 1,073,741,791 units. A program that needs more ends as with every lack of memory. So does a recursion that is too deep. Neither is an error that a program can catch.

**Not offered here.** A caller in C# before the slice for it. Classes of a program that derive from a class of a library: never. Functions of the program as inputs of a library of .NET, because it can call them on any thread: until the shared compiler supports that ([part 6](lld/06-libraries.md)). `IAsyncEnumerable<T>`: its `DisposeAsync` can wait, and closing here ends at once.

## 6. State

The design describes the finished backend. This table lists what the implementation supports. [Remaining corrections](../work.md#2-corrections-of-the-code) include the refusal paths of section 5 and validation of manual links.

| Part of the specification | Built | Not built |
| --- | --- | --- |
| 0 core, 2 functions | bodies with one result, branches, loops, moves, copies of bits, loans as references; places of slots, fields and constants; numbers with their checks | every other operation, see the table in [part 4](lld/04-functions.md), section 2 |
| 3 classes, ownership | classes as value types, `ref struct` and `@reference` classes, constructors, methods, fields | releases, hooks, conditional owners, copies with a helper |
| 4 unions and fixed arrays | | everything |
| 5 generics, interfaces | closed instances | interface values |
| 6 closures | | everything |
| 7 evaluation | scalar constants of modules | constants with parts, texts and arrays as data |
| 8 failure | failures of the language end the program with a text and a place | `throw`, `try`, `catch`, `finally`, errors of libraries |
| 9 concurrency, 15 loops and async | | tasks, sequences, async sequences, the loop, an entry that waits, `Shared`, `Weak`, `Atomic`, `Mutex` |
| 11 interface, 13 modules, 14 descriptions | links written by hand | the reader of assemblies, C# files, exports |
| 16 libraries of ours | | libraries of their own for this platform, which cover `node:` and `js:` |
| 17 arrays | | lists, slices, `split`, `exchange` |
| 18 text and maps | texts as values, `===`, constants | every other operation of a text, positions, maps, sets |
| 19 regular expressions | | everything |
| 20 records and patterns | | everything |
| 21 command line | | the command |
| 22 `ast`, 23 `code` | nothing reaches a target from `ast`. A function made by `code` is an ordinary instance. | its name in the output is not tested |

| Around it | Built | Not built |
| --- | --- | --- |
| output | assembly, debug file, project file, both checked for the size of values | `CheckLibraries`, the manifest as a file |
| runtime | errors with a text, numbers with checks, start | everything else |
| tests | structure, printer, layout, shared cases with the JIT | native programs in the suite, the runtime for itself, libraries, command |

**Package interface for manual links.** A JavaScript caller starts with `createOptions(name)`. Each `referAssembly(options, name, major, high, low)` supplies an assembly name, its major version and the two halves of the public key token, both zero for an unsigned assembly. Each `linkFunction(options, id, assembly, space, type, method)` maps an external id to a static method. `emitCil(program, options)` returns either the project with assembly and debug bytes, project text and exports, or a diagnostic. The caller supplies the project name in this interface. The finished command uses the fixed assembly identity and the checked links of [part 6](lld/06-libraries.md#7-links-and-calls).

The order of the work is in [`docs/work.md`](../work.md).
