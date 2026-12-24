# 7. Command

What `tsonic-cil` adds to the command line of the shared compiler. [Part 21](https://github.com/tsoniclang/tsonic/blob/main/spec/current/lld/21-command.md) of the specification has the commands, the messages, the rounds in which sources are found, the rules for the output folder and the interface `Target`. The rules for packages are in [part 13](https://github.com/tsoniclang/tsonic/blob/main/spec/current/lld/13-modules.md).

## 1. Files

| File | Owns | Excludes |
| --- | --- | --- |
| `command/main` | the start: makes the target, runs the shared command, ends with its code | everything else |
| `command/target` | the class that implements `Target`: which file answers which question | the answers |
| `command/settings` | the fields of `cil` in `tsonic.json` | `output`, which every target has |
| `command/describe` | the rows of the reader as calls of `Answer` | reading an assembly |
| `command/links` | the rows of the reader and the functions of C# files as links of the backend | which functions are reached |
| `command/manifest` | the text of `manifest.json` | its data, which `project/manifest` has |
| `command/create` | the files of `new` | |

`command` is the only folder that knows both `src` and `libraries`.

## 2. Settings

| Field | Default | Meaning |
| --- | --- | --- |
| `project` | the one `.csproj` in the root, if there is one | the project of the user with the packages of NuGet and the C# files. With several in the root the field is required. |
| `exports` | none | functions that code in C# calls: for each file a list of names. Only a package without `main` can have it. |
| `output` | `out/cil` | [part 13](https://github.com/tsoniclang/tsonic/blob/main/spec/current/lld/13-modules.md#3-form-of-a-package) of the specification |

    { "main": "src/main.ts", "targets": { "cil": { "project": "app.csproj" } } }

- The platform, the size, the instructions of the processor and other settings of the native program are in `Directory.Build.props` in the root (rule B3). MSBuild finds this file by itself for every project below.
- `global.json` of the user selects the SDK.
- There is no field that says whether a package can be trusted.

## 3. New packages

`tsonic-cil new` writes `tsonic.json`, `src/main.ts` or `src/index.ts`, and `app.csproj`: a library for `net11.0` that takes `src/**/*.cs` and leaves out the output and `node_modules`. The shared command decides which of them are written and leaves files alone that exist. A program without packages and C# files does not need the `app.csproj` and can remove it.

## 4. Check and build

| Function of `Target` | Here |
| --- | --- |
| `name`, `program`, `ending` | `cil`, `tsonic-cil` with its version, `.cs` |
| `input` | the bytes of a file as `InputBytes` of this backend, a `uint8[]` that is taken over |
| `configure` | the fields of section 2 |
| `installed` | the packages in `obj/project.assets.json`, with their folders |
| `describe` | the reader of [part 6](06-libraries.md), for the assemblies of the namespaces that are asked for; the assembly of the C# files |
| `emit` | links, C# files, the backend, the files of the output |
| `created` | the files of section 3 |

- **Before the command** the user runs `dotnet restore`, or `dotnet build` if the project has C# files (rule B8). If `obj/project.assets.json` is missing or older than the project file, the finding names the command to run.
- **`check`** ends after the findings. It writes nothing.
- **`build`** writes the folder of [part 1](01-output.md) and never starts the compiler of .NET (rule B1). Each assembly that the reader has read is named with `output.uses`.
- **The next step.** The target gives the line with `output.next`:

      dotnet build                      only with C# files
      tsonic-cil build
      dotnet publish out/cil

- **Version.** A target framework other than `net11.0` or later, an SDK before 11.0.100 and a platform that is not supported are `CIL_VERSION`, with both versions.
- A finding has a place in the source. For a file of a target it is the file `name.cil.ts`.

## 5. Manifest

| Field | Contents |
| --- | --- |
| `target`, `version` | `cil`, the version of `tsonic-cil` |
| `framework` | the target framework and the version of the reference pack |
| `start` | the assembly with the entry method, or nothing for a library |
| `files` | the files of the output |
| `exports` | for each exported function its module, name in Tsonic, type and method in .NET |
| `packages` | name, version and digest of each assembly that was described |

`command/manifest` writes the text itself, field by field. There is no general writer for JSON. The digests are also in the project file, whose step `CheckLibraries` compares them ([part 1](01-output.md)).

## 6. How the command is built

- `metadata`, `src`, `libraries` and `command` are written in Tsonic. The only code outside of the language is the runtime in C#, and the platform files of the shared compiler.
- **Until this backend can compile the compiler**, Node builds and runs the command.
- **After it**, the same sources are compiled by it: `tsonic-cil build` in this repository, then `dotnet publish`. No file is written a second time for this.
- **Installed** with `dotnet tool install tsonic-cil`: a native program for each platform. It needs neither Node nor npm (principle 6 in part 13).
- The reader of patterns is compiled in the same step to `Tsonic.Patterns.dll` ([part 4](04-functions.md), section 13), and lies beside `Tsonic.Runtime.dll` in the package.

## 7. Tests

| Proof | Group |
| --- | --- |
| packages that `check` and `build` accept and refuse; the files, the messages, the exit code; the printed lines build the program | command |
| `new` in an empty folder, and in one with a `.csproj` | command |
| another SDK, another framework, a project that was not restored | command |
| a library that changes between `tsonic-cil build` and `dotnet publish`: a changed body is refused; an unchanged one, and one that was changed and changed back, pass (K8) | command |
| The finished command is installed in a new folder in which `node` and `npm` cannot be found. It builds a program that uses `"System.IO"` and a small package, and the program gives the expected output. | command |
| the compiler that this backend built gives the same output, byte for byte, as the one on Node | command |
