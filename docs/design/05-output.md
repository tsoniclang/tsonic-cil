# 5. Output

[Index](README.md) · [High-level design](HLD.md) · [Libraries](06-libraries.md)

## 1. Files of a build

    out/cil/
        app.csproj               the project that .NET builds
        app.dll, app.pdb         the program as IL, with its source lines
        Tsonic.Runtime.dll       the runtime
        manifest.json            entries and the versions that belong together

`dotnet publish out/cil` makes the native program. `dotnet run --project out/cil` runs the same assembly with the JIT, for a debugger.

## 2. An assembly and not IL text

| 2,500 functions, about 30,000 lines of IL | IL text and `ilasm` | Assembly written directly |
| --- | ---: | ---: |
| write it | 3 ms and 71 ms | 3 ms |
| the same for 25,000 functions | 40 ms and 1,330 ms | 36 ms |
| `dotnet publish`, whole | 1.9 s | 1.8 to 1.9 s |
| what a project needs besides the SDK | `Microsoft.NET.Sdk.IL` and `ilasm` from NuGet, one for each platform | nothing |

- `ilasm` takes 19 times as long for 10 times as much.
- The writer needs the format of assemblies. The reader of libraries needs the same format for reading, and both share the folder `metadata`.
- **What is lost:** the output cannot be read in an editor. `test/support/listing` prints an assembly as text for the tests. Tools such as ILSpy show it as well.
- The proposal of 2026-12-22 was IL text.

**Why IL and not C#.** Three things that the compiler has proved cannot be written in C#: a reference to a value that holds references itself, an array in place of such values, and a returned reference that the rules of C# do not follow. `fault` regions do not exist there either. And `csc` would be one more compiler, with its own time and its own messages.

## 3. The tree

One tree for the whole assembly, because types refer to each other in all directions. Rows refer to each other by `Id`, as in the backend for JavaScript.

| File | Types |
| --- | --- |
| type | the union `Type`: primitive, named, reference, block, instance of a generic type, input of a generic type |
| member | `Method { owner, name, signature }`, `Field { owner, name, type }`, a closed instance of a generic method |
| instruction | `Target` for a jump, `Group` for instructions in order, `Region { kind, body, handler, type }` with the kinds catch, finally and fault. The union `Instruction`: one class for each kind of operand, for example `Plain`, `WithNumber`, `WithLocal`, `Jump`, `Switch`, `CallOf`, `WithField`, `WithType`, `WithText`, `Mark` for a place in the source |
| method | inputs, locals, body, whether it may be inlined |
| definition | `Class { name, kind, fields, methods, base }`, `Data` for constant numbers |

`emit` makes instructions in the order of the stack. It gives a wanted name to a local, a method and a type, and never makes a name unique.

## 4. The printer

Turns the tree into bytes. It is the only code that knows how an assembly is stored.

| File | Owns |
| --- | --- |
| tokens, order | how code and tables refer to types and members: a row is made when it is used first |
| stack | the depth of the stack at each instruction. Two ways to one target with different depths are a defect of `emit` and stop the build. |
| body, jumps, forms | instructions as bytes: the short form where it reaches, the table of regions from the inner one to the outer one |
| names | the final names. `combine` stays `combine`; an instance is `combine<int32>`, and a method of a class `Box<int32>.get`, as the compiler names them for people. A second one with the same name in a module gets `_1`. |
| tables | all types, methods and fields as rows in the order that the format asks for |
| image | the file, with an identity made from its contents. The native compiler takes it as a program only without the mark of a library. The same program gives the same bytes. |
| lines | the portable debug file: for each instruction with a `Mark` the file, line and column; the names of locals |

- **Modules.** Each module of the program is a static class, named after its path: `text/render.ts` of the application is `text.render`. A module of a library has the name of the library in front. Classes of the program are public types beside it.
- **Names of the source** stay as they are. .NET accepts every text as a name.
- The debug file reaches the native debugger: the native compiler writes our lines into its own debug information. This was tried.

## 5. The project file

    <Project>
      <Import Project="Sdk.props" Sdk="Microsoft.NET.Sdk" />
      <PropertyGroup>
        <OutputType>Exe</OutputType>
        <TargetFramework>net11.0</TargetFramework>
        <PublishAot>true</PublishAot>
        <InvariantGlobalization Condition="'$(InvariantGlobalization)' == ''">true</InvariantGlobalization>
        <ProduceReferenceAssembly>false</ProduceReferenceAssembly>
        …
      </PropertyGroup>
      <ItemGroup>
        <Reference Include="Tsonic.Runtime" HintPath="Tsonic.Runtime.dll" />
        <ProjectReference Include="../../app.csproj" />
      </ItemGroup>
      <Import Project="Sdk.targets" Sdk="Microsoft.NET.Sdk" />
      <Target Name="CheckLibraries" …>     compares each assembly with its digest from the build of Tsonic
      <Target Name="CoreCompile" …>        copies app.dll and app.pdb to where .NET expects them
    </Project>

- This is an ordinary project whose step for a compiler copies a file. It was built, published and run with SDK 11.0.100.
- **The same libraries in both steps.** `dotnet publish` finds its libraries again and can also compile the C# files of the user again. So `CheckLibraries` computes the digest of each assembly that .NET is about to use (`GetFileHash` of MSBuild) and compares it with the one that the program was checked against. A difference stops the build before the native compiler runs, with the names of the libraries. Tried with a C# library: an unchanged one, and one that was changed and changed back, pass; a changed method body is refused. The version of .NET and the platform are written into the project as well.
- **The project of the user**, `app.csproj` in the root, is a library with the NuGet packages and the C# files. It is referred to only if it exists. So a program without packages needs only `tsonic.json`.
- **Settings of the user** for the native program, such as the platform, the size or the instructions of the processor, are in `Directory.Build.props` in the root. MSBuild finds this file by itself for every project below. `tsonic.json` has no field for them (part 13, section 8, B3 of the compiler).
- `global.json` of the user selects the SDK. An SDK before 11 is an error of .NET with its own message.

## 6. The runtime

A C# project in this repository. It is compiled when the backend is built and shipped as an assembly.

| Why | |
| --- | --- |
| C# and not Tsonic | it is the code that needs `Lock`, `Interlocked`, exceptions, tasks and references into objects |
| one assembly and not the C# files that a program uses | no C# compiler runs in a build, which saves about a second. The native compiler leaves out what nobody calls. |
| generic | one implementation of a list and a map, and the native compiler makes one body for each value type |

A native program that prints one text has 1.3 MB, or 1.2 MB if it is built for size. It starts and ends in 3 ms.

**Rules for it:** no knowledge of a single library; no reflection; nothing is registered at the start; no thread is started, except for what `Loop` needs to sleep; every method is in `src/runtime/catalog.ts` with its signature, and a test compares the two.

| File | Contents |
| --- | --- |
| Fault | the exception, the categories of the language with their fixed texts, one method for each that throws |
| Number, NumberText | conversions with a check; text in the notation of the language; `parse` |
| Text, Case, Position | what .NET has with other rules: order by characters, the special cases of upper and lower, trimming, half pairs, UTF-8, positions |
| List, Map, Set, Key | [part 1](01-values.md), sections 4 and 5 |
| Shared, Mutex | [part 4](04-tasks-and-threads.md) |
| Stored, Pending | stored loans; the list of pending work of a release, [part 2](02-loans-and-releases.md) |
| Wait, Loop, Items, LibraryTask | [part 4](04-tasks-and-threads.md) |
| Unknown, Copy | [part 6](06-libraries.md) |
| Start | the first method of a program: makes the loop, calls `main`, prints an uncaught error |

## 7. The command

`tsonic-cil` has the command line that all backends share (folder `command` of the compiler). This backend gives it: the list of options, the reader of libraries, the function that makes the files, and the message about what to run next.

| Command | Does |
| --- | --- |
| `tsonic-cil new` | writes `tsonic.json`, `src/main.ts` and, if asked for, `app.csproj` |
| `tsonic-cil check` | checks only |
| `tsonic-cil build` | checks and writes `out/cil` |

**How it is installed.** `dotnet tool install tsonic-cil`: a native program for each platform. It needs no Node. It is compiled by itself, in slice 8. Until then it runs on Node with the JavaScript of the same sources, for our tests only.

**Because all of it is written in Tsonic** (also `metadata` and `libraries`), there is no part that has to be written twice for these two states.

## Repeated names

`src/printer/names.ts` owns the name of every emitted member. Keep the
interface `Unique.of(group: string, wanted: string): string`. The first
claim for a key `group + wanted` keeps the requested spelling. On a collision
return the first available spelling `wanted_1`, `wanted_2`, and so on within
the same group. The set only grows during construction. Constructors and
initializers keep their existing treatment.

Intern each key in the existing `TextIndex`. Use the returned position as
the index into a parallel `Uint32Vector` of next suffixes. When the position
is new, append 1. Do this for generated keys as well as requested ones. A
null result indicates exhausted capacity and must stop emission. During a
collision start from the recorded suffix of the original key. Probe in
order and advance that key's suffix past the successful probe. Since no name
is released, earlier probes can never become free. Restarting at 1 would
perform over two billion probes for 65,537 methods named f.

For example, in one type, requests `f, f_1, f, f, f_2` give
`f, f_1, f_2, f_3, f_2_1`. In another type `f` is still available. Check
that the emitted bytes agree on repeated builds. The existing printer
test builds and runs the final method in both the 65,534 and the 65,537
method assemblies. Keep both sizes and the expected method names.

### Large assemblies and name collisions

The limit on methods of a single CLR type is independent of the width of
a MethodDef index. One type with the full test count is rejected by the
loader. Keep the global row counts and their order. The expected suffix
depends on the position within the declaring type.

In `test/printer/client.ts`, let `Sketch.owner` be the current definition.
Use `identity(this: mut<Sketch>, name: string): void` for the body that
loads input zero, returns it and calls `end(name, "many.ts")`.
In `many(count: uint32): PrintedAssembly` put the first 32,768 methods in
`main`. Before writing the method at zero-based position 32,768, define a
second module `other` on the same tree and switch the owner. Request `f`
for every method. The second group must start over with `f`.
In `test/printer.test.mjs`, retain the metadata and debug assertions. Use
one call to `host.call` with four rows per assembly. Call `main.f`,
`main.f_32767`, `other.f` and `other.f_(count - 32769)` with four distinct
integers. Compare all four returned values, including the last row of the
assembly. Keep both totals 65,534 and 65,537.

Also export `collisions(): PrintedAssembly` in the test client. Make the
five requests in the preceding example as five explicit calls to
`identity` in one sketch, then print it. From a separate test, invoke the
five expected methods on main through the host, checking the five results.
