# 6. Libraries

How this target answers `find` and `describe` of [part 14](https://github.com/tsoniclang/tsonic/blob/main/spec/current/lld/14-descriptions.md) of the specification, and how a call of a library is written. The rules for descriptions, facts and categories are in parts 11, 13 and 14 there. This part says only what .NET puts in.

No rule names a library. The one exception is a list in `libraries/guarantees`: what the target itself states about the pinned framework (section 6).

## 1. Files

| File | Owns | Excludes |
| --- | --- | --- |
| `libraries/assets` | which packages and assemblies the project has, from `obj/project.assets.json`, which `dotnet restore` writes | choosing versions, which NuGet does |
| `libraries/find` | from a name to the assemblies that have types in it | |
| `libraries/assembly` | the public types of one assembly, and types that are forwarded to another one | the format, which is in `metadata` |
| `libraries/homes` | module, name and id of a type and a member | |
| `libraries/absence` | what the attributes say about `null` | |
| `libraries/safety` | which of the ways of section 6 holds for a member; where a loan goes, NativeAOT, platforms | |
| `libraries/guarantees` | what the target itself states about the pinned framework, by name | everything that metadata say |
| `libraries/forms` | the Tsonic form of a .NET type, as an input and as a result | |
| `libraries/signatures` | which forms a member has | |
| `libraries/describe` | the answer, with the omissions | the rules of the checker |
| `libraries/links` | the row for the backend | |
| `libraries/native` | the assembly of the C# files of the project | |
| `selection/links` | the table of links, checked against the ids and the signatures in `Program` | |
| `emit/library` | a call with its conversions | |
| `emit/convert`, runtime `Copy` | values that cross to and from a library | |
| `emit/bridge` | a class of the program as an interface of a library | |
| `emit/unknown`, runtime `Unknown` | `Unknown` | |

## 2. Finding

**A module is a namespace.** `import { File } from "System.IO"` takes the type `System.IO.File`. A namespace can be spread over several assemblies, and a package can add types to it. They are one module. If two assemblies define a type with the same full name, this name is left out with the names of both, and nothing is chosen.

- **Which assemblies:** the reference assemblies of the SDK, and for each package the file that NuGet has selected for compiling. `dotnet restore` has to run before.
- A namespace that no assembly has is unknown, with the nearest one in the message.
- **Versions.** NuGet selects one version of each package for a project, and a .NET program can load only one version of an assembly. So a name has one meaning in the whole program. Two Tsonic packages that need different versions get the one that NuGet selects. If that is impossible, NuGet reports it; if two are left, the answer is `CIL_VERSION`.

## 3. Reading

The reader opens the files of the assemblies and reads their tables with `metadata/reader`. It loads and runs nothing, and it uses no reflection.

| .NET 11 reference assemblies (O7) | |
| --- | ---: |
| 176 files, 4,027 public types in 145 namespaces, list of all names | 6 ms |
| signatures and attributes of all 49,474 public methods | 31 ms |
| memory | 25 MB |

So there is no cache. This was measured with the metadata library of .NET. The reader is written in Tsonic, so that it runs on Node now and in the native compiler later.

Marks for unsafe members are read from the file for compiling. The assemblies of .NET 11 that run do not have them: `Marshal` has 97 in the reference assembly and none in the other (N7).

## 4. Names

- **The id** of a type is the assembly that defines it, namespace, name and number of type parameters: `System.Runtime!System.IO.File`. The id of a member adds its name and .NET signature. If the assembly that the project refers to only forwards the type, the link keeps both: the one that forwards, which stands in our assembly, and the one that defines.
- Names are not changed. A generic type is `List<T>`. If one namespace has several types with this name and a different number of parameters, those with parameters get the number: `Comparer` and `Comparer_1<T>`.
- A name that Tsonic cannot write is left out with the reason.
- **Ambient modules.** Part 16 of the specification, rule M5, sets a limit: a namespace with a type that has a name of the language can never be ambient. In .NET 11 these are `"System"` (`Index`), `"System.Threading"` (`Mutex`), `"System.Threading.Tasks"` (`Task`), `"System.Text.RegularExpressions"` (`Match`) and `"System.Reflection.Metadata"` (`TypeReference`) (N1). The reader has no list of them: the shared compiler asks for the names of the language and finds them. A small module of the project can pass on what is wanted: `export { Console, DateTime } from "System"`.

## 5. Forms

| .NET | As an input | As a result |
| --- | --- | --- |
| `int`, `long`, `byte`, `float` and so on, `bool` | the number type of the same width | the same |
| `nint`, `nuint` | `int64`, `uint64`, on platforms with 64 bits. Refused where .NET says that the function is unsafe. | the same |
| `char` | `uint16` | `uint16` |
| `string` | `string`, the same object | `string`, section 7 |
| class, interface, delegate that is held | a handle | a handle |
| `T?`, or no statement about null | `T \| null` | `T \| null` |
| `object` | `Unknown` | `Unknown` |
| `enum`, `[Flags] enum` | a class with constants, a value; with `with` and `has` | the same |
| `struct`, such as `CancellationToken`, `DateTime`, `Vector3` | a handle without `===`, see below. A public field is a method that reads it, and one that writes it. | the same |
| `ValueTuple`, `Tuple` | a record of the language with `first`, `second` and so on, or the names that the library gives. The fields are moved one by one at the call. | the same |
| delegate as an input | a function type | |
| `T[]` | `Slice<T>`, copied; `owned<T[]>`, given away; or a handle `T_Array` | a handle, with `toList()` |
| `ReadOnlySpan<T>`, `Span<T>` | `Slice<T>`, `mut<Slice<T>>` without a copy, section 6 | a loan, section 6 |
| `ref` | `mut`: a reference to the place of the caller | a loan for change |
| `ref readonly` | a loan for reading, as a reference | a number or a text is copied; everything else is a loan |
| `out` | no input | part of the result, see below |
| `in` | a loan for reading, as a reference | |
| `Task`, `Task<T>`, `ValueTask`, `ValueTask<T>` | `owned<Task<void>>`, `owned<Task<T>>` | `Task<void>`, `Task<T>` ([part 5](05-tasks-and-threads.md), section 9) |
| `IAsyncEnumerable<T>` | | left out |
| `IEnumerable<T>` | a handle, or a list that is copied | a handle, section 9 |
| `decimal`, `Half`, `Int128` | a handle without `===`, with its operators | the same |
| pointer, `dynamic`, `ref struct` other than the spans | left out | left out |

**A `mut` input is the place itself.** The function gets the managed reference and sees and changes the variable of the program. This holds for every type, also for a small number:

    declare function increase(value: mut<int32>): void;        // public static void increase(ref int value)

**An `out` input is part of the result** (part 14 of the specification, section 7), so a caller needs no place with a value before. If the function gives nothing else and has one `out`, that is the result. Otherwise the result is a record of the language: `returned`, if the function gives something, and one field for each `out` with its name:

    const { returned, result } = Int32.TryParse(text);        // public static bool TryParse(string? s, out int result)
    if (returned) { use(result); }

- **Why a record**, here and for a tuple: it can be taken apart, it is a value type of .NET as `ValueTuple` is, and it needs no name, no declaration and no facts, because its rules follow from its fields. All overloads with the same fields share one type.
- If an `out` itself has the name `returned` and the function gives something, the overload is left out with this reason. The same holds if a field would be a loan or a span, which a record cannot have.
- An `out` that is null after a failure (`NotNullWhen`, `MaybeNullWhen`) has the type `T | null`.
- `emit/convert` gives .NET the address of a slot and builds the record after the call.

**A `struct` is a handle without `===`** (part 14 of the specification, section 5). Its copies are not known to be independent: it can have a private list or stand for something that belongs to a thread. Public fields are no evidence either. So neither `value` nor `identity` is stated, also for `DateTime`, `Guid` and `decimal`, because a list of types that are said to be values would derive ownership from names. An `enum` is a value: it is a number.

    const a = source.Token;       // CancellationToken, a struct with a hidden reference
    const b = a;                  // allowed: two names
    source.Cancel();              // both are now cancelled
    if (a === b) { … }            // refused: no `identity`
    if (a.Equals(b)) { … }        // allowed: a method of CancellationToken

- Its form is its .NET type and not an object ([part 2](02-values.md), section 3).
- A method that .NET does not mark as `readonly` can change the value in its place and takes the receiver by `mut`: `hash.Add(1)` with a `HashCode`.
- Its own comparison is described from its exact metadata: `Equals` with an input of the same type, and `op_Equality` under this name if there is no such `Equals`.

**Members** have the forms of part 14, section 7. A receiver of an extension method is the first input. `params` is one overload with a list and those with 0 to 3 values. A generic method is called with the closed types of the program.

**Generic classes of a library** keep their type parameters: `List<T>`, `IEnumerable<T>`. Each parameter has `takes: plain`, because .NET shares and copies its values freely (part 14 of the specification, section 5): numbers, truth values, texts, handles, functions, and values made of these. So `List<Point>` holds our `Point` without a conversion, because it is a .NET value type, and a class with `@drop` cannot go into it. The runtime of .NET makes the instance from the closed types, and `selection/links` checks its bounds (`where T : struct`). A bound without a form in Tsonic, such as `new()`, leaves the class out.

**Left out, besides what part 14 names:** what has `RequiresDynamicCode`, `RequiresUnreferencedCode` or `RequiresAssemblyFiles` (N10), default members of interfaces that a program would have to call without the type, and classes that a program would have to derive from.

## 6. Facts

| Fact | From |
| --- | --- |
| `category` | class, interface, delegate, `struct`: `handle`. `enum`: `value`. Never `owner`. So `release` is never stated, and no class has private fields. |
| `identity` | `yes` for a class, an interface and a delegate. Not stated for a `struct`. |
| `requires` | `nothing`, a text, or the operation is left out: see below |
| `escapes` | the rules for references of C# 11 and later, see below |
| `writes` | `ref`: contents and replace. `in`: none. An `out` is no input. |
| `fails` | yes. .NET does not say it. |
| `ends` | no, if `DoesNotReturn` |
| `accepts` | `native` |
| `reenters` | yes, because .NET says nothing about it. The frontend does not hand it on. |
| `takes` | `plain` for every type parameter of a class or a method |
| `calls` | the careful values, because .NET says nothing better: later, on any thread, overlapping. Part 14 of the specification does not support a call on another thread yet. **So until then no function of the program can be passed to .NET**, except to a C# file whose `rules.json` states that it is called on the same thread. |
| `sendable`, `shareable` | no for every handle. An `enum` is a number. |
| `thread` | the thread of the program: every object that the program makes is made there, and a handle cannot leave it. `any` needs a `rules.json`, or an entry in `libraries/guarantees` with the sentence of the documentation that allows calls from every thread. |
| `keeps` | yes, except for `ref struct` and references |

**An interface** is described with all its functions, and a class of the program can implement it. A function with a body of its own (default member) is left out. If another one has no form in Tsonic, is `static abstract` or internal, the interface is a handle with the members that can be described, and no class of the program can implement it. A class of the library that implements an interface has it in its head, `implements IFoo`, if it has a described member for each function and none of them has a condition.

**Three questions about memory** are asked one after the other. An answer to one says nothing about the others.

**1. Is the call safe?** (`requires`). .NET 11 has an attribute `RequiresUnsafe` for a function that its caller has to check, and a mark `MemorySafetyRules` with version 2 on each module that follows these rules. `libraries/safety` takes the first line that fits:

| The module that **defines** the member | `requires` is `nothing` for |
| --- | --- |
| follows version 2 of the rules | every member without `RequiresUnsafe` |
| belongs to the pinned framework | every member without `ref`, `Span`, pointer, `nint` or `nuint` in its signature, of a type that `libraries/guarantees` does not list |
| is the assembly of the C# files of the project | what `rules.json` states |
| any other | no member. Those that the second line accepts are described with a text in `requires`. |

- There is no setting by which a project can trust a library.
- The mark and the attribute are compared by their full identity. For a property or an event the accessor that is called counts too.
- **The pinned framework** is the reference pack `Microsoft.NETCore.App.Ref` of .NET 11.0, found by its pack and not by the name of an assembly. For another version the list is made and tested again.
- **The list** has the types whose purpose is unchecked memory and whose module has no rules. In 11.0 it is one: `ImmutableCollectionsMarshal`. `Marshal` and `Unsafe` are in modules with rules.
- **Why the metadata are not asked for more:** a missing `UnverifiableCode` proves nothing, and neither does a list of instructions. With a verification of all types, 3 of 83 packages would pass (N8). The numbers of members for each line are N3 to N6.

**A package that nobody answers for** is the last line. Its operations are described, and each call has to be acknowledged:

    import { Markdown } from "Markdig";
    const html = unsafe(() => Markdown.ToHtml(text));

- **The text** has these parts: the exact operation, the package and its version; that nothing proves that its code uses memory correctly; the known conditions, or that none is known; and what the author answers for: this call, what the library does later with each input that is an object, by its name, and what a returned object does later, also when it is called through a type of another library.
- The package is the one that contains the module, also for a part of .NET outside of the pinned framework, such as ASP.NET.
- Every function, constructor, method and property has the text. A constant and an `enum` have none, because no code of the package runs.
- **Left out all the same** is what an acknowledgement cannot repair: a signature that the second line excludes, members for reflection, what does not work with NativeAOT, and every operation with a fact that is not known. A text never takes the place of a fact.
- **Objects that such a package returns.** Each method belongs to the module that defines it. `stream.ReadByte()` needs no `unsafe` if `Stream` belongs to the framework, although the package can override it: the acknowledgement of the call that returned the object covers this.
- **Steps without a place for `unsafe`** are left out for such a package: a method that supplies an interface, a round of `for…of` and its end, waiting for a result, a conversion. `asBase()` and `===` run no code of a library, so they need no condition.
- **The way without `unsafe`** is a small C# file with a `rules.json`, for which its author answers (section 8). The reason of an omission names it.

**2. Where can a loan go?** (`escapes`), for modules in the first line only. In all others a function with a reference or a span is left out.

- A result with a loan (`ref`, `Span<T>`) can come from each input that is a reference or a span and not `scoped`, from a receiver that is a span, and from the receiver of a `struct` as a reference only with `UnscopedRef`. All of them are origins in the text. `text.AsSpan().Slice(2)` is the usual case.
- If no input can be the origin, the result refers to something in the library, and the function is left out. The same for a loan of the inside of a handle.
- **A loan never points into a converted value.** A text goes to .NET as the object that it is, so the span of `text.AsSpan()` has the input as its origin. An input that is copied on the way, such as a list for `T[]`, cannot be an origin.
- If a call could store a loan in another input, it is left out: an input `ref` or a changing receiver of the type `ref struct`, together with another input that has a loan.

**3. Who else can use the place at the same time?** C# allows two spans for change of the same array, so .NET says nothing about it. The checker sees `mut<Slice<T>>` as the only access for the time of the loan.

So `Encoding.GetBytes(ReadOnlySpan<char>, Span<byte>)`, `Stream.Read(Span<byte>)` and `RandomNumberGenerator.Fill(Span<byte>)` work without a copy.

## 7. Links and calls

**A link** has the assembly that defines the member, the one that forwards it, the full name of the type, the name of the method, its exact .NET signature, and the digest of the assembly.

`selection/links` makes one index of the links by their id and compares each external operation of `Program` with it, before the tree is made:

| Compared | If not |
| --- | --- |
| there is exactly one link for the id | `CIL_LINK` at the first use, with the name of the operation |
| number of inputs, and each closed type against the .NET type of the link: number, text, handle, reference for `mut`, span for a slice | `CIL_LINK` with both signatures |
| the result, also whether it is a loan or can be missing | the same |
| whether .NET can take the closed types for the type parameters of this method | the same |

**A method that is missing is no error for the native compiler.** It prints a line, builds the program, and the program fails when the method that contains the call runs (K10). So nothing is left to it. The project compares the digests again before it runs ([part 1](01-output.md)).

**A call** is one instruction with the exact method. IL names the method with its signature, so nothing is selected again.

| | Output |
| --- | --- |
| input that is lent for reading | the value, or its address if .NET takes `in` or `ref readonly` |
| `mut` input | the address of the place |
| slice | the span |
| lent result | the reference or the span as it comes. A number or a text behind a `ref readonly` is copied at once, and the result is no loan. |
| `out` | the address of a slot; afterwards the record of the result |
| result over 16 bytes | the ordinary result of .NET, then stored into its slot |
| error | nothing at the call ([part 4](04-functions.md), section 11) |
| a text from a library | is searched for half of a pair with vector instructions: 3.6 ns for a text of 20 units (X6). With one the operation fails with the error `A text of a library contains half of a surrogate pair`. In the text of an error of a library each half becomes U+FFFD ([part 4](04-functions.md), section 11). |
| a list as `T[]` | a copy of the elements. With `move`, the block itself if it is full. |
| `T[]` from a library as a list | a copy, because the library can keep it |

- **A function for a library** is a delegate of the exact type that the library asks for: one object, with the captures as its target. A function without captures is made once.
- **An interface of a library** that a class of the program implements: `emit/bridge` writes a sealed .NET class that holds the value and implements the interface with calls of our functions. One object for each conversion, as for a class in C#. `InterfaceLayout.requirements` has the id of the .NET method for each position of the `Delivery`, so nothing depends on an order.

## 8. Native files

    src/text/render.ts      export declare function highlight(code: string, language: string): string;
    src/text/render.cs      public static class text_render {
                                public static string highlight(string code, string language) { … }
                            }

- The class is in no namespace. Its name is the path from the source folder with `_` in place of `/`, and `_` for a character that C# does not allow in a name. The function has the name of the declaration. **Reason:** with a namespace for each folder, `text.cs` beside `text/render.cs` would need a class `text` and a namespace `text`, and C# refuses two things with one name. Two files that get one name, such as `a_b.cs` and `a/b.cs`, are an error of the C# compiler at the second class.
- **A task** is `Task<T>` of .NET, for a declaration with the result `Task<T>`. The rules file says nothing about it.
- **What stays between two calls** is a static field of the class. The initializer of a class does nothing that can be noticed.
- **Order.** `dotnet build` compiles the C# files before `tsonic-cil build` (part 13 of the specification, section 8, rule B8). The reader compares each declaration with the compiled function: number and types of the inputs, the result, absence. A difference is `CIL_LINK` at the declaration. A change of a body needs a new `tsonic-cil build` as well, because `rules.json` speaks about the body.
- **Reason.** Without the compiled assembly the backend would have to believe the declaration, and an error would appear when the program runs. Reading C# source would need a C# compiler.
- The C# code never refers to Tsonic. It gets functions as delegates and lists as `ReadOnlySpan<T>`.
- `render.rules.json` states facts for these functions. This is the way for everything that section 6 leaves out.
- **Files for one target**, such as `markdown.cil.ts`, and private modules are resolved by the command and the shared compiler. The backend sees one module with its logical path. The debug file names the file that was really used.

## 9. Loops over a library

Of the 121 public classes and interfaces of .NET 11 that can be enumerated, 23 have an index (N2). The other 98, such as `Dictionary` and the result of `File.ReadLines`, have only `GetEnumerator`.

**With an index.** `Count` and the indexer are described as what they are. The indexer returns a value and gives no loan of the inside. Such a class never supplies `Indexed<T>`, because `at` promises a loan that lives as long as the source. A loop goes over its `GetEnumerator()`, as for the others.

**With `GetEnumerator`.** The form is in part 14 of the specification, section 7: a member with the result `Sequence<T>`, as in `for (const line of File.ReadLines(path).GetEnumerator())`. The link says how the sequence is made, how a step and how the close:

| | .NET |
| --- | --- |
| making it | `GetEnumerator()` can fail. Then there is nothing to close. |
| a step | `MoveNext()`, then `Current`. Both can fail. Then `Dispose()` runs. |
| the end | `MoveNext()` gives false. `Dispose()` runs as part of this step, because our loop does not close a sequence that has ended. |
| leaving early | `Dispose()` |
| two errors | the one of `Dispose()` takes the place of the one before |
| `Dispose` | once in all cases, and on this thread. It does not wait. |

`IAsyncEnumerable<T>` stays out, because its `DisposeAsync()` can wait.

## 10. Unknown

A value with one `object`. No place in it says what it is; the object does.

| Written | .NET | |
| --- | --- | --- |
| `asString()` | a test for `string` | with the check for half pairs, which fails as in section 7 |
| `asBoolean()` | a test for `bool` | |
| `asNumber<N>()` | a test for each of the ten number types of the language, then whether the number fits `N` exactly | `decimal`, `Half`, `char` and an `enum` are values of the library and give `null` |
| `isAbsent()` | the reference is null | |
| `Unknown.from(x)` | a text as it is; a number and a truth value in an object of .NET, 24 bytes; a handle only if its class is `Shareable`, which .NET says of none | the same as in C# |

A test for a text and then for an `int32` takes 1.4 ns (V8).

## 11. Functions of the interface

Who uses each function of [part 11](https://github.com/tsoniclang/tsonic/blob/main/spec/current/lld/11-interface.md) of the specification. The reader never calls the compiler: it gives rows to `Answer` of the shared command, which passes them on.

| Function | Who | What .NET gives |
| --- | --- | --- |
| `wantedModules`, `spelledMembers` | command | the reader gets all rows at once, with the names and the members |
| `addForm`, `restrictModule`, `useAmbient`, `answerMissing` | command | nothing |
| `answerUnknown` | command, with the reason of `libraries/find` | "no assembly of this project has the namespace `System.Oi`. `System.IO` exists." |
| `describeModule` | reader | instance: the selection of assemblies, for example `net11.0#5f21…`. Module and native name: the namespace. Content: the digest of the assemblies that have types in it. |
| `declareItem`, `passOn` | nobody | .NET has no function, constant or alias outside of a type, and a namespace has each type once |
| `declareType`, `declareMember` | reader | the id, the native name, the text |
| `referTo` | reader | every type of another namespace in a signature |
| `omitItem`, `omittedInput` | reader | the reason from part 14, section 7. Inputs with a form get their type. `never` is stated only where it is proved that nothing can make the type: for pointers, and for a `ref struct` without a form that no described function returns. |
| `nameItems`, `nameItem` | reader | for a file with a C# file beside it: each declaration gets the id of the method in the compiled assembly |
| `stateFact` | reader | the facts of section 6 |
| `stateWrites` | reader | `ref` |
| `stateCalls` | nobody for libraries | the careful values hold. A `rules.json` can state better ones. |
| `stateRequires`, `stateThread` | reader | `nothing` or a text; `program`, or `any` with its evidence |
| `stateText`, `stateNumber`, `stateTruth` | nobody for libraries | .NET has `enum` for an input with a fixed list of values |

**Functions for callers in C#.** The settings of the target name them ([part 7](07-command.md), section 2). `selection/exports` checks that each has a form for C#:

| Tsonic | In C# |
| --- | --- |
| numbers, `boolean`, `string`, handles | the same type |
| `T \| null` of these | `T?` |
| a class of the program | its value type or its class, with its fields for reading |
| slice; `mut<Slice<T>>` | `ReadOnlySpan<T>`; `Span<T>` |
| a list as a result | the block, with exactly its elements |
| an input that is `owned` and has something to release | refused: C# would have to give it up |
| function and interface values, unions, tasks, sequences | refused with `CIL_EXPORT` until a caller needs them |

- The inputs of these functions are not in the graph of loans. `layout/loan-demand` marks each lent one in `rows.entries` as one that needs an address, and `layout/loan-stored` knows no object for it. If the function stores such a loan, it is refused with `CIL_LIMIT` ([part 3](03-loans-and-releases.md), section 3).

An error of the language and a `throw` of the program leave such a function as the exception `Fault`. An error of a library that the program does not catch leaves it as the exception of the library, because no `catch` stands there. The method has the name of the function and is in the class of its module.

## 12. Tests

The groups are in [part 8](08-tests.md). For this part:

- `libraries`: the reader against the metadata library of .NET on all 176 reference assemblies: types, members, signatures, forwards. `Sample.cs` has a member for each row of the sections 5 and 6, with the expected declaration, facts and reasons of omissions.
- `libraries`: the numbers N1 to N10 without N8 again for the pinned version. A changed number stops the test, because the statements of `libraries/guarantees` hold for one version.
- `libraries`: two assemblies with the same type; a type that is forwarded; two versions; an assembly that was changed after the check; C# files with a wrong number of inputs, a wrong type, a missing function.
- `libraries`: links that are missing, double, or do not fit in one input, the result, a reference or absence. Each gives `CIL_LINK` with a place and writes no file.
- `programs`: a C# function with a `ref` input, a returned `ref`, a span as input and result, an error with and without a text, half of a pair in a text, a copied and a given list, a delegate, an interface that a class of the program implements.
