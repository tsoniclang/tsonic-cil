# 1. Output

## 1. Directory structure

The complete list. `test/structure.test.mjs` compares it with the disk in both directions. A file is added, moved or renamed here first. A file that is only planned has the mark `(not written yet)`, and the commit that adds the file takes the mark away. The language of the files is Tsonic, except for the runtime, which is C#, and for `scripts` and the tests, which are JavaScript for Node.

    package.json                 package entry points and scripts
    package-lock.json            locked development dependencies
    global.json                  the pinned SDK
    compiler/
      target.d.ts                the functions of the package for a caller in JavaScript
    scripts/                     how this repository is built, until it is compiled by itself
      build.mjs                  the compiler and the runtime into `dist`
      target.mjs                 what the released compiler is told about this backend
      target-sources.mjs         the files that are compiled
      runtime.mjs                compiles the runtime
      patterns.mjs               compiles the shared reader of patterns to an assembly (not written yet)
      unicode.mjs                the tables of Unicode 17.0 as C# (not written yet)

    metadata/                    the format of .NET assemblies
      bytes.ts                   bytes that grow, numbers with the low byte first
      tables.ts                  the tables and their columns
      heaps.ts                   texts, bytes and identities
      numbers.ts                 compressed numbers, indexes into several tables
      signature.ts               types and signatures as bytes, in both directions
      opcode.ts                  the instructions of IL: bytes, operand, effect on the stack
      attribute.ts               the value of an attribute
      root.ts                    directory of streams in a metadata root
      reader.ts                  an assembly as tables that can be asked (not written yet)
    src/
      index.ts                   what a caller of the backend can use
      tree/
        rows.ts                  rows of one type with lists of them
        type.ts                  types of IL
        member.ts                references to fields and methods
        instruction.ts           instructions, jump targets, protected regions
        method.ts                inputs, locals, body, source lines
        definition.ts            types, fields, constant data
        tree.ts                  one assembly
      runtime/
        catalog.ts               types and methods of the runtime assembly
        framework.ts             types and methods of .NET that generated code uses
        NumberText.cs            numbers as text, and text as numbers (not written yet)
        Text.cs                  compare, find, split, join, trim, bytes (not written yet)
        Case.cs                  upper and lower (not written yet)
        Position.cs              a place in a text (not written yet)
        List.cs                  a list (not written yet)
        Map.cs                   a map (not written yet)
        Set.cs                   a set (not written yet)
        Key.cs                   equality and hash of the types that can be keys (not written yet)
        Shared.cs                owners that are counted, weak ones (not written yet)
        Mutex.cs                 a mutex and its guard (not written yet)
        Stored.cs                loans that are stored in objects: place, slice, code (not written yet)
        Pending.cs               the pending work of a release (not written yet)
        Task.cs                  a task: state, who waits, result (not written yet)
        Loop.cs                  the loop of a thread (not written yet)
        Sequence.cs              sequences and async sequences (not written yet)
        LibraryTask.cs           a task of .NET as ours, and the other way (not written yet)
        Unknown.cs               a value of a library without a type (not written yet)
        Copy.cs                  lists and texts from and to a library (not written yet)
        Pattern.cs               `RegExp`, `Match`, and their operations (not written yet)
        PatternCode.cs           from the text of a pattern to its steps (not written yet)
        PatternSearch.cs         finding a match with these steps (not written yet)
        PatternTables.cs         reading the tables of characters (not written yet)
        Unicode.cs               the tables of Unicode 17.0, made by `scripts/unicode.mjs` (not written yet)
      printer/
        stack.ts                 the depth of the stack, and whether every way agrees
        jumps.ts                 code whose jumps get the short form where it reaches
        forms.ts                 short forms for slots, and for loads and stores of numbers and objects
        order.ts                 the rows of fields and methods, together for each type
        tokens.ts                how code and tables refer to types and to other assemblies
        body.ts                  the bytes of a method, table of regions
        names.ts                 names of types and methods
        tables.ts                types, fields and methods as tables
        identity.ts              repeatable identity from the bytes of an image
        image.ts                 the file
        lines.ts                 the debug file
      layout/
        size.ts                  size of a type and where it has references
        shape.ts                 the .NET type of a closed type
        array.ts                 in place or a block (not written yet)
        absence.ts               how a type says that nothing is there (not written yet)
        union.ts                 number of each arm, which arms share bytes (not written yet)
        loan.ts                  the form of each loan: value, reference or stored (not written yet)
        loan-demand.ts           loans that need an address (not written yet)
        loan-stored.ts           types and loans that are stored in objects, slots that need a cell (not written yet)
        environment.ts           captures in the frame or in an object (not written yet)
        view.ts                  function types and interfaces as classes with code (not written yet)
        result.ts                result as a value or at an address
        counts.ts                whether and how owners are counted (not written yet)
        release.ts               types that have something to release (not written yet)
        layout.ts                the answers of all files
      selection/
        options.ts               what the caller selects
        modules.ts               names of modules and functions
        exports.ts               functions for callers in C#, and whether their types fit (not written yet)
        links.ts                 the table of links, and whether .NET can take the closed types
        threads.ts               whether a second thread can exist (not written yet)
        diagnostic.ts            why a program cannot be emitted
      emit/
        source.ts                the body that is translated, and the answers about it
        frame.ts                 locals, open values on the stack
        place.ts                 a place as a value or an address
        result.ts                from an operation to the slot of its result
        transfer.ts              move, copy, loan, store
        number.ts                arithmetic, comparison, conversion
        compute.ts               operands and checks of these
        union.ts                 tests, a value in a wider union (not written yet)
        build.ts                 objects
        parts.ts                 taking values apart, halves, a field of several members (not written yet)
        array.ts                 fixed arrays (not written yet)
        list.ts                  lists (not written yet)
        slice.ts                 parts (not written yet)
        text.ts                  text and positions (not written yet)
        map.ts                   maps and sets (not written yet)
        pattern.ts               patterns and matches (not written yet)
        iterate.ts               how a loop over a value goes on (not written yet)
        call.ts                  calls, inputs
        closure.ts               captures and function values (not written yet)
        view.ts                  interface values (not written yet)
        code.ts                  the classes with the code of functions and interfaces (not written yet)
        library.ts               a call of a library (not written yet)
        convert.ts               values that cross to and from a library (not written yet)
        unknown.ts               tests and values of `Unknown` (not written yet)
        bridge.ts                a class of the program as an interface of a library (not written yet)
        control.ts               ways out of a body
        cases.ts                 the different lists of a region (not written yet)
        flags.ts                 the variables of conditional owners (not written yet)
        release.ts               one release, and lists of them
        protect.ts               `try`, `catch`, `finally` (not written yet)
        fault.ts                 failing operations and their place in the source
        suspend.ts               a body that can wait: the object, saving, going on (not written yet)
        closing.ts               closing a body that waits (not written yet)
        shared.ts                `Shared`, `Weak`, `Atomic`, `Mutex` (not written yet)
        constant.ts              constants and tables of numbers
        helper.ts                functions for one type: copy, release, equality (not written yet)
        lines.ts                 the source line of an instruction
        link.ts                  references to what a body uses
        body.ts                  one body, operation by operation; branches and loops
        module.ts                the types and methods of one module
      project/
        emission.ts              the order of the steps, and the result
        project-file.ts          the project file
        manifest.ts              the manifest
        start.ts                 the entry method
    libraries/                   the reader that describes a .NET library, part 6
      find.ts                    from a name to the assemblies that have it (not written yet)
      assets.ts                  the list of resolved packages of a project (not written yet)
      assembly.ts                types of one assembly, forwarded types (not written yet)
      homes.ts                   the module of a type, ids, names (not written yet)
      absence.ts                 what the attributes say about `null` (not written yet)
      safety.ts                  how a member is known to be safe; loans, NativeAOT (not written yet)
      guarantees.ts              what the target states about the pinned framework, by name (not written yet)
      forms.ts                   the Tsonic form of a .NET type, in each direction (not written yet)
      signatures.ts              methods, properties, events, constructors, operators (not written yet)
      describe.ts                the answer: modules, declarations, facts, omissions (not written yet)
      links.ts                   the links for the backend (not written yet)
      native.ts                  the assembly of the C# files of a project (not written yet)
    runtime/                     what exists of the runtime; it moves to `src/runtime`
      Runtime.csproj             the project of the runtime
      Fault.cs                   the error, its categories, functions that throw
      Number.cs                  conversions with a check, remainder, shift
      Start.cs                   around `main`: loop, message of an uncaught error, exit code
    command/                     the target for the shared command line, part 7
      main.ts                    the first function of `tsonic-cil` (not written yet)
      target.ts                  the class that implements `Target` (not written yet)
      settings.ts                the fields of this target in `tsonic.json` (not written yet)
      describe.ts                questions to the reader, and its answer (not written yet)
      links.ts                   from the ids of the reader to the links of the backend (not written yet)
      manifest.ts                the assemblies of a build with their digests (not written yet)
      create.ts                  the files of `new` (not written yet)
    test/                        see part 8
      structure.test.mjs         dependency, size and inventory checks
      printer.test.mjs           IL and metadata checks
      layout.test.mjs            checked sizes, padding and rejected use sites
      cases.test.mjs             named shared programs and runtime results
      pending.txt                reviewed names of cases awaiting a later slice
      runtime.test.mjs           the catalog against the assembly, and the runtime alone (not written yet)
      programs.test.mjs          whole programs, built as a user builds them (not written yet)
      libraries.test.mjs         the reader against assemblies (not written yet)
      command.test.mjs           `new`, `check`, `build`, and the tools of .NET after them (not written yet)
      architecture/
        rules.ts                 backend import and choice rules
      cost/
        probes/                  the programs of the measurements, named after their first id
          A1_forms/              one project for the ten files below
            A1_Arrays.cs         A1 to A7
            A1_Arrays2.cs        A1 to A7, results at an address
            E1_Errors.cs         E1 to E4
            F11_Structs.cs       F11 to F14
            F3_Codes.cs          F3, F5 to F7
            F3_Functions.cs      F3, F4, F8 to F10
            forms.csproj
            L1_Lists.cs          L1 to L6, F1, F2
            M1_Maps.cs           M1 to M6
            Program.cs
            T3_Tasks.cs          T2 to T6
            X1_Texts.cs          X1 to X5, K16
          Bench.cs               the clock that they share
          E14_consts/            E14, K13
            consts.csproj
            Program.cs
          E5_regions/            E5 to E8
            gen.py
            rel.ilproj
          E9_drop/               E9 to E12, K7
            drop.csproj
            Program.cs
          F15_shapes2/           F15, P4
            Program.cs
            shapes.csproj
          K10_missing/           K10
            missing.il
            missing.ilproj
          K11_flow/              K11, K12
            flow.il
            flow.ilproj
          K14_numbers/           K14 to K16
            numbers.csproj
            Program.cs
          K8_check/              K8
            app/
              app.csproj
              Program.cs
            lib/
              lib.csproj
              render.cs
          K9_lines/              K9: reads the debug file
            pdbcheck.csproj
            Program.cs
          N1_names/              N1, N2
            names.csproj
            Program.cs
          N3_rules/              N3, N9
            Program.cs
            rules.csproj
          N4_packages/           N4 and N8
            il/
              il.csproj
              Program.cs
            join.py
            list.py
            scan/
              Program.cs
              scan.csproj
            verify.sh
          N7_marks/              N7
            names.csproj
            Program.cs
          O1_writer/             O1 to O4: writes the assembly and the IL
            Program.cs
            writer.csproj
          O3_assembly/           O3, O4, K9
            many.csproj
          O3_text/               O1 to O3
            many.ilproj
          O5_hello/              O5, O6
            hello.csproj
            Program.cs
          O7_reader/             O7, N5, N6, N10
            Program.cs
            reader.csproj
          P1_loops/              P1 to P3, V8
            loops.csproj
            Program.cs
          T1_tasks/              T1, T2, T5, T6
            Late.cs
            Program.cs
            rasync.csproj
          T7_loop/               T7 to T9, X6
            loop.csproj
            Program.cs
          V1_unions/             V1 to V5
            Program.cs
            unions.csproj
          V6_shapes/             V6, T10
            Program.cs
            shapes.csproj
          V7_stored/             V7, E13, K1 to K6
            Program.cs
            stored.csproj
          V9_limits/             V1, V3, V9, V10
            limits.csproj
            Program.cs
        run.mjs                  native comparison driver
        slice1.cs                hand-written comparison
        slice1.ts                corresponding Tsonic program
      libraries/
        Sample.cs                a library with every row of part 6 (not written yet)
        sample.csproj            its project (not written yet)
      printer/
        client.ts                builds sample assemblies
      programs/
        matrix.ts                matrix values
        primes.ts                loops
        tick.ts                  repeated calls
        releases.ts              every way out, with the order of its releases (not written yet)
        loans.ts                 stored loans and slices (not written yet)
        absence.ts               values that look like nothing (not written yet)
        threads.ts               counts, locks and late results (not written yet)
        tasks.ts                 tasks and sequences that wake and close each other (not written yet)
        patterns.ts              matches, groups and positions (not written yet)
      runtime/
        Checks.cs                the runtime called from C# (not written yet)
      support/
        compile.mjs              emit and write the assembly
        dotnet.mjs               invoke the SDK
        frontend.mjs             compiler and corpus access
        host.mjs                 lifetime and protocol of the JIT test host
        host/
          Calls.cs               invoke test entries
          Listing.cs             inspect assembly metadata
          Program.cs             read requests and write results
          host.csproj            host build inputs

A file has at most 600 lines and preferably at most 500, tests and the runtime included. Each has one subject.

## 2. Imports

    tree -> runtime -> printer -> layout -> selection -> emit -> project

A folder of `src` imports itself and the folders in front of it. There are no circles between files. The rules are in `test/architecture/rules.ts` and are checked with the shared rules of the compiler.

| Folder | From the shared compiler | From `metadata` |
| --- | --- | --- |
| `tree`, `runtime` | `@base/`, `@platform/` | `opcode`, `signature` |
| `printer` | `@base/`, `@platform/` | everything |
| `layout`, `selection`, `emit`, `project` | also `@program/`, `@core/`, `@types/`, `@syntax/operators`, `@names/standard`, `@source/project` | `opcode`, `signature` |
| `metadata` | `@base/`, `@platform/` | itself |
| `libraries` | `@base/`, `@platform/`, and the interface of part 11 of the specification | everything |
| `command` | the shared folder `command`, the interface, `src/index`, `libraries` | nothing |

- `src` and `libraries` do not import each other. `metadata` is a folder of its own because the printer writes the format and the reader reads it.
- Nothing in `src` reads source text, names of the checker or typed trees.
- A set of fixed values has one owner: `DefinitionForm` in `tree/definition`, `Handling` in `tree/instruction`, `Passing` in `layout/result`, `TargetCode` in `selection/diagnostic`, `OpCode` in `metadata/opcode`. No other file makes a value of it.

## 3. What is read from Program

`Program` is closed: no open type, no overload to choose, no question about ownership ([part 0](https://github.com/tsoniclang/tsonic/blob/main/spec/current/lld/00-core-and-program.md) of the specification, section 7). It contains only the functions that its roots reach, so each of them is written. The type table is the exception: it can have rows that nothing uses, also open types and classes without a layout. They give no output and no message ([part 2](02-values.md), section 12).

| Question | Answer in Program | Read by |
| --- | --- | --- |
| Which modules, and under which name? | `rows.modules`; the last one can be the module of the language (`language()`), which has an empty key and gets the name `Tsonic.Language` here | `selection/modules` |
| Which functions? | `rows.instances`, `rows.closures`, each with signature, form and body | `selection/modules`, `emit/module` |
| Can a body wait, does it give a sequence? | `form.waits`, `form.yields`; both hold for an async sequence | `layout/result`, `emit/suspend` |
| Which one starts? | `main`, and its signature: a waiting `main` has a task as its result | `project/start` |
| What do other callers see? | `rows.entries` | `selection/exports`, `project/manifest` |
| Fields, order, reference class, category | `rows.classLayout`, `rows.recordLayout`, `rows.interfaceLayout`, `rows.fields` | `layout/shape`, `layout/size` |
| Can it be copied? | `copies(type)` | `emit/helper` |
| What does a release do? | `rows.cleanup(type)`: the hook, then the parts in their order | `layout/release`, `emit/release` |
| Constants | `rows.constants`, `rows.moduleConstants`, `rows.changes` for a filled array | `emit/constant`, `emit/place` |
| Who fulfils an interface? | `rows.deliveries` | `emit/code`, `emit/bridge` |
| External functions | `rows.externals`: module, name, closed application, signature, rules | `selection/links`, `emit/library` |
| Blocks of a body | `Outline`, `written` in `program/order` | `emit/source` |
| Numbers of slots over all bodies | `SlotSpace` of `BodyList` | `layout/loan` |
| Can control reach what follows an operation? | `completes` in the facts of each operation. IL needs it: behind the call of a function that never returns there is no `ret`, and the end of the method must not be reachable. | `emit/body` |
| Can an operation stand where its result is used, and is it needed at all? | `lateNesting(contents, code)`: `nests`, `spares` | `emit/source`, `emit/frame` |
| Which copy for an input is not needed? | `Verified.spare(copy)`: the place stays as it is until the call has ended | `emit/transfer` |
| Can an environment, an object behind an interface or a frame lie in its function? | `Stays`, `Frames` | `layout/environment`, `emit/suspend` |
| Can an owner of a `Shared` reach another thread? | `SharedOwners` | `layout/counts`, `selection/threads` |
| Which types have a release, which can fail, which can contain each other? | `Releasing` | `layout/release` |
| What is released on each way out, and in which region? | `Releases`, `Exits`, `Regions`, `Numbers` | `emit/release`, `emit/cases` |
| Which link belongs to an external function? | `Supply` | `selection/links` |
| What does a type contain? | `TypeContents` | `layout/loan-stored`, `layout/release` |
| Where does a loan come from, and what is done through it? | `LoanFlow`, `LoanSources` | `layout/loan`, `layout/loan-demand`, `layout/loan-stored` |
| What does an entry need? | `Reach` | `selection/exports` |
| Place and line | `site(origin)`, `position(module, offset)` | `emit/lines`, `emit/fault`, `selection/diagnostic` |
| Names for people | `textOfInstance`, `textOfType`, the name of a slot, whose text can be missing | `selection/modules`, `printer/lines` |

`Callers` says which functions need the loop of the thread or a constant that is made once. It is not used here: .NET has static fields and fields of a thread, so no function gets them as an input.

What the shared compiler does not answer yet is a row in [`docs/work.md`](../../work.md), section 3. It is never worked out here a second time.

`emit/source` holds the body that is translated together with these answers. `Source.directResult(): SlotId | null` gives the slot whose value a body returns directly, or null if there is none.

## 4. Tree

One tree for the whole assembly, because types refer to each other in all directions. Rows refer to each other by `Id`.

| File | Types |
| --- | --- |
| `type` | `ClrType` is one of: `PlainType` for the primitive ones, `DefinedType` for one of this assembly, `ImportedType` for one of another, `ReferenceType`, `BlockType` for an array of .NET, `InstanceType` for a generic type with its arguments |
| `member` | `Signature`, `MethodKey` and `FieldKey` for this assembly, `ImportedMethod` for others, `Callee` for both |
| `instruction` | `Group` for instructions in order, `Region` with its `Handling` (catch, finally or fault), `Target` for a jump. `Instruction` has one class for each kind of operand: `Plain`, `WithNumber`, `WithBits`, `WithLocal`, `WithInput`, `Jump`, `Invoke`, `WithField`, `WithType`, `WithText`, and `Mark` for a place in the source |
| `method` | `MethodBody` with locals and instructions, `Method` with inputs, result and whether it may be inlined |
| `definition` | `Definition` with its form (module, value type, value type that stays on the stack, object), `FieldRow`, constant data |
| `tree` | `Tree`: all of them for one assembly, and the assemblies that it names |

`emit` makes instructions in the order of the stack. It gives a wanted name to a local, a method and a type, and never makes a name unique.

## 5. Printer

It turns the tree into bytes: an assembly and its portable debug file.

| File | Owns |
| --- | --- |
| `tokens`, `order` | how code and tables refer to types and members. A row is made when it is used first. |
| `stack` | the depth of the stack at each instruction. Two ways to one target with different depths are a defect of `emit` and stop the build. |
| `body`, `jumps`, `forms` | instructions as bytes: the short form where it reaches, the table of regions from the inner one to the outer one |
| `names` | the final names, section 6 |
| `tables` | all types, methods and fields as rows in the order that the format asks for |
| `image`, `identity` | the file, with an identity made from its contents. The same program gives the same bytes. The native compiler takes it as a program only without the mark of a library. |
| `lines` | the debug file: for each instruction with a `Mark` the file, line and column; the names of locals |

**Why an assembly and not IL text.** Text needs `ilasm` and `Microsoft.NET.Sdk.IL` from NuGet, one for each platform, in every build, and takes longer (measurement O1). The writer needs the format of assemblies, but so does the reader of libraries, and both share `metadata`. What is lost: the output cannot be read in an editor. Tools such as ILSpy show it, and `test/support/host/Listing.cs` prints it for the tests.

**Why IL and not C#.** Three things that the compiler has proved cannot be written in C#: a reference to a value that holds references itself, an array in place of such values, and a returned reference that the rules of C# do not follow. `fault` regions do not exist there either. `csc` would be one more compiler, with its own time and its own messages.

**Coded indexes.** An index of the format that can point into several tables stores the position of the table in a fixed order. `Schema.member(set, position)` in `metadata/tables` gives the table for a position. A position that the format leaves free is skipped when the width is decided. Only the bytes of the file have the tags of the format.

**The debugger.** The native compiler writes our lines into its own debug information, so a native debugger shows the Tsonic source (tried).

## 6. Names

- Each module of the program is a static class named after its path: `text/render.ts` of the application is `text.render`. A module of a library has the name of the library in front. The module of the language is `Tsonic.Language`. The classes of a module are public types beside it.
- Names of the source stay as they are. .NET accepts every text as a name, so nothing is escaped.
- `combine` stays `combine`, an instance is `combine<int32>`, a method of a class `Box<int32>.get`: the names of the compiler for people. A function that `code` has made has no name in the source and gets `code`. A record gets its type as the source would write it: `{ age: int32, name: string }`.
- **A constant of a class** is a field of the class of its module with both names: `Math.PI`. `Program` gives the class beside the name. A caller in C# cannot write such a name and has no need to: only functions are for callers in C# ([part 6](06-libraries.md), section 11).
- **Several constructors, methods or static functions of one name in a class** are methods of the module like every other pair with one name, and get `_1`, `_2` by the rule below. The overloads of .NET are not used: two of ours can have equal inputs there, such as two enums, or a loan and a copy of a number.
- A slot can have a name without a text. Such a local has no name in the debug file.
- The second member with the same wanted name in one type gets `_1`, the next one `_2`.

`printer/names` decides this. `Unique.of(group, wanted)` keeps the wanted name for the first claim in a group, which is the owning type. After that it takes the first free name of `wanted_1`, `wanted_2` and so on. For each wanted name it remembers the last number, because names are never given back; starting at 1 each time would need over two billion steps for 65,537 methods named `f`. Requests `f, f_1, f, f, f_2` in one type give `f, f_1, f_2, f_3, f_2_1`.

## 7. Runtime

A C# project in this repository, compiled when the backend is built and delivered as `Tsonic.Runtime.dll`.

| Choice | Reason |
| --- | --- |
| C# and not Tsonic | it is the code that needs `Lock`, `Interlocked`, exceptions, tasks of .NET and references into objects |
| one assembly and not the C# files that a program needs | no C# compiler runs in a build, which saves about a second. The native compiler leaves out what nobody calls. |
| generic | one source for a list and a map. The native compiler makes one body for each value type. |

**Rules for it:** no knowledge of a single library; no reflection; nothing is registered at the start; no thread is started; every method that generated code calls is in `src/runtime/catalog.ts` with its signature, and a test compares the catalog with the assembly in both directions.

| Files | Contents | Part |
| --- | --- | --- |
| `Fault` | the exception, the categories of the language with their fixed texts, one method for each that throws | 4 |
| `Number`, `NumberText` | conversions with a check; text in the notation of the language; `parse` | 4, 2 |
| `Text`, `Case`, `Position` | what .NET has with other rules: order by characters, upper and lower, trimming, half pairs, UTF-8, positions | 2 |
| `List`, `Map`, `Set`, `Key`, `Shared`, `Mutex` | | 2 |
| `Stored`, `Pending` | stored loans; the list of pending work of a release | 3 |
| `Task`, `Loop`, `Sequence`, `LibraryTask` | | 5 |
| `Pattern…`, `Unicode` | the engine for patterns | 4 |
| `Unknown`, `Copy` | | 6 |
| `Start` | the first method of a program: makes the loop, calls `main`, prints an uncaught error | 5 |

A second assembly, `Tsonic.Patterns.dll`, is the shared reader of patterns, compiled by this backend when the backend is built. Only a program with `new RegExp` refers to it ([part 4](04-functions.md), section 13).

`src/runtime/framework.ts` is the list of the types and methods of .NET itself that generated code names. Each is stated once, with its assembly.

## 8. Selection

`CilOptions` is what the caller selects: the name of the assembly, the assemblies that links refer to, one `LinkRow` for each external function, and the functions for callers in C#. The command fills it from the reader ([part 6](06-libraries.md)) and from `tsonic.json` ([part 7](07-command.md)).

**Links.** `selection/links` finds the link of each row of `rows.externals` by its id, through one index, and checks before anything is written:

- there is exactly one link for the id;
- the signature of the .NET method fits the closed signature of the operation: the number of inputs, and for each input and the result the form of [part 6](06-libraries.md), section 5. A `mut` input is a reference, and a lent result is a reference.

Everything else is `CIL_LINK` at the first use of the function in the program.

**Exports.** `selection/exports` takes the entries that the settings name for callers in C#. Every input and the result need a form that C# can use; the table is in [part 6](06-libraries.md), section 11. Without one the result is `CIL_EXPORT` at the declaration.

**Modules.** Private modules and files for a target need nothing: `Program` has one module, whichever file it came from.

**Threads.** `selection/threads` answers whether a second thread can exist in this program ([part 5](05-tasks-and-threads.md), section 10).

**Refusals.** `selection/diagnostic` owns the codes and makes the message with the place. All refusals of a program are found before the first byte is written, and no file is written then. `HLD.md` section 5 has the list of the codes.

## 9. Files of a build

    out/cil/
        Tsonic.Program.csproj    the project that .NET builds
        Tsonic.Program.dll, .pdb the program as IL, with its source lines
        Tsonic.Runtime.dll       the runtime
        Tsonic.Patterns.dll      only with `new RegExp`
        manifest.json            entries and the versions that belong together, part 7

`project/emission` runs selection, layout, emit and printer in this order and gives the files. `dotnet publish out/cil` makes the native program. `dotnet run --project out/cil` runs the same assembly with the JIT, for a debugger; no decision of the design is made for the JIT.

**The project file**

    <Project>
      <Import Project="Sdk.props" Sdk="Microsoft.NET.Sdk" />
      <PropertyGroup>
        <AssemblyName>Tsonic.Program</AssemblyName>
        <PackageId>Tsonic.Program</PackageId>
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
      <Target Name="CoreCompile" …>        copies the assembly and its debug file to where .NET expects them
    </Project>

- **The name.** `project/project-file` has it as a constant: `Tsonic.Program`, for the project, the assembly and the native program. All other files get it from there. It cannot be `app` or the name of the package: the project of the user and the output would then have one name, .NET stops with `Ambiguous project name`, and two assemblies with one name cannot be in one program (K17).
- The file sets `AssemblyName` and `PackageId` itself. Otherwise a value of the user in `Directory.Build.props` would hold for both projects and give them one name again (K17).
- **Open:** a library for callers in C# needs a name of its own, because a C# program could not use two libraries called `Tsonic.Program`. It is decided before exports are built ([`docs/work.md`](../../work.md), slice 11).
- Names that begin with `Tsonic.` belong to the output. If the project of the user, or an assembly that it brings, is called `Tsonic.Program`, `Tsonic.Runtime` or `Tsonic.Patterns`, `libraries/find` refuses it with `CIL_VERSION` and names it. So the names can never meet.
- This is an ordinary project whose step for a compiler copies a file.
- **The same libraries in both steps.** `dotnet publish` finds its libraries again and can also compile the C# files of the user again. `CheckLibraries` computes the digest of each assembly that .NET is about to use (`GetFileHash` of MSBuild) and compares it with the one that the program was checked against. A difference stops the build before the native compiler runs, with the names of the libraries. Tried with a C# library: an unchanged one, and one that was changed and changed back, pass; a changed method body is refused.
- **The project of the user**, `app.csproj` in this example, stands in the root and is a library with the NuGet packages and the C# files. It is referred to only if it exists. A program without packages needs only `tsonic.json`.
- **Settings for the native program**, such as the platform, the size or the instructions of the processor, are in `Directory.Build.props` in the root. MSBuild finds this file by itself for every project below. `tsonic.json` has no field for them (rule B3 in [part 13](https://github.com/tsoniclang/tsonic/blob/main/spec/current/lld/13-modules.md) of the specification).
- `global.json` of the user selects the SDK. An SDK before 11 ends with the message of .NET itself.

**The start.** `project/start` writes the method that .NET starts. It calls `Start.Run` of the runtime with `main`; [part 5](05-tasks-and-threads.md), section 11, says what happens there.

## 10. Tests

The groups are in [part 8](08-tests.md). For this part:

- `structure`: the list in section 1, the imports in section 2, the length of files and functions.
- `printer`: small trees by hand. Jumps of both lengths, regions in regions, a method that is too large for the short header, the debug file, the same bytes twice, and two assemblies with 65,534 and 65,537 methods. One type cannot have that many methods, so they are in two modules, and both begin with the name `f` again.
- `printer`: every table written and read again. The reader against the metadata library of .NET, on all reference assemblies.
- `runtime`: the catalog against the assembly.
- `programs`: each file of a build is used by `dotnet publish`.
