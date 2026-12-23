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

- **A module is a namespace.** `import { File } from "System.IO"` takes the type `System.IO.File`. A namespace can be spread over several assemblies, and a package can add types to it. They are one module. If two assemblies of the project define a type with the same full name, this name is left out with the names of both, and nothing is chosen.
- A namespace that no assembly has is unknown, with the nearest one in the message.
- **Identity.** NuGet selects one version of each package for a project, and a .NET program can load only one version of an assembly. So a name has one meaning in the whole program. Two Tsonic packages that need different versions get the one that NuGet selects for the project. If that is impossible, NuGet reports it. The instance of all described modules is the set of selected packages.
- **The id** of a type is the assembly that defines it, namespace, name and number of type parameters. The id of a member adds its name and .NET signature. If the assembly that the project refers to only forwards the type, the link keeps both: the one that forwards, which stands in our assembly, and the one that defines.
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
| `struct` whose fields are all public and have a form, such as `Vector3` and `ValueTuple` | a value with these fields | the same |
| any other `struct`, such as `DateTime`, `Guid`, `KeyValuePair` | an opaque value, see below | the same |
| delegate as an input | a function type | |
| `T[]` | `Slice<T>`, copied; `owned<T[]>`, given away; or a handle `T_Array` | a handle, with `toList()` |
| `ReadOnlySpan<T>`, `Span<T>` | `Slice<T>`, `mut<Slice<T>>` without a copy, section 5 | a loan, section 5 |
| `ref`, `in`, `out` | `mut<T>`, `T`, part of the result; section 5 | |
| `Task`, `Task<T>`, `ValueTask`, `ValueTask<T>` | left out until `protocol` exists | the same |
| `IAsyncEnumerable<T>` | | left out, [part 4](04-tasks-and-threads.md), section 5 |
| `IEnumerable<T>` | a handle, or a list that is copied | a handle, section 8 |
| `decimal`, `Half`, `Int128` | an opaque value with its operators | the same |
| pointer, `dynamic`, `ref struct` other than the spans | left out | left out |

**Opaque values.** `struct` does not mean that a copy is independent. A `struct` can have a private list, and then both copies change the same one. It can also be one number that stands for something that belongs to a thread or has to be given back. No metadata of .NET says which it is, and a missing reference in its fields proves nothing. So for a `struct` with hidden fields:

- It can be copied, as .NET does, and nothing is claimed about the copy. The rules of a handle hold: no loan of its inside, no result of a call is kept as known, two names may be one thing. It has no `===` unless it has this operator itself.
- It is not `Sendable` and not `Shareable`.
- A method that .NET marks as `readonly` takes the value for reading, any other one for change.
- If it has `Dispose`, this is an ordinary method, as for a handle.
- Its contents stay in it through every copy, in lists and as a type argument ([part 1](01-values.md), section 2).

Of the 429 public structs of .NET 11, 47 have only public fields. Of the other 382, 190 have no reference in a field. An earlier version of this design took those for independent values, which was wrong. An `enum` and a `struct` with public fields are values, because everything in them is visible: whoever has one can take it apart into numbers and make it again.

**Members:** a property is a method that reads and an overload that writes; an indexer is `get` and `set`; an event takes a function and gives a handle with `remove()`; an extension method is a function with its receiver as the first input; optional inputs are overloads; `params` is one overload with a list and those with 0 to 3 values; a base class gives its members and `asBase()`.

**Left out, always with a reason:** what has `RequiresDynamicCode`, `RequiresUnreferencedCode` or `RequiresAssemblyFiles` (415, 746 and 7 methods of .NET itself); types that must be derived from; default members of interfaces that a program would have to call without the type.

**Generics.** A generic method is called with the closed types of the program. As a class of the program is a .NET value type, `List_1<Point>` of .NET holds our `Point` without a conversion. The rule of part 14, section 5 for `T` stays: no owner, no loan, no duty.

## 5. Facts

| Fact | From |
| --- | --- |
| `category` | class, interface, delegate, `struct` with hidden fields: `handle`. `enum`, `struct` with public fields only: `value`. |
| `requires` | `nothing` only by the rules below. Otherwise there is no statement, and the operation is left out. |
| `escapes` | the rules for references of C# 11 and later, see below |
| `writes` | `ref`: contents and replace. `out`: replace after success. `in`: none. |
| `fails` | yes. .NET does not say it. |
| `ends` | no, if `DoesNotReturn` |
| `accepts` | `native` |
| `calls` | the careful values: a function that is passed can be called at once and later, often, on any thread, and overlapping. .NET says nothing better. What this forbids is in [part 8](08-shared-compiler.md), A9. |
| `sendable`, `shareable` | no for everything with the category `handle`. For a value they follow from its visible fields. |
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

Three questions are asked one after the other. An answer to one of them says nothing about the others.

**1. Is the call safe for the memory?** (`requires`)

- Read are the mark of the module that **defines** the member, then the attribute at the member itself and, for a property or an event, at the accessor that is called. The attribute is compared by its full identity and not by its short name.
- In a module with version 2 of the rules: a member without `RequiresUnsafe` requires nothing. One with it is left out.
- **In a module without the rules, or with a version that is not known, nothing is proved**, also not for a function with ordinary inputs, because a number can be an address. What has a reference, a span, a pointer, `nint` or `nuint` is left out in any case. The rest needs somebody who vouches for it: a contract that the project trusts.

| | Public methods |
| --- | ---: |
| in the 9 modules with the rules (`File`, `Stream`, `StringBuilder`, `DateTime`, `Task`) | 25,417 |
| in the others (`Console`, `List<T>`, `Dictionary`, `HttpClient`, `Regex`, `JsonDocument`, `Process`, `Socket`) | 24,057 |

So without such a contract a program cannot call `Console.WriteLine`. Who states it is open ([part 8](08-shared-compiler.md), A11). Until then these functions are left out with the reason "the library does not say whether this is safe", and a C# file with a `rules.json` can call them.

**2. Where can a loan go?** (`escapes`)

- A result with a loan (`ref`, `Span<T>`, another `ref struct` with a form) can come from: each input that is a reference and not `scoped`; **each input that is a span by value** and not `scoped`; a receiver that is a span; the receiver of a `struct` as a reference only with `UnscopedRef`. `text.AsSpan().Slice(2)` is the usual case: no `ref` anywhere, and the result has the origin of the receiver. All of them are origins in the text.
- This holds for modules with `RefSafetyRules` version 11. For others every input that is a reference or a span is an origin.
- If no input can be the origin, the result refers to something in the library. It is left out. The same for a loan of the inside of a handle.
- If a call could store a loan in another input, the operation is left out: an input `ref` or a changing receiver of the type `ref struct`, together with another input that has a loan.

**3. Who else can use the place at the same time?** C# allows two spans for change of the same array. So nothing about this comes from .NET. The checker sees `mut<Slice<T>>` as the only access for the time of the loan, on our side of the call. A loan for change as a result has its origin for change, so a second one cannot exist while it lives.

`Encoding.GetBytes(ReadOnlySpan<char>, Span<byte>)`, `Stream.Read(Span<byte>)` and `RandomNumberGenerator.Fill(Span<byte>)` become possible without a copy.

## 6. Calls

- A call is one instruction with the exact method. IL names the method with its signature, so nothing is selected again.
- **A method that is missing is no error for the native compiler.** It prints a line, builds the program, and the program fails when the method that contains the call runs. This was tried. So `selection/links` checks every id of `Program` against the table, and the table is made from the same files that the project uses. The project compares the digests again before the native compiler runs ([part 5](05-output.md), section 5).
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
- **Order** (accepted for part 13 of the compiler): `dotnet build` of the user's project, then `tsonic-cil build`, then `dotnet publish out/cil`. The first step compiles the C# files to an assembly, and the reader compares each declaration with it: number and types of the inputs, the result, absence. A difference is CIL04 at the declaration. It takes the place of `dotnet restore`, and only projects with C# files need it. `dotnet publish` may compile the files again. Then the digest shows whether it is the same assembly. Also a change of a body alone needs a new `tsonic-cil build`, because `rules.json` speaks about the body.
- **Reason.** Without the compiled assembly the backend would have to believe the declaration, and an error would appear when the program runs, as section 6 says. Reading C# source would need a C# compiler.
- The C# code never refers to Tsonic. It gets functions as delegates and lists as `ReadOnlySpan<T>`.
- `render.rules.json` states facts for these functions, as part 14 says.
- **Files for .NET**, such as `markdown.cil.ts`, are chosen by the command and checked against `markdown.ts` by the compiler. The backend sees one module with its logical path and does not know that there was a choice. The debug file names the file that was really used.

## 8. Loops over a library

`for…of` takes an `Indexed`, a `Sequence`, a `Map`, a `Set` or a text. Of the 121 public classes and interfaces of .NET 11 that can be enumerated, 23 have an index. The other 98, such as `Dictionary`, `HashSet`, and the result of `File.ReadLines`, have only `GetEnumerator`.

**With an index.** `Count` and the indexer are described as what they are. The indexer returns a value and gives no loan of the inside of the list. In a loop, this value is put into a slot of the round, and `item` is a loan of this slot, for one round. Such a class never supplies `Indexed<T>`, because `at` promises a loan that lives as long as the source. So it can stand in a `for…of`, and it cannot be passed to a function that asks for an `Indexed<T>`.

**With `GetEnumerator`.** The form is agreed: the method keeps its name and gives a `Sequence<T>`.

    for (const line of File.ReadLines(path).GetEnumerator()) { … }

The method is **left out until its protocol is defined** in the shared design. What has to be said there, with the answers of .NET:

| | .NET |
| --- | --- |
| making it | `GetEnumerator()` can fail. Then there is nothing to close. |
| a step | `MoveNext()`, then `Current`. Both can fail. Then `Dispose()` runs. |
| the end | `MoveNext()` gives false. `Dispose()` runs as part of this step, because our loop does not close a sequence that has ended. |
| leaving early | `Dispose()` |
| two errors | the one of `Dispose()` takes the place of the one before |
| `Dispose` | once in all cases, and on this thread. It does not wait. |

`IAsyncEnumerable<T>` has a `DisposeAsync()` that can wait. It stays out.

## 9. `Unknown`

A value with one `object`. No place in it says what it is; the object does.

| Written | .NET | |
| --- | --- | --- |
| `asString()` | a test for `string` | with the check for half pairs |
| `asBoolean()` | a test for `bool` | |
| `asNumber<N>()` | a test for each of the ten number types of the language, then whether the number fits `N` exactly | `decimal`, `Half`, `char` and an `enum` are values of the library and give `null` |
| `isAbsent()` | the reference is null | |
| `Unknown.from(x)` | a text as it is; a handle only if its class is `Shareable`, which .NET says of none ([part 8](08-shared-compiler.md), A9); a number and a truth value in an object of .NET, 24 bytes | the same as in C# |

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
| `stateFact` | reader | `category` for each class, by section 4; `ends`, `accepts`, `escapes`, `provided`, `open`, `sendable`, `shareable`, `keeps` as in section 5. `fails` is not stated, so it is yes. |
| `stateCondition` | reader | for a generic `struct` with public fields of the type `T`, such as `ValueTuple` |
| `stateWrites` | reader | `ref`, `out` |
| `stateCalls` | nobody for libraries | the careful values hold. A `rules.json` of a C# file can state better ones. |
| `stateRequires`, `stateThread` | reader | `nothing` where section 5 allows it; `any`. An operation without `requires` is not declared but left out. |
| `stateContains` | reader | for each handle: its type parameters, or `nothing` |
| `stateRelease`, `stateUses` | nobody | .NET has no owners in the sense of part 14. For `T` the careful values hold. |
| `stateText`, `stateNumber`, `stateTruth` | nobody for libraries | .NET has `enum` for this, which is a class with constants |
| `stateSupplies` | reader | the method for each requirement, from the table of implemented methods of the class |
| `stateNote` | reader | the first sentence of the XML documentation, if the file is there |

**The backend** gets ids in `Program` and its own table of links. Before anything is written, `selection/links` checks: one link for each id, with the assembly that defines it, the one that forwards it and the exact member; the same instance and content; and closed types that .NET can take for this method. `Program` also names the suppliers of interfaces and the conversions that copy.

**Asynchronous functions** are left out with their reason until part 9 has the fact `protocol`.

**Ambient modules.** A namespace can be ambient like every module. The reader gets the names that nothing else explains and declares those that the namespace has. A limit follows from rule M5 of part 16, which forbids an ambient module with a name of the language: `"System"` has a type `Index`, `"System.Threading"` a `Mutex`, and `"System.Threading.Tasks"` a `Task`. These three can never be ambient. A small module of the project can pass on what is wanted: `export { Console, DateTime } from "System"`.
