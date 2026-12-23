# 6. Libraries

[Index](README.md) · [Output](05-output.md) · [What the shared compiler needs](08-shared-compiler.md)

How the target answers `find` and `describe` of part 14 of the compiler, and how a call of a library is written. No rule in this part names a library.

## 1. Files

| File in `libraries` | Owns | Excludes |
| --- | --- | --- |
| assets *(not written yet)* | which packages and assemblies the project has, from `obj/project.assets.json`, which `dotnet restore` writes | choosing versions, which NuGet does |
| find *(not written yet)* | from a name to the assemblies that have types in it | |
| assembly *(not written yet)* | the public types of one assembly, and types that are forwarded to another one | the format, which is in `metadata` |
| home *(not written yet)* | module, name and id of a type and a member | |
| absence *(not written yet)* | nullability | |
| safety *(not written yet)* | unsafe code, where a loan goes, NativeAOT, platforms | |
| form *(not written yet)* | the Tsonic form of a .NET type as an input and as a result | |
| member *(not written yet)* | which forms a member has | |
| describe *(not written yet)* | the answer, with the omissions | the rules of the checker |
| link *(not written yet)* | the row for the backend | |
| native *(not written yet)* | the assembly of the C# files of the project | |

| File in `src` | Owns |
| --- | --- |
| selection/links *(not written yet)* | the table of links and its check against the ids in `Program` |
| emit/library *(not written yet)* | a call with its conversions |
| emit/bridge *(not written yet)* | a class of the program as an interface of a library |

## 2. Reading

The reader opens the files of the assemblies and reads their tables. It loads and runs nothing.

| .NET 11 reference assemblies | |
| --- | ---: |
| 176 files, 4,027 public types in 145 namespaces, list of all names | 6 ms |
| signatures and attributes of all 49,474 public methods | 31 ms |
| memory | 25 MB |

So there is no cache. Measured with the metadata library of .NET. The reader itself is written in Tsonic on `metadata`, so that it runs on Node now and in the native compiler later.

**Which assemblies:** the reference assemblies of the SDK, and for each package the file that NuGet has selected for compiling. `dotnet restore` has to run before.

## 3. Names

- **A module is a namespace.** `import { File } from "System.IO"` takes the type `System.IO.File`. A namespace can be spread over several assemblies, and a package can add types to it. They are one module.
- A namespace that no assembly has is unknown, with the nearest one in the message.
- **Identity.** NuGet selects one version of each package for a project, and a .NET program can load only one version of an assembly. So a name has one meaning in the whole program. Two Tsonic packages that need different versions get the one that NuGet selects for the project. If that is impossible, NuGet reports it. The instance of all described modules is the set of selected packages.
- **The id** of a type is assembly, namespace, name and number of type parameters. The id of a member adds its name and .NET signature.
- Nested types are `Outer_Inner`. `Comparer` and `Comparer<T>` are `Comparer` and `Comparer_1`.

## 4. Forms

| .NET | As an input | As a result |
| --- | --- | --- |
| `int`, `long`, `byte`, `float` and so on, `bool` | the number type of the same width | the same |
| `nint`, `nuint` | `int64`, `uint64`, on platforms with 64 bits. Refused where .NET says that the function is unsafe. | the same |
| `char` | `uint16` | `uint16` |
| `string` | `string` | `string`, section 6 |
| class, interface, delegate that is held | a handle | a handle |
| `T?` | `T \| null` | `T \| null` |
| no statement about null | `T \| null` | `T \| null` |
| `object` | `Unknown` | `Unknown` |
| `enum` | a class with constants, a value | the same |
| `[Flags] enum` | the same with `with` and `has` | the same |
| `struct` without references, such as `DateTime` | a value that can be copied, without visible fields | the same |
| `struct` with references | the same if it is no `ref struct`. It is not sendable. | the same |
| delegate as an input | a function type | |
| `T[]` | `Slice<T>`, copied; `owned<T[]>`, given away; or a handle `T_Array` | a handle, with `toList()` |
| `ReadOnlySpan<T>`, `Span<T>` | `Slice<T>`, `mut<Slice<T>>` without a copy, section 5 | a loan, section 5 |
| `ref`, `in`, `out` | `mut<T>`, `T`, part of the result; section 5 | |
| `Task`, `Task<T>`, `ValueTask`, `ValueTask<T>` | `owned<Task<T>>` | `Task<T>` |
| `IAsyncEnumerable<T>` | | `AsyncSequence<T>` |
| `IEnumerable<T>` | a handle, or a list that is copied | a handle. How a loop goes through it is open: section 8. |
| tuple | a class with the names that the library gives | the same |
| `decimal`, `Guid`, `Half`, `Int128` | a value like `DateTime`, with its operators | the same |
| pointer, `dynamic`, `ref struct` other than the spans | left out | left out |

**Members:** a property is a method that reads and an overload that writes; an indexer is `get` and `set`; an event takes a function and gives a handle with `remove()`; an extension method is a function with its receiver as the first input; optional inputs are overloads; `params` is one overload with a list and those with 0 to 3 values; a base class gives its members and `asBase()`.

**Left out, always with a reason:** what has `RequiresDynamicCode`, `RequiresUnreferencedCode` or `RequiresAssemblyFiles` (415, 746 and 7 methods of .NET itself); types that must be derived from; default members of interfaces that a program would have to call without the type.

**Generics.** A generic method is called with the closed types of the program. As a class of the program is a .NET value type, `List_1<Point>` of .NET holds our `Point` without a conversion. The rule of part 14, section 5 for `T` stays: no owner, no loan, no duty.

## 5. Facts

| Fact | From |
| --- | --- |
| `category` | class, interface, delegate: `handle`. `struct` and `enum`: `value`. |
| `requires` | the attribute `RequiresUnsafe`, see below |
| `escapes` | the rules for references of C# 11 and later, see below |
| `writes` | `ref`: contents and replace. `out`: replace after success. `in`: none. |
| `fails` | yes. .NET does not say it. |
| `ends` | no, if `DoesNotReturn` |
| `accepts` | `native` |
| `calls` | the careful values: a function that is passed can be called at once and later, often, on any thread, and overlapping. .NET says nothing better. What this forbids is in [part 8](08-shared-compiler.md), A9. |
| `sendable`, `shareable` | no for every class. Yes for an `enum` and for a `struct` that has no reference in any field. The reference assemblies keep enough of the private fields to see that. |
| `thread` | any. .NET has no thread that a call must come from, except for libraries for windows, which are left to their author. |
| `keeps` | yes, except for `ref struct` and references |
| `contains` | the type parameters, for a generic class |

**Unsafe functions and loans.** .NET 11 has an attribute that says which functions a caller has to check himself, and a mark on each module that follows these rules (`MemorySafetyRules`, version 2).

| Public methods of .NET 11 | |
| --- | ---: |
| all | 49,474 |
| with a reference or a span, not marked as unsafe | 3,294 |
| of these, in one of the 9 modules that follow the rules | 2,257 |
| with a reference or a span, marked as unsafe, such as `MemoryMarshal.CreateSpan` | 83 |
| **with ordinary inputs only, marked as unsafe**, such as `Marshal.PtrToStringUni(nint)` | 239 |

So this backend proposes for the row ".NET" of part 14, section 6:

1. In a module that follows the rules, `requires` is `nothing` for every function without the attribute, also with a reference or a span. A function with the attribute is left out.
2. In every other module, the rule of today: a function with a reference, a span or a pointer is left out. And one with `nint` or `nuint` as well, because the last row shows that a number can be an address.
3. **Where a loan goes** is defined by C#: a returned reference can depend on every input that is a reference and is not `scoped`, on a receiver only with `UnscopedRef`, and a loan can go into another input only if that is a `ref` to a `ref struct`. The first is an origin in the text, the last leaves the function out.

`Encoding.GetBytes(ReadOnlySpan<char>, Span<byte>)`, `Stream.Read(Span<byte>)` and `RandomNumberGenerator.Fill(Span<byte>)` become possible without a copy.

## 6. Calls

- A call is one instruction with the exact method. IL names the method with its signature, so nothing is selected again.
- **A method that is missing is no error for the native compiler.** It prints a line, builds the program, and the program fails when the method that contains the call runs. This was tried. So `selection/links` checks every id of `Program` against the table, and the table is made from the same files that the project uses. The digest of each assembly is in the manifest, and the project compares it before the native compiler runs.
- **Errors** need nothing at the call ([part 3](03-functions.md), section 7).
- **A text from a library** can contain half of a pair. The language refuses that where the text comes in. The search for it reads the whole text with vector instructions: 0.06 ns for each unit, 3.6 ns for a text of 20.
- **A list as `T[]`:** a copy of the elements. With `move`, the block itself if it is full.
- **A list from a library** is copied, because the library can keep it.
- **A function for a library** is a delegate: one object, with the captures as its target. The delegate has the exact type that the library asks for. A function without captures is made once.
- **An interface of a library** that a class of the program implements: `emit/bridge` writes a sealed .NET class that holds the value and implements the interface with calls of our functions. One object for each conversion, as for a class in C#.

## 7. Native C# files

    src/text/render.ts      export declare function highlight(code: string, language: string): string;
    src/text/render.cs      namespace text;
                            public static class render {
                                public static string highlight(string code, string language) { … }
                            }

- The namespace is the folder and the class is the file, both as they are written. The function has the name of the declaration.
- **Proposed order:** `dotnet build` of the user's project, then `tsonic-cil build`, then `dotnet publish out/cil`. The first step compiles the C# files to an assembly, and the reader compares each declaration with it: number and types of the inputs, the result, absence. A difference is CIL04 at the declaration. It takes the place of `dotnet restore`, and only projects with C# files need it.
- **Reason.** Without the compiled assembly the backend would have to believe the declaration, and an error would appear when the program runs, as section 6 says. Reading C# source would need a C# compiler.
- The C# code never refers to Tsonic. It gets functions as delegates and lists as `ReadOnlySpan<T>`.
- `render.rules.json` states facts for these functions, as part 14 says.
- **Files for .NET**, such as `markdown.cil.ts`, are chosen by the command and checked against `markdown.ts` by the compiler. The backend sees one module with its logical path and does not know that there was a choice. The debug file names the file that was really used.

## 8. Loops over a library

`for…of` takes an `Indexed`, a `Sequence`, a `Map`, a `Set` or a text. Of the 121 public classes and interfaces of .NET 11 that can be enumerated, 23 have an index. The other 98, such as `Dictionary`, `HashSet`, and the result of `File.ReadLines`, have only `GetEnumerator`.

**Proposed** ([part 8](08-shared-compiler.md), A8): `GetEnumerator` is described with its own name and gives a `Sequence<T>`, and `GetAsyncEnumerator` an `AsyncSequence<T>`.

    for (const line of File.ReadLines(path).GetEnumerator()) { … }

- A step is `MoveNext` and `Current`. Closing is `Dispose`. An error of `MoveNext` is an error of the step.
- No name is invented, and `spelledMembers` finds it like every other member.
- A class with `IReadOnlyList<T>` or `IList<T>` can be an `Indexed<T>` as well: `count()` is `Count` and `at` is the indexer, which checks.

## 9. `Unknown`

A value with one `object`. No place in it says what it is; the object does.

| Written | .NET | |
| --- | --- | --- |
| `asString()` | a test for `string` | with the check for half pairs |
| `asBoolean()` | a test for `bool` | |
| `asNumber<N>()` | a test for each of the ten number types of the language, then whether the number fits `N` exactly | `decimal`, `Half`, `char` and an `enum` are values of the library and give `null` |
| `isAbsent()` | the reference is null | |
| `Unknown.from(x)` | a text and a handle as they are; a number and a truth value in an object of .NET, 24 bytes | the same as in C# |

A test for a text and then for an `int32` takes 1.4 ns.

## 10. The functions of the interface

Who uses each function of part 11 of the compiler, and what .NET puts in. `command` is the shared command line. The reader never calls the compiler: it returns rows, and `command` passes them on.

| Function | Who | What .NET gives |
| --- | --- | --- |
| `wantedModules`, `spelledMembers` | command | the reader gets all rows at once, with the names and the members. `spelledMembers` selects the members in `libraries/describe`. |
| `addForm`, `restrictModule`, `useAmbient`, `answerMissing` | command | nothing |
| `answerUnknown` | command, with the reason of `libraries/find` | "no assembly of this project has the namespace `System.Oi`. `System.IO` exists." |
| `describeModule` | reader | instance: the selection of assemblies, for example `net11.0#5f21…` ([part 8](08-shared-compiler.md), A4). Module and native name: the namespace. Content: the digest of the assemblies that have types in it. |
| `declareItem`, `declareMember` | reader | the id `System.Runtime!System.IO.File.ReadAllText(string)`, the native name, the text |
| `referTo` | reader | every type of another namespace in a signature |
| `passOn` | nobody | a namespace has each type once, also if an assembly forwards it. `libraries/assembly` follows this and uses the id of the place where the type is. |
| `omitItem`, `omittedInput` | reader | the reason of the table in part 14, section 7. Inputs with a form get their type, inputs of a type that can never be made get `never` ([part 8](08-shared-compiler.md), A2). |
| `nameItems`, `nameItem` | reader | for a file with a C# file beside it: each declaration gets the id of the method in the compiled assembly |
| `stateFact` | reader | `category` for each class; `ends`, `accepts`, `escapes`, `provided`, `open`, `sendable`, `shareable`, `keeps` as in section 5. `fails` is not stated, so it is yes. |
| `stateCondition` | reader | for a generic `struct` whose fields have the type `T` |
| `stateWrites` | reader | `ref`, `out` |
| `stateCalls` | nobody for libraries | the careful values hold. A `rules.json` of a C# file can state better ones. |
| `stateRequires`, `stateThread` | reader | `nothing` and `any` for each operation |
| `stateContains` | reader | for each handle: its type parameters, or `nothing` |
| `stateRelease`, `stateUses` | nobody | .NET has no owners in the sense of part 14. For `T` the careful values hold. |
| `stateText`, `stateNumber`, `stateTruth` | nobody for libraries | .NET has `enum` for this, which is a class with constants |
| `stateSupplies` | reader | the method for each requirement, from the table of implemented methods of the class |
| `stateNote` | reader | the first sentence of the XML documentation, if the file is there |

**The backend** gets ids in `Program` and its own table of links. Before anything is written, `selection/links` checks: one link for each id, the same instance and content, and closed types that .NET can take for this method. `Program` also names the suppliers of interfaces and the conversions that copy.

**Asynchronous functions** are left out with their reason until part 9 has the fact `protocol`.

**Ambient modules.** A namespace can be ambient like every module. The reader gets the names that nothing else explains and declares those that the namespace has. Two limits follow from rule M5 of part 16, which forbids an ambient module with a name of the language: `"System"` has a type `Index`, `"System.Threading"` a `Mutex`, and `"System.Threading.Tasks"` a `Task`. These three can never be ambient. A small module of the project can pass on what is wanted: `export { Console, DateTime } from "System"`.
