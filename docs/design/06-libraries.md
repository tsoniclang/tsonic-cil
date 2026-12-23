# 6. Libraries

[Index](README.md) · [Output](05-output.md) · [What the shared compiler needs](08-shared-compiler.md)

How the target answers `find` and `describe` of part 14 of the compiler, and how a call of a library is written. The rules for descriptions, facts and categories are in parts 11, 13 and 14 there. This part says only what .NET puts in.

No rule in this part names a library. The one exception is a list in `libraries/guarantees`: what the target itself states about the pinned framework (section 5).

## 1. Files

| File in `libraries` | Owns | Excludes |
| --- | --- | --- |
| assets *(not written yet)* | which packages and assemblies the project has, from `obj/project.assets.json`, which `dotnet restore` writes: for each one the file for compiling and the file that runs | choosing versions, which NuGet does |
| find *(not written yet)* | from a name to the assemblies that have types in it | |
| assembly *(not written yet)* | the public types of one assembly, and types that are forwarded to another one | the format, which is in `metadata` |
| home *(not written yet)* | module, name and id of a type and a member | |
| absence *(not written yet)* | nullability | |
| safety *(not written yet)* | which of the ways of section 5 holds for a member; where a loan goes, NativeAOT, platforms | |
| guarantees *(not written yet)* | what the target itself states about the pinned framework, by name | everything that metadata say |
| unchecked *(not written yet)* | whether an assembly without rules has unchecked code: its tables, the members that it uses, and the instructions that decide alone (section 11) | the list of names |
| verify *(not written yet)* | the types on the stack of one method body, instruction by instruction | whether one type can stand for another |
| assignable *(not written yet)* | whether a value of one .NET type can stand where another one is expected | |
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

**Two files of one library say different things.** A reference assembly has the signatures and the attributes for the caller. It does not have the private fields and the native imports. The assembly that runs has these, and in .NET 11 it does not have the marks for unsafe members: `Marshal` has 97 of them in the reference assembly and none in the other. So signatures and marks are read from the first file, and unchecked code is looked for in the second one.

## 3. Names

- **A module is a namespace.** `import { File } from "System.IO"` takes the type `System.IO.File`. A namespace can be spread over several assemblies, and a package can add types to it. They are one module. If two assemblies of the project define a type with the same full name, this name is left out with the names of both, and nothing is chosen.
- A namespace that no assembly has is unknown, with the nearest one in the message.
- **Identity.** NuGet selects one version of each package for a project, and a .NET program can load only one version of an assembly. So a name has one meaning in the whole program. Two Tsonic packages that need different versions get the one that NuGet selects for the project. If that is impossible, NuGet reports it. The instance of all described modules is the set of selected packages.
- **The id** of a type is the assembly that defines it, namespace, name and number of type parameters. The id of a member adds its name and .NET signature. If the assembly that the project refers to only forwards the type, the link keeps both: the one that forwards, which stands in our assembly, and the one that defines.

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
| any other `struct`, such as `CancellationToken`, `HashCode`, `DateTime` | a handle without `===`, see below | the same |
| delegate as an input | a function type | |
| `T[]` | `Slice<T>`, copied; `owned<T[]>`, given away; or a handle `T_Array` | a handle, with `toList()` |
| `ReadOnlySpan<T>`, `Span<T>` | `Slice<T>`, `mut<Slice<T>>` without a copy, section 5 | a loan, section 5 |
| `ref`, `in`, `out` | by part 14, section 7, where section 5 allows it | |
| `Task`, `Task<T>`, `ValueTask`, `ValueTask<T>` | left out until `protocol` exists | the same |
| `IAsyncEnumerable<T>` | | left out, [part 4](04-tasks-and-threads.md), section 5 |
| `IEnumerable<T>` | a handle, or a list that is copied | a handle, section 8 |
| `decimal`, `Half`, `Int128` | a handle without `===`, with its operators | the same |
| pointer, `dynamic`, `ref struct` other than the spans | left out | left out |

**A `struct` with hidden fields is a handle without `===`** (part 14, section 5). Its copies are not known to be independent, and `struct` is no evidence for it: it can have a private list or stand for something that belongs to a thread. A missing reference in its fields proves nothing either, because a number can stand for something too. So neither `value` nor `identity` is stated. This holds for `DateTime`, `Guid` and `decimal` too: a list of types that are said to be values would derive ownership from names.

    const a = source.Token;       // CancellationToken, a struct with a hidden reference
    const b = a;                  // allowed: two names
    source.Cancel();              // a.IsCancellationRequested() and b.IsCancellationRequested() are both true
    if (a === b) { … }            // refused: no `identity`
    if (a.Equals(b)) { … }        // allowed: a method of CancellationToken

What .NET adds to the rules for handles:

- Its form is its .NET type and not an object ([part 1](01-values.md), section 2). A copy copies the bits, as .NET does. Its contents stay in it in lists and as a type argument.
- A method that .NET does not mark as `readonly` can change the value in its place and takes the receiver by `mut`: `hash.Add(1)` with a `HashCode`.
- Its own comparison is described from its exact metadata: `Equals` with an input of the same type, and `op_Equality` under this name if there is no such `Equals`. `===` is not declared by a class in the language.

Of the 429 public structs of .NET 11, 382 are handles by this rule. The other 47 have only public fields and are values, as an `enum` is: everything in them is visible, so whoever has one can take it apart into numbers and make it again.

**Members** have the forms of part 14, section 7. For .NET: a receiver of an extension method is the first input; `params` is one overload with a list and those with 0 to 3 values.

**Left out, besides what part 14 names:** what has `RequiresDynamicCode`, `RequiresUnreferencedCode` or `RequiresAssemblyFiles` (415, 746 and 7 methods of .NET itself); default members of interfaces that a program would have to call without the type.

**Generics.** A generic method is called with the closed types of the program. As a class of the program is a .NET value type, `List_1<Point>` of .NET holds our `Point` without a conversion. What may be put in for `T` is in part 14, section 5.

## 5. Facts

| Fact | From |
| --- | --- |
| `category` | class, interface, delegate, `struct` with hidden fields: `handle`. `enum`, `struct` with public fields only: `value`. Never `owner` or `view`. |
| `identity` | `yes` for a class, an interface and a delegate. Not stated for a `struct`. |
| `copies` | never stated, because it is about an `owner`, and .NET has none |
| `requires` | `nothing` in the cases below. Otherwise the operation is left out with the reason. |
| `escapes` | the rules for references of C# 11 and later, see below |
| `writes` | `ref`: contents and replace. `out`: replace after success. `in`: none. |
| `fails` | yes. .NET does not say it. |
| `ends` | no, if `DoesNotReturn` |
| `accepts` | `native` |
| `calls` | the careful values, because .NET says nothing better. Part 14, section 9 does not support a function that can be called on another thread at first. **So until then no function of the program can be passed to .NET**, except to a C# file whose `rules.json` states that it is called on the same thread, one call at a time. |
| `sendable`, `shareable` | no for everything with the category `handle`. For a value they follow from its visible fields. |
| `thread` | any. .NET has no thread that a call must come from, except for libraries for windows, which are left to their author. |
| `keeps` | yes, except for `ref struct` and references |
| `contains` | the type parameters, for a generic class |

**Unsafe functions and loans.** .NET 11 has an attribute that says which functions a caller has to check, `RequiresUnsafe`, and a mark on each module that follows these rules, `MemorySafetyRules` with version 2.

| Public methods of .NET 11 | |
| --- | ---: |
| all | 49,474 |
| with a reference or a span, not marked as unsafe | 3,294 |
| of these, in one of the 9 modules that follow the rules | 2,257 |
| with a reference or a span, marked as unsafe, such as `MemoryMarshal.CreateSpan` | 83 |
| **with ordinary inputs only, marked as unsafe**, such as `Marshal.PtrToStringUni(nint)` | 239 |

Three questions are asked one after the other. An answer to one of them says nothing about the others.

**1. Is the call safe for the memory?** (`requires`). `libraries/safety` takes the first line that fits:

| The module that **defines** the member | `requires` is `nothing` for |
| --- | --- |
| follows version 2 of the rules | every member without `RequiresUnsafe` |
| belongs to the pinned framework | every member without `ref`, `Span`, pointer, `nint` or `nuint` in its signature, of a type that `libraries/guarantees` does not list |
| is proved to have no unchecked code (section 11) | the same |
| is the assembly of the C# files of the project | what `rules.json` states |
| any other | nothing. The member is left out: "the library does not say whether this is safe". |

There is no setting by which a project can trust a library.

- **The mark and the attribute** are compared by their full identity and not by their short name. For a property or an event the accessor that is called counts too.
- **The pinned framework** is the reference pack `Microsoft.NETCore.App.Ref` of .NET 11.0, found by its pack and not by the name of an assembly. For another version the list is made and tested again. Until then only the first line holds for it.
- **The list** has the types whose purpose is unchecked memory: `Marshal`, `MemoryMarshal`, `CollectionsMarshal`, `ImmutableCollectionsMarshal`, `SequenceMarshal`, `NativeMemory`, `NativeLibrary`, `GCHandle`, `SafeBuffer`, `Unsafe`, `UnsafeAccessorAttribute`. For calls of a program it decides about one type of 11.0, `ImmutableCollectionsMarshal`, because the others are in modules with rules. For the third line it decides about all of them.

      import { Console } from "System";
      Console.WriteLine("hello");              // described: System.Console has no rules, and belongs to the framework

- **An assembly without unchecked code** is the subject of section 11. `Markdig` has some, so its functions are left out, and a C# file with `rules.json` calls them.

| Public methods of .NET 11 | |
| --- | ---: |
| in the 9 modules with rules | 25,417 |
| in the others (`Console`, `List<T>`, `Dictionary`, `HttpClient`, `Regex`, `JsonDocument`, `Process`, `Socket`) | 24,057 |
| of these, safe for the memory because of the framework | 22,823 |
| left out by their signature, and by the list | 1,231 and 3 |

**2. Where can a loan go?** (`escapes`)

- A result with a loan (`ref`, `Span<T>`, another `ref struct` with a form) can come from: each input that is a reference and not `scoped`; **each input that is a span by value** and not `scoped`; a receiver that is a span; the receiver of a `struct` as a reference only with `UnscopedRef`. `text.AsSpan().Slice(2)` is the usual case: no `ref` anywhere, and the result has the origin of the receiver. All of them are origins in the text.
- This is asked only for modules in the first line of question 1. In all others a function with a reference or a span is left out.
- If no input can be the origin, the result refers to something in the library. It is left out. The same for a loan of the inside of a handle.
- If a call could store a loan in another input, the operation is left out: an input `ref` or a changing receiver of the type `ref struct`, together with another input that has a loan.

**3. Who else can use the place at the same time?** C# allows two spans for change of the same array. So nothing about this comes from .NET. The checker sees `mut<Slice<T>>` as the only access for the time of the loan, on our side of the call. A loan for change as a result has its origin for change, so a second one cannot exist while it lives.

`Encoding.GetBytes(ReadOnlySpan<char>, Span<byte>)`, `Stream.Read(Span<byte>)` and `RandomNumberGenerator.Fill(Span<byte>)` become possible without a copy.

## 6. Calls

- A call is one instruction with the exact method. IL names the method with its signature, so nothing is selected again.
- **A method that is missing is no error for the native compiler.** It prints a line, builds the program, and the program fails when the method that contains the call runs. This was tried. So `selection/links` checks every id of `Program` against the table, and the table is made from the same files that the project uses. The project compares the digests again before the native compiler runs ([part 5](05-output.md), section 5).
- **Errors** need nothing at the call ([part 3](03-functions.md), section 7).
- **A text from a library** is searched for half of a pair (part 18, section 1). The search reads the whole text with vector instructions: 0.06 ns for each unit, 3.6 ns for a text of 20.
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
- **Order:** part 13, section 8, B8. The reader compares each declaration with the compiled function: number and types of the inputs, the result, absence. A difference is CIL04 at the declaration. Also a change of a body alone needs a new `tsonic-cil build`, because `rules.json` speaks about the body. How `publish` compares is in [part 5](05-output.md), section 5.
- **Reason.** Without the compiled assembly the backend would have to believe the declaration, and an error would appear when the program runs, as section 6 says. Reading C# source would need a C# compiler.
- The C# code never refers to Tsonic. It gets functions as delegates and lists as `ReadOnlySpan<T>`.
- `render.rules.json` states facts for these functions. This is the way for everything that section 5 leaves out.
- **Files for .NET**, such as `markdown.cil.ts` (part 13, section 4), are one module with its logical path for the backend. The debug file names the file that was really used.

## 8. Loops over a library

Of the 121 public classes and interfaces of .NET 11 that can be enumerated, 23 have an index. The other 98, such as `Dictionary`, `HashSet`, and the result of `File.ReadLines`, have only `GetEnumerator`.

**With an index.** `Count` and the indexer are described as what they are. The indexer returns a value and gives no loan of the inside of the list. In a loop, this value is put into a slot of the round, and `item` is a loan of this slot, for one round. Such a class never supplies `Indexed<T>`, because `at` promises a loan that lives as long as the source. How a description states this is missing ([part 8](08-shared-compiler.md), M7). Until then such a class has `Count` and `get` and no `for…of`.

**With `GetEnumerator`.** The form is in part 14, section 7.

    for (const line of File.ReadLines(path).GetEnumerator()) { … }

The method is **left out until its protocol is defined** there. The answers of .NET for it:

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
| `Unknown.from(x)` | a text as it is; a handle only if its class is `Shareable`, which .NET says of none; a number and a truth value in an object of .NET, 24 bytes | the same as in C# |

A test for a text and then for an `int32` takes 1.4 ns.

## 10. The functions of the interface

Who uses each function of part 11 of the compiler, and what .NET puts in. `command` is the shared command line. The reader never calls the compiler: it returns rows, and `command` passes them on.

| Function | Who | What .NET gives |
| --- | --- | --- |
| `wantedModules`, `spelledMembers` | command | the reader gets all rows at once, with the names and the members. `spelledMembers` selects the members in `libraries/describe`. |
| `addForm`, `restrictModule`, `useAmbient`, `answerMissing` | command | nothing |
| `answerUnknown` | command, with the reason of `libraries/find` | "no assembly of this project has the namespace `System.Oi`. `System.IO` exists." |
| `describeModule` | reader | instance: the selection of assemblies, for example `net11.0#5f21…`. Module and native name: the namespace. Content: the digest of the assemblies that have types in it. |
| `declareItem` | nobody | .NET has no function, constant or alias outside of a type |
| `declareType`, `declareMember` | reader | the id `System.Runtime!System.IO.File.ReadAllText(string)`, the native name, the text |
| `referTo` | reader | every type of another namespace in a signature |
| `passOn` | nobody | a namespace has each type once, also if an assembly forwards it. `libraries/assembly` follows this and uses the id of the place where the type is. |
| `omitItem`, `omittedInput` | reader | the reason of the table in part 14, section 7. Inputs with a form get their type. `never` is stated only where it is proved that nothing can make the type: for pointers, and for a `ref struct` without a form that no described function returns, such as `AppendInterpolatedStringHandler` for `StringBuilder.Append`. |
| `nameItems`, `nameItem` | reader | for a file with a C# file beside it: each declaration gets the id of the method in the compiled assembly |
| `stateFact` | reader | `category` for each class, by section 4; `ends`, `accepts`, `escapes`, `provided`, `open`, `sendable`, `shareable`, `keeps` as in section 5. `fails` and `copies` are not stated. `identity` is `yes` for the category `handle`, except for a `struct`. |
| `stateCondition` | reader | for a generic `struct` with public fields of the type `T`, such as `ValueTuple` |
| `stateWrites` | reader | `ref`, `out` |
| `stateCalls` | nobody for libraries | the careful values hold. A `rules.json` of a C# file can state better ones. |
| `stateRequires`, `stateThread` | reader | `nothing` where section 5 allows it; `any`. An operation without `requires` is not declared but left out. |
| `stateContains` | reader | for each handle: its type parameters, or `nothing` |
| `stateRelease`, `stateUses` | nobody | .NET has no owners in the sense of part 14. For `T` the careful values hold. |
| `stateText`, `stateNumber`, `stateTruth` | nobody for libraries | .NET has `enum` for this, which is a class with constants |
| `stateSupplies` | reader | the method for each requirement, from the table of implemented methods of the class |
| `stateNote` | reader | the first sentence of the XML documentation, if the file is there |

**Links.** The comparison of the ids in `Program` with the table of links is shared (part 0, section 7). `selection/links` adds what only .NET has: for each link the assembly that defines the member, the one that forwards it and the exact signature, and whether .NET can take the closed types for this method.

**Asynchronous functions** are left out until `protocol` exists ([part 8](08-shared-compiler.md), C3).

**Ambient modules.** From rule M5 of part 16 follows a limit for .NET: `"System"` has a type `Index`, `"System.Threading"` a `Mutex`, and `"System.Threading.Tasks"` a `Task`. These three can never be ambient. A small module of the project can pass on what is wanted: `export { Console, DateTime } from "System"`.

## 11. Whether an assembly has unchecked code

This is the third line of the table in section 5. The answer is about a whole assembly. Everything is read from the file that runs, except for the marks of members, which are in the reference assembly (section 2). What the reader cannot decide refuses the assembly. The reason in the omission names the first thing that was found and the method that contains it.

**Conditions on the tables**

1. No `UnverifiableCode` on the module, only IL in the file, no native import, no method without IL except abstract ones and those of delegates.
2. No type with an explicit layout.
3. No pointer, function pointer or pinned type in a signature or a local. No method that has locals and does not set them to zero.
4. Every member of another assembly that is used exists in its reference assembly and is accessible there. **The native compiler does not check this:** a program that sets the private field `_size` of a `List<int>` to 9 is built without a warning and prints 9. The JIT refuses it.
5. No reference to a member with `RequiresUnsafe`, except for the constructor of a span in the two sequences below; to a type in `libraries/guarantees`; or to a member that calls or changes something through reflection: `Invoke`, `InvokeMember`, `GetValue`, `SetValue`, `SetValueDirect` and `CreateDelegate` of the types of `System.Reflection` and of `Type` and `Delegate`, `DynamicInvoke`, `Activator` except for `CreateInstance<T>()`, `CallSite`, `Compile` of an expression, `GetUninitializedObject`, `System.Reflection.Emit`.
6. Every other assembly that it refers to is in one of the first three lines of the table.

**Instructions that decide alone.** Finding one refuses the assembly.

| Instruction | Remark |
| --- | --- |
| `calli`, `jmp`, `arglist`, `mkrefany`, `refanyval`, `refanytype`, `no.` | |
| `cpblk`, `initblk`, `unaligned.` | Safe C# writes them for one form: `stackalloc int[] { 1, 2, 3 }`. It is refused as well, because its sequence has many variants. |
| `localloc` | allowed in the two sequences that C# writes for `Span<T> s = stackalloc T[n]`, with a number type as `T`: `ldc b, conv.u, localloc, ldc n, newobj Span<T>` with `b` equal to `n` times the size of `T`; and `ldloc x, conv.u, ldc size, mul.ovf.un, localloc, ldloc x, newobj Span<T>` with the same local `x`, without the multiplication for a size of 1. The same with `ReadOnlySpan<T>`. |
| `ldftn`, `ldvirtftn` | allowed directly before the `newobj` of a delegate. Whether the method fits the delegate is a question about types. |
| a byte that is no instruction | |

**All other instructions need the types on the stack.** No list of instructions can replace this. The body of this method has two instructions that every program contains, and it reads a text as an array of numbers:

    .method public static int64[] AsNumbers(object x) { ldarg.0  ret }       // "abcdefgh" has the length 8

It was built and run, and none of the conditions above finds it. So the reader needs a real verification: `libraries/verify` goes through each body and knows the type of every value on the stack.

| Instruction | Accepted only if |
| --- | --- |
| `ldind`, `stind`, `ldobj`, `stobj`, `cpobj`, `initobj`, `ldfld`, `ldflda`, `stfld` | the address is a managed one to exactly this type, or the object has this field. A number, a pointer or another type is refused. |
| `conv`, arithmetic, comparison | the operands are numbers. An address or an object as an operand is refused, except for a comparison with null or of two of the same kind. Safe C# writes `conv.i` and `conv.u` for `nint`, so these alone say nothing. |
| `ret`, `stloc`, `starg`, `stsfld`, `stelem`, `call`, `callvirt`, `newobj`, `throw`, `box`, `constrained.` | the value can stand for the type that is expected, by `libraries/assignable`: the same type, a base class, an implemented interface, with variance as the metadata state it |
| `ldloca`, `ldarga`, `ldelema`, `unbox` | give an address with its type. An address to something that is only for reading is refused for a store. |
| the result is a reference or a `ref struct` | refused, unless the value can only come from an input that is a reference, from a field of an object or from an element. Otherwise it could refer to a frame that has ended. |
| a place where two ways meet | both have the same depth, and at each position the same type, or one that can stand for the other |
| a constructor | the one of the base class was called before `this` is used, except for storing fields |
| any instruction that is not named here | it has a rule of its own in the table of `metadata/opcode`, or it is refused |

This asks for the classes and interfaces of all assemblies, which the reader has.

**How many pass.** 83 assemblies of packages on one computer. For the types on the stack ILVerify of .NET was used in place of our own:

| After | Assemblies |
| --- | ---: |
| the tables and the members (1 to 5) | 15 |
| the instructions that decide alone | 15 |
| the types on the stack | 8 |
| **the assemblies that they refer to (6)** | **3** |

The three are `Microsoft.IdentityModel.Abstractions`, `System.Composition.AttributedModel` and `xunit.abstractions`. Without the types on the stack it would be 5, with the hole above.

**Order of the work.** The third line gives nothing until all conditions exist. So it is built last in slice 7, and until then such an assembly is left out like one with unchecked code. The other lines do not depend on it.
