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
| metadata | the format of .NET assemblies (ECMA-335): tables, heaps, signatures, reading and writing them. It imports nothing. `src/printer` and `libraries` use it. |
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
| D11 | Tasks of the first thread go on in its loop, tasks of other threads in the pool of .NET. What lives across a wait is `Sendable`, as today. | 4 | open: a rule that binds a task to its thread (A1), and an `await` of something that has ended (A6) |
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

The complete list. `test/structure` compares it with the disk in both directions. A file is added, moved or renamed here first. Every file is planned, *(not written yet)*. The mark is taken away file by file, in the commit that adds the file. The language of all files is Tsonic, except in `runtime` (C#) and `scripts` (JavaScript for Node).

    package.json, global.json    the pinned compiler and the pinned SDK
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
      reader.ts                  an assembly as tables that can be asked
    src/
      index.ts                   what a caller of the backend can use
      tree/
        rows.ts                  rows of one type with lists of them
        type.ts                  types of IL
        member.ts                references to fields and methods
        instruction.ts           instructions
        region.ts                blocks, protected regions, jump targets
        method.ts                inputs, locals, body, source lines
        definition.ts            types, fields, constant data
        tree.ts                  one assembly
      runtime/
        catalog.ts               types and methods of the runtime assembly
        framework.ts             types and methods of .NET that generated code uses
      printer/
        stack.ts                 the depth of the stack, and whether every way agrees
        body.ts                  the bytes of a method, short and long jumps, table of regions
        names.ts                 names of types and methods
        tables.ts                the tree as tables
        image.ts                 the file
        lines.ts                 the debug file
      layout/
        size.ts                  size of a type and where it has references
        shape.ts                 the .NET type of a closed type
        array.ts                 in place or a block
        absence.ts               how a type says that nothing is there
        union.ts                 number of each arm, which arms share bytes
        demand.ts                loans that need an address
        stored.ts                types and loans that are stored in objects, slots that need a cell
        lent.ts                  the form of each loan: value, reference or stored
        environment.ts           captures in the frame or in an object
        code.ts                  function types and interfaces as classes with code
        result.ts                result as a value or at an address
        shared.ts                whether and how owners are counted
        release.ts               types that have something to release
        layout.ts                the answers of all files
      selection/
        options.ts               what the caller selects
        reach.ts                 what the entries need
        modules.ts               names of modules and functions
        links.ts                 the table of links, and whether .NET can take the closed types
        threads.ts               whether a second thread can exist
        diagnostic.ts            why a program cannot be emitted
      emit/
        source.ts                the body that is translated, and the answers about it
        frame.ts                 locals, open values on the stack
        expression.ts            short functions that add instructions
        place.ts                 a place as a value or an address
        result.ts                from an operation to the slot of its result
        transfer.ts              move, copy, loan, store
        number.ts                arithmetic, comparison, conversion
        compute.ts               operands and checks of these
        union.ts                 tests, a value in a wider union
        build.ts                 objects
        array.ts                 fixed arrays
        list.ts                  lists
        slice.ts                 parts
        text.ts                  text and positions
        map.ts                   maps and sets
        step.ts                  how a loop goes on
        call.ts                  calls, inputs
        closure.ts               captures and function values
        view.ts                  interface values
        code.ts                  the classes with the code of functions and interfaces
        library.ts               a call of a library: conversions, delegates
        bridge.ts                a class of the program as an interface of a library
        control.ts               branches, loops, ways out
        regions.ts               which operations a protected region contains
        cases.ts                 the different lists of a region
        flags.ts                 the variables of conditional owners
        release.ts               one release, and lists of them
        protect.ts               `try`, `catch`, `finally`
        fault.ts                 failing operations and their place in the source
        wait.ts                  a body that can wait: the object, saving, going on
        close.ts                 closing a body that waits
        shared.ts                `Shared`, `Weak`, `Atomic`, `Mutex`
        constant.ts              constants and tables of numbers
        helper.ts                functions for one type: copy, release, equality
        lines.ts                 the source line of an instruction
        link.ts                  references to what a body uses
        body.ts                  one body, operation by operation
        module.ts                the types and methods of one module
      project/
        emission.ts              the order of the steps, and the result
        project-file.ts          the project file
        manifest.ts              the manifest
        start.ts                 the entry method
    libraries/
      find.ts                    from a name to the assemblies that have it
      assets.ts                  the list of resolved packages of a project
      assembly.ts                types of one assembly, forwarded types
      home.ts                    the module of a type, ids, names
      absence.ts                 what the attributes say about `null`
      safety.ts                  which way a member is known to be safe; loans, NativeAOT
      guarantees.ts              what the target states about the pinned framework, by name
      form.ts                    the Tsonic form of a .NET type, in each direction
      member.ts                  methods, properties, events, constructors, operators
      describe.ts                the answer: modules, declarations, facts, omissions
      link.ts                    the links for the backend
      native.ts                  the assembly of the C# files of a project
    runtime/                     C#
      Runtime.csproj
      Fault.cs                   the error, its categories, functions that throw
      Number.cs                  conversions with a check, remainder, shift
      NumberText.cs              numbers as text, and text as numbers
      Text.cs                    compare, find, split, join, trim, bytes
      Case.cs                    upper and lower, with the special cases of Unicode
      Position.cs                a place in a text
      List.cs                    a list
      Map.cs                     a map
      Set.cs                     a set
      Key.cs                     equality and hash of the types that can be keys
      Shared.cs                  owners that are counted, weak ones
      Mutex.cs
      Stored.cs                  loans that are stored in objects: place, slice, code
      Pending.cs                 the pending work of a release
      Wait.cs                    a task: state, who waits, result
      Loop.cs                    the loop of a thread
      Items.cs                   sequences
      LibraryTask.cs             a task of .NET as ours, and the other way
      Unknown.cs                 a value of a library without a type
      Copy.cs                    lists and texts from and to a library
      Start.cs                   around `main`: loop, message of an uncaught error, exit code
    command/
      main.ts                    gives the shared command line its target
    test/                        see part 7
      support/                   projects for the tests, running with the JIT and as a native program

Slices, lists, maps, text and iteration follow parts 15, 17 and 18 of the compiler.

**Files that may go away.** Part 0, section 7 of the compiler moves what every backend needs into the shared compiler: numbers of bodies and slots, the blocks of a body as a tree, the choice of releases, what the exports need, the comparison of links. When this exists, `selection/reach`, `emit/regions`, `emit/cases` and `emit/source` are compared with it. What it answers is taken out of this list in the commit that uses it, before the file is written here.
