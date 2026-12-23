# High-level design

[Index](README.md)

## 1. Task

The backend turns a checked `Program` of the shared compiler into a program for .NET. The result is compiled to native code by NativeAOT. There is no other way to run it that has to work: an ordinary `dotnet run` works too and is used for debugging, but no decision is made for the JIT.

| | |
| --- | --- |
| Input | `Program` (part 0 of the compiler), which is closed: no open type, no choice of an overload, no decision about ownership is left |
| Output | an assembly with its debug file, a project file, the runtime assembly, a manifest |
| .NET | 11 and later. SDK 11.0.100 is the first one that is supported. |
| Platforms | Linux x64 is tested first. Other platforms need no change in the design, but they are refused until their tests run. |

The backend decides how a value looks and how an operation is written. It never decides whether a program is right, when something is released, or whether something is copied, moved or lent. It knows no library.

## 2. Principles

1. **Compared with C#.** For each form there is a program that a good C# programmer would write by hand. Ours must not take more time or memory than that one. Each table in the design names this program. Where ours is slower today, the text says so.
2. **Values stay values.** A class is a .NET value type, an array of a small size stands in its place, a loan is a managed reference. An object is made only where the program itself needs one: a `@reference` class, a list, a map, a `Shared`, a function that leaves its frame, a task that really waits.
3. **.NET never decides.** IL is written so that no second set of rules for ownership can refuse or change it. The collector only gives memory back. It decides no release.
4. **One form for one closed type** in the whole program. No conversion at a call.
5. **A static program.** No reflection, no `dynamic`, no code that is made at run time. Everything that NativeAOT cannot do is left out of the descriptions of libraries.

## 3. Stages

    Program -> selection -> layout -> emit -> tree -> printer -> assembly, debug file
    project runs these steps and gives the files

| Folder | Owns |
| --- | --- |
| tree | IL as data: types, methods, instructions, protected regions |
| runtime | the list of what the runtime assembly offers |
| printer | tree to bytes. The only place that knows the file format. |
| layout | the form of types, loans, functions, results |
| selection | what is emitted, which links are used, whether each link is there |
| emit | operations to the tree, one file for each group of operations |
| project | the order of the steps, the project file, the manifest |

The folders, their order and what one may import are in the [HLD of the compiler](https://github.com/tsoniclang/tsonic/blob/main/spec/current/HLD.md), section 9. Beside `src` there are:

| Folder | Owns |
| --- | --- |
| metadata | the format of .NET assemblies (ECMA-335): tables, heaps, signatures, reading and writing them. It uses only its own files and shared base and platform types. Outside the printer and reader, only instruction and signature definitions are visible. |
| libraries | the reader that describes a .NET library for the checker. It imports nothing from `src`, and `src` nothing from it. |
| runtime | the runtime in C#, a project of its own. It is compiled when the backend is built, not when a program is built. |

## 4. Decisions

Each has its reason and its measurement in the part that is named. "Approval" marks those that Jeswin or the design of the compiler has to confirm.

| | Decision | Part | |
| --- | --- | --- | --- |
| D1 | The output is an assembly (`.dll` with `.pdb`), written directly. No IL text and no `ilasm`. | 5 | approval |
| D2 | Program code has one method for each closed instance. .NET generics are used only for the runtime and for libraries. | 3 | |
| D3 | A class is a value type. A class with a loan is a `ref struct`, or an ordinary value type if a value of it is stored in an object. | 1, 2 | |
| D4 | A loan is a managed reference. A loan that is stored in an object is the object, the distance in it, and a length for a slice. Which one is decided for the whole program, from the place that stores it back to the origin. | 2 | |
| D5 | A result over 16 bytes is written to an address that the caller gives. | 3 | |
| D6 | Fixed arrays up to 4 KB stand in place, larger ones are one block. | 1 | accepted |
| D7 | A list is a block and a count, in place at its owner. A map is one block of entries and one table. | 1 | |
| D8 | A function value and an interface value are two words: the data and an object with the code. Lent ones allocate nothing. | 3 | |
| D9 | An error is a .NET exception. The text of a library error is read by a filter, at the throw. | 3 | |
| D10 | A task runs in the frame of its caller. An object is made at the first wait that is not over yet. .NET's own `async` is not used. | 4 | |
| D11 | One loop per starting thread. Worker completions reach the owner through checked delivery. | 4 | Owner affinity decided in shared part 9 section 6. Ready-await ordering remains A6. |
| D12 | The runtime is written in C# and shipped as one assembly. NativeAOT leaves out what a program does not use. | 5 | |
| D13 | Libraries are read from their metadata by a reader written in Tsonic. No library is loaded. | 6 | accepted |
| D14 | A function is described if its module follows the memory safety rules of .NET 11, then also with `ref` and `Span`; if it belongs to the pinned framework; or if a C# file with `rules.json` states it. A function of any other package is described with a condition, so each call is acknowledged with `unsafe`; its steps that have no call in the source are left out. A project cannot trust a library by a setting. | 6 | decided |
| D15 | A native C# file is compiled first, and its assembly is checked like any library. `publish` compares all assemblies again. | 6, 5 | accepted |
| D16 | Every `struct` of a library is a handle without `===`. Nothing is claimed about its copies or threads. | 6 | decided, also for `DateTime` and other types that are values in fact |
| D17 | Releases that the compiler makes need a bounded stack. Types that contain themselves are released in a loop. | 2 | open: decision of Jeswin for all targets (A13). Calls fit the same design. |

## 5. What is not supported at first

| | Until |
| --- | --- |
| Windows, macOS, ARM | their tests run |
| generic classes of .NET, and classes that implement interfaces of .NET | part 14 of the compiler supports type parameters and interfaces in the head of a class of a library |
| functions of the program as inputs of a .NET library | part 14 of the compiler supports a function that can be called on another thread. Before that, a C# file with `rules.json` can take a function that it calls on the same thread, one call at a time. |
| a library for C#: a caller in C# that uses functions of a Tsonic program | after slice 8. The entries are written already with .NET types where they fit. |
| calling a library function that needs a class of the program as a base class | never (decided on 2026-12-23) |

What the backend cannot do ends with a message that has a code `CIL…`, the place in the source and the reason. No file is written then.

| Code | Reason |
| --- | --- |
| CIL01 | a class is larger than .NET allows for a value, or its size cannot be known where a limit depends on it (part 1, sections 2 and 3) |
| CIL02 | a link is missing, double or does not fit the closed types (part 6) |
| CIL03 | two versions of one assembly are needed. A .NET program can load only one. |
| CIL04 | a native C# file does not have the declared function (part 6) |
| CIL05 | the selected platform is not supported |
| CIL06 | a loan would have to be stored in an object, and the object that it points into is not known, as for a `Span` of a library (part 2) |

## 6. Directory structure

The complete list. `test/structure` compares it with the disk in both directions. A file is added, moved or renamed here first. A file that is only planned has the mark *(not written yet)*. The commit that adds the file takes it away. The language of all files is Tsonic, except in `runtime` (C#) and `scripts` (JavaScript for Node).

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

    metadata/                    the format of .NET assemblies
      bytes.ts                   bytes that grow, numbers with the low byte first
      tables.ts                  the tables and their columns
      heaps.ts                   texts, bytes and identities
      numbers.ts                 compressed numbers, indexes into several tables
      signature.ts               types and signatures as bytes, in both directions
      opcode.ts                  the instructions of IL: bytes, operand, effect on the stack
      attribute.ts               the value of an attribute
      root.ts                    directory of streams in a metadata root
      reader.ts                  an assembly as tables that can be asked *(not written yet)*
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
        array.ts                 in place or a block *(not written yet)*
        absence.ts               how a type says that nothing is there *(not written yet)*
        union.ts                 number of each arm, which arms share bytes *(not written yet)*
        demand.ts                loans that need an address *(not written yet)*
        stored.ts                types and loans that are stored in objects, slots that need a cell *(not written yet)*
        lent.ts                  the form of each loan: value, reference or stored *(not written yet)*
        environment.ts           captures in the frame or in an object *(not written yet)*
        code.ts                  function types and interfaces as classes with code *(not written yet)*
        result.ts                result as a value or at an address
        shared.ts                whether and how owners are counted *(not written yet)*
        release.ts               types that have something to release *(not written yet)*
        layout.ts                the answers of all files
      selection/
        options.ts               what the caller selects
        modules.ts               names of modules and functions
        links.ts                 the table of links, and whether .NET can take the closed types
        threads.ts               whether a second thread can exist *(not written yet)*
        diagnostic.ts            why a program cannot be emitted
      emit/
        source.ts                the body that is translated, and the answers about it
        frame.ts                 locals, open values on the stack
        place.ts                 a place as a value or an address
        result.ts                from an operation to the slot of its result
        transfer.ts              move, copy, loan, store
        number.ts                arithmetic, comparison, conversion
        compute.ts               operands and checks of these
        union.ts                 tests, a value in a wider union *(not written yet)*
        build.ts                 objects
        array.ts                 fixed arrays *(not written yet)*
        list.ts                  lists *(not written yet)*
        slice.ts                 parts *(not written yet)*
        text.ts                  text and positions *(not written yet)*
        map.ts                   maps and sets *(not written yet)*
        step.ts                  how a loop goes on *(not written yet)*
        call.ts                  calls, inputs
        closure.ts               captures and function values *(not written yet)*
        view.ts                  interface values *(not written yet)*
        code.ts                  the classes with the code of functions and interfaces *(not written yet)*
        library.ts               a call of a library: conversions, delegates *(not written yet)*
        bridge.ts                a class of the program as an interface of a library *(not written yet)*
        control.ts               ways out of a body
        cases.ts                 the different lists of a region *(not written yet)*
        flags.ts                 the variables of conditional owners *(not written yet)*
        release.ts               one release, and lists of them
        protect.ts               `try`, `catch`, `finally` *(not written yet)*
        fault.ts                 failing operations and their place in the source
        wait.ts                  a body that can wait: the object, saving, going on *(not written yet)*
        close.ts                 closing a body that waits *(not written yet)*
        shared.ts                `Shared`, `Weak`, `Atomic`, `Mutex` *(not written yet)*
        constant.ts              constants and tables of numbers
        helper.ts                functions for one type: copy, release, equality *(not written yet)*
        lines.ts                 the source line of an instruction
        link.ts                  references to what a body uses
        body.ts                  one body, operation by operation; branches and loops
        module.ts                the types and methods of one module
      project/
        emission.ts              the order of the steps, and the result
        project-file.ts          the project file
        manifest.ts              the manifest
        start.ts                 the entry method
    libraries/
      find.ts                    from a name to the assemblies that have it *(not written yet)*
      assets.ts                  the list of resolved packages of a project *(not written yet)*
      assembly.ts                types of one assembly, forwarded types *(not written yet)*
      home.ts                    the module of a type, ids, names *(not written yet)*
      absence.ts                 what the attributes say about `null` *(not written yet)*
      safety.ts                  which way a member is known to be safe; loans, NativeAOT *(not written yet)*
      guarantees.ts              what the target states about the pinned framework, by name *(not written yet)*
      form.ts                    the Tsonic form of a .NET type, in each direction *(not written yet)*
      member.ts                  methods, properties, events, constructors, operators *(not written yet)*
      describe.ts                the answer: modules, declarations, facts, omissions *(not written yet)*
      link.ts                    the links for the backend *(not written yet)*
      native.ts                  the assembly of the C# files of a project *(not written yet)*
    runtime/                     C#
      Runtime.csproj
      Fault.cs                   the error, its categories, functions that throw
      Number.cs                  conversions with a check, remainder, shift
      NumberText.cs              numbers as text, and text as numbers *(not written yet)*
      Text.cs                    compare, find, split, join, trim, bytes *(not written yet)*
      Case.cs                    upper and lower, with the special cases of Unicode *(not written yet)*
      Position.cs                a place in a text *(not written yet)*
      List.cs                    a list *(not written yet)*
      Map.cs                     a map *(not written yet)*
      Set.cs                     a set *(not written yet)*
      Key.cs                     equality and hash of the types that can be keys *(not written yet)*
      Shared.cs                  owners that are counted, weak ones *(not written yet)*
      Mutex.cs *(not written yet)*
      Stored.cs                  loans that are stored in objects: place, slice, code *(not written yet)*
      Pending.cs                 the pending work of a release *(not written yet)*
      Wait.cs                    a task: state, who waits, result *(not written yet)*
      Loop.cs                    the loop of a thread *(not written yet)*
      Items.cs                   sequences *(not written yet)*
      LibraryTask.cs             a task of .NET as ours, and the other way *(not written yet)*
      Unknown.cs                 a value of a library without a type *(not written yet)*
      Copy.cs                    lists and texts from and to a library *(not written yet)*
      Start.cs                   around `main`: loop, message of an uncaught error, exit code
    command/
      main.ts                    gives the shared command line its target *(not written yet)*
    test/                        see part 7
      cases.test.mjs             named shared programs and runtime results
      layout.test.mjs            checked sizes, padding and rejected use sites
      pending.txt                reviewed names of cases awaiting a later slice
      printer.test.mjs           IL and metadata checks
      structure.test.mjs         dependency, size and inventory checks
      architecture/
        rules.ts                 backend import and choice rules
      cost/
        run.mjs                  native comparison driver
        slice1.cs                hand-written comparison
        slice1.ts                corresponding Tsonic program
      printer/
        client.ts                builds sample assemblies
      programs/
        matrix.ts                matrix values
        primes.ts                loops
        tick.ts                  repeated calls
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

Slices, lists, maps, text and iteration follow parts 15, 17 and 18 of the compiler.

**What the compiler answers.** Numbers of bodies and slots, the blocks of a body as a tree, the order of its operations, what the entries need, the nesting of temporaries, the name of an instance and the line of a place come from `program` of the shared compiler. A `Program` has only what its roots reach, so everything in it is written. The choice of releases is compared with `emit/cases` when the shared compiler has it, before that file is written here.
