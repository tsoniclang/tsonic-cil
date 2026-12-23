# 8. What the shared compiler needs

[Index](README.md)

What this backend asks the compiler, its design and its interface for. Each entry has the reason and an example. Compared with the design of the compiler at commit 2df41aa12. Group A is about rules and needs a decision, B adds something to `Program`, C is about the interface with the caller. The last section says what is **not** needed.

| | Request | When it is needed |
| --- | --- | --- |
| A1 | what may live across an `await`, and on which thread a task goes on | before the async part is built |
| A2 | an omitted overload with an input that no value of Tsonic fits | now, with `omittedInput` |
| A3 | functions with `ref` and `Span` on .NET, and unsafe functions with plain numbers | before the .NET reader |
| A4 | identity of a library where the platform allows one version only | now, with `instance` |
| A5 | fixed arrays: "in place" has a limit | in part 17, one sentence |
| A6 | an `await` of something that has ended | before the async part is built |
| A7 | C# files are compiled before the check | before the .NET reader |
| A8 | loops over a library that has no index | with "the supplier for iteration" |
| A9 | functions and handles that go to .NET: what the careful values forbid | before the .NET reader |
| A10 | the text of a library error with half of a pair | with `error.message` |
| B1 | the flow of loans as a table that every backend can ask | slice 3 |
| B2 | what lives across a wait: flags, sequences of loops, and loans of temporaries | slice 5 |
| B3 | one search for an entry of a map | with maps |
| B4 | one operation that joins a text from many parts | with text |
| B5 | line and column of a place in the source | slice 1 |
| B6 | a readable, unique name for each closed instance | slice 1 |
| B7 | operations of lists, maps and texts as data; two results without a type | with parts 17 and 18 |
| C1 | output files with bytes | slice 1 |
| C2 | cases that every backend can run | slice 1 |
| C3 | the values of `protocol` for .NET | with `protocol` |
| C4 | the suppliers of an interface of a library | with `stateSupplies` |
| C5 | a value of a library without visible fields | before the .NET reader |

## A. Rules

### A1. What may live across an `await`

**Today:** every value that lives across a wait has to be `Sendable` (part 9, section 6; SEND01), because the task could go on in another thread. A handle is sendable only if the target states it (part 14, section 4: careful value `no`). `Unknown` never is.

**Problem.** .NET does not say of any class whether two threads may use it. npm does not either. So no handle can live across an `await`:

    const client = new HttpClient();
    const first = await client.GetStringAsync(a);
    const second = await client.GetStringAsync(b);      // SEND01 at `client`

This is the ordinary async program on .NET and on Node.

**Proposal.** A task stays on the thread that started it. Then what lives across a wait needs no capability. `Sendable` is asked where something really goes to another thread: at a function that a library calls on another thread, at a value that is passed there. Whether a `Task` itself may be sent follows from what lives in it, or is `no` at first.

**Cost on .NET:** a queue for each thread (9.7 ns for each step, the pool of .NET takes 151 ns), and a program that needs several processors for its tasks starts several threads. `Shared` can keep its plain count more often. On JavaScript nothing changes.

**Alternative:** SEND01 stays, and the target must state for each class whether it is sendable. .NET has no data for that, so somebody would write lists of classes. Part 14, principle 3 forbids these.

### A2. An omitted overload that no value fits

**Today** (part 11): an omitted overload is ruled out by the number of inputs, or by an input whose known type cannot take the argument. "An unknown input rules nothing out."

**Problem.** `StringBuilder.Append` has an overload with one input of the type `ref AppendInterpolatedStringHandler`. This type has no form. If its input is unknown, every call with one input is refused:

    builder.Append("hello");       // LINK10, because of an overload that no program can call

**Proposal.** Say in part 11 that the type in `omittedInput(project, id, position, type)` can be `never`, and that it then rules the overload out for every argument at this position. The reader knows this for certain for pointers and `ref struct` types without a form. "Unknown" stays for an input that could take an argument, for example an open type with a bound.

### A3. `ref`, `Span` and unsafe functions on .NET

**Today** (part 14, section 6): a function with a `ref`, a `Span` or a pointer is left out, because the signature proves nothing. A function with numbers, texts and handles has `requires nothing`.

**Two problems.**
1. The second half is wrong. `Marshal.PtrToStringUni(nint)` has a number as its input and reads any memory. .NET 11 marks 239 public methods as unsafe that have neither a pointer nor a reference in their signature.
2. The first half leaves out 2,257 public methods that .NET 11 itself guarantees to be safe, among them those that read or write bytes without a copy: `Stream.Read(Span<byte>)`. Part 17, section 5 expects an input `ReadOnlySpan<int>` to be a slice without a copy, which contradicts part 14.

**Proposal.** The row ".NET" becomes: "In a module that follows version 2 of the memory safety rules, `requires` is `nothing` if the function has no attribute `RequiresUnsafe`. Where a loan can go follows from the rules of C# for references. In every other module, functions with a reference, a span, a pointer or an address as a number are left out." Details in [part 6](06-libraries.md), section 5.

### A4. One version of a library

**Today** (part 11): "`instance` is one installed copy of a package or a library. Two copies of the same version in different places are two instances." Part 14, section 2: "A target that cannot guarantee this for its output refuses the program."

**On .NET** a program can load one version of an assembly. NuGet selects it for the whole project before the compiler runs, so there is never a second copy. And a namespace is not in one library: `"System.IO"` has types from several assemblies, and packages can add some. So the instance of a namespace cannot be "one installed copy of a package".

**Proposal.** One sentence in part 11: the caller chooses what an instance is, and it can be the whole set of libraries that the platform has selected for the project. Then `instance` is the same for all described modules on .NET, for example `net11.0#<digest of the selection>`. **To check:** nothing in the compiler may expect that the instance of a described module belongs to one package, for example in messages.

### A5. Fixed arrays have a limit in place

**Today** (part 17, section 1): `int32[3]` stands "in place: in the variable or in the object that contains it. No heap where the platform has such values."

**On .NET** a value type of 64 KB or more cannot be an element of an array, and the stack of a thread of the pool has 1.5 MB. `new uint8[1000000]()` in a function would end many programs.

**Proposal.** Part 17 says: "in place up to a size that the platform sets, and a block with one owner above it. No program can notice the difference except by its speed." .NET sets 4,096 bytes.

### A6. An `await` that does not have to wait

The design does not say whether `await t` lets other tasks run if `t` has ended. In JavaScript every `await` does. A program can see the difference in the order of its output:

    async function a(): Task<void> { print("1"); await ready(); print("2"); }
    async function b(): Task<void> { print("3"); }
    const x = a(); const y = b();         // 1 2 3, or 1 3 2

**Proposal.** The language says: an `await` of a task that has ended goes on at once, and `await f()` runs `f` as a call until it has to wait. The same for a step of `for await`. **Reason:** 0.2 ns and no memory, against at least 9 ns with the tasks of .NET.

### A7. C# files are compiled first

**Today** (part 13, section 8): `dotnet restore`, then `tsonic-cil build`, then `dotnet publish`, which also compiles the native files (B2).

**Problem.** Section 4 says that a missing function in a native file is an error of the target at the declaration. With this order nobody can see it: reading C# needs a C# compiler. The native compiler of .NET accepts a call of a missing method: it prints a line and the program fails when it runs. This was tried. Also `nameItem` needs the id of the real function, which only the compiled assembly has.

**Proposal.** For a project with C# files the first step is `dotnet build` (which contains the restore). Then the reader checks each declaration against the compiled assembly, like every other library. Rule B1 stays: `tsonic-cil` starts no compiler. In the table of part 13, section 8, the column "Before" changes, and B2 gets the exception.

### A8. Loops over a library without an index

**Today:** `for…of` takes an `Indexed`, a `Sequence`, a `Map`, a `Set` or a text (part 15). Part 14, section 7 says for iteration: "the interface that `for…of` uses".

**Problem.** Of the 121 public types of .NET 11 with `IEnumerable<T>`, 98 have no index: `Dictionary`, `HashSet`, `Queue`, the result of `File.ReadLines` and of `Directory.EnumerateFiles`. They can only be gone through with an enumerator. This has no form today, so a program cannot loop over them at all.

    for (const line of File.ReadLines(path)) { … }                       // no form
    for (const line of File.ReadLines(path).GetEnumerator()) { … }       // proposed

**Proposal.** An external function can have the result `Sequence<T>` or `AsyncSequence<T>`. The link says how a step and the close are made (.NET: `MoveNext`, `Current`, `Dispose`). A step can fail. The items are values that cross. The loop of the language needs nothing new, and neither does the program: `GetEnumerator` is a member with its own name. JavaScript has the same case with its iterators.

**Second point.** `Indexed<T>` has `at(…): borrow<T, this>`. A handle never gives a loan of its inside (part 14, section 5), and the indexer of .NET returns a value. So a class like `List<T>` of .NET cannot supply `at` literally. Part 14, section 7 already copies a number or a text there. **Proposal:** a supplier from a library may return the value, and the compiler puts it into the slot of the round, which the loan then names.

### A9. Functions and handles that go to .NET

.NET says nothing about when a function is called, how often, and on which thread. So the careful values hold for every one. This is right, and it forbids the following:

| Program | Why refused |
| --- | --- |
| `names.ForEach((x) => { total += x; })` | the calls could overlap, and the function changes what it has captured |
| `names.Sort((a, b) => order.IndexOf(a) - order.IndexOf(b))` with a handle `order` | the function can be called on another thread, and a handle is not sendable |
| `list.Add(Unknown.from(client))` with a handle `client` | part 15, section 6: a handle can become an `Unknown` only if its class is `Shareable`. No class of .NET says so. |

- The last row means that no handle of .NET can ever be passed to an input of the type `object`. This includes logging with arguments and all collections of `object`.
- **The way out that exists:** a C# file with a small function and a `rules.json` that states `calls` for it.
- **To decide:** whether that is enough. If A1 is accepted, one more step is possible for `Unknown`: a handle may become an `Unknown` without `Shareable`, because the library already has the object and could use it on another thread in any case, through every other name for it. The rule of today does not prevent that, it only hides one of the names.

### A10. The text of a library error with half of a pair

A text from a platform with half of a surrogate pair is refused at the boundary, so the operation fails (part 18). The text of a library error comes from the platform as well. If it were refused, the first error would be lost and another one would take its place.

**Proposal.** In the text of an error, each half pair becomes the character U+FFFD. JavaScript has the same case.

## B. `Program`

### B1. The flow of loans

**What is needed.** For each storage that can hold a loan (an input, a result, a local, a field, a capture, an element, an input of a function type or of an interface member), where its loan is passed on to, and what is done through it. This backend asks three questions:

1. Is the whole referent replaced through this loan? If not, a function that is lent for change can keep its captures in the frame:

        function each(items: int32[], f: mut<(x: int32) => void>): void { … f(item) … }
        each(items, (x) => { total += x; });      // no object, because `each` never stores into `f`

2. Does the loan reach storage in an object, such as an element of a list or a function that leaves its frame? Then it is a pair of an object and a distance, and its slot needs a cell ([part 2](02-loans-and-releases.md), section 3).
3. Which arrows reach only places that call them?

**Why shared.** `layout/loan-nodes` and `layout/loan-scan` of the backend for JavaScript build this graph for its first question. Every backend whose language distinguishes addresses would write the same scan of all operations again. The HLD of the compiler, section 9, says that this belongs in the frontend.

**Proposal.** `program/loan-flow`: the nodes, the edges and the direct uses of each node, computed when a backend asks. The answers (address or not, pair or not) stay in each backend.

### B2. What lives across a wait

`live(operation)` has the places and whether each one is an owner. A backend that saves them itself also needs:

- **Flags** of conditional owners that are asked later. Today a backend has to find out itself which flags are read after the wait.
- **The sequence of a loop.** `for (const x of numbers()) { await save(x); }` is allowed, and the loop owns the sequence. The same for the inner sequence of `yield*`. If they are slots in core, `live` covers them. If they stay inside `Loop`, `live` has to name them. Loops over arrays, maps and texts need nothing, because a wait inside them is refused (SUSPEND03).
- **Pending values** of a finalizer that waits: the slot of a result (there today as `Continuation.value`), and which way is pending.
- **A loan of a temporary.** Part 9, section 5 allows one: in `use(new P(1), await step())` the loan of `P` lives across the wait. A managed reference cannot be saved. The backend has to make the loan again and needs the place that it refers to. The compiler knows it ("exactly one operation fills the slot"). `LivePlace` should have a field `lent: PlaceId | null`.

### B3. One search for an entry of a map

    if (counts.has(word)) counts[word] += 1;

Part 18 promises one search here. If core has two built-in calls, each backend has to prove it again.

**Proposal.** An operation `Find { result: Slot, map: Place, key: Operand }`. Its result is a slot of the type "entry of this map or none", which only the backend can read. `has` is a test of this slot, and `m[k]` is a place with the step `EntryStep(slot)`. The compiler uses the same slot for both where nothing in between can change the map or the key. JavaScript keeps its entry object in the slot, .NET a reference.

For an entry that may be missing, `m.set(k, v)` stays one built-in call with one search.

### B4. Joining a text from many parts

    const line = "page " + number + " of " + name;       // both are texts
    const same = `page ${count} of ${name}`;             // `count` is a number

**Problem.** Two parts at a time make one text for each `+`, and each one copies everything before it. .NET can measure all parts first and make one text.

**Proposal.** One operation `Join { result, parts: Run<Operand> }`. A chain of `+` between texts and a template both become one `Join`. A part can be a text, a number or a boolean, and is not made into a text before: three parts and a number take 20 ns and 56 bytes, with a text for the number 22 ns and 95 bytes. The order of evaluation does not change, because a part is a value that was computed before.

### B5. Line and column

`site(origin)` gives a module and two offsets. The debug file of .NET needs the line and the column of thousands of places, and an uncaught error shows them. After the check the source text is gone. **Proposal:** each `Module` in `Program` has the offsets at which its lines begin, and one function gives line and column for a `Site`. `diagnostics/location` has this calculation already.

### B6. Names of instances

A stack trace, a debugger and a profile show the name of a method. `Instance.name` is `combine` for all instances. **Proposal:** one function that writes the closed type arguments and static arguments: `combine<int32, Point>`, `Matrix<3, 4>.get`. It needs the names of types, which the compiler has for its messages. A backend decides which characters its platform allows.

### B7. Operations of lists, maps and texts

For parts 17 and 18, each operation as a constant with its closed type, like `BuiltInTarget` today, and for each one:
- whether **this** use can fail (`fails`), as for `Bound`. So a position that is known to belong to its text needs no comparison (part 18 says that only the checked program may decide this), and a `slice` with known ends no check.
- whether the element is moved, copied or lent, as a slot with its content.

No operation should be described by the name of a function that a backend has to recognise.

**Two results have no type yet:** `a.split(at)` lends two halves at once, and an entry of a map has a key and a value, "both lent from the map itself, there is no object for the pair". For a backend, two result slots of one operation are best: two references, no object. If an entry can be passed to a function as a whole, it is a class with two loans, and part 18 has to name it.

## C. Interface with the caller

### C1. Bytes

The result of this backend is an assembly. The files that a backend returns to `command` need contents as bytes, or as a text. Today the backend for JavaScript returns only texts (`project/files`).

### C2. Cases for every backend

The whole programs with their expected output are in `tsonic-js` and use functions of JavaScript to print. **Proposal:** a folder of cases in `tsonic` that is made for all backends. Each program uses three external functions with fixed names and contracts: `note(text: string)`, `noteNumber(value: float64)` and one that always fails. Each backend supplies them. The expected output stands beside the program.

### C3. `protocol` for .NET

What `Task<T>` of .NET can state, for the design of the fact in part 9:

| | |
| --- | --- |
| at the call | the function runs until its first wait. It can fail at the call or through the task. |
| inputs | kept until the task ends, also after a close |
| it settles | on any thread. The target brings it to the thread of the program. |
| close | ends the waiting only. The work goes on. |
| a result that nobody receives | is dropped without a release. A target cannot call `Dispose` on it, because it does not know who else has the object. |
| an error after the close | is ignored |
| how often it can be awaited | `Task<T>`: any number. `ValueTask<T>`: once. |

### C4. The suppliers of an interface of a library

    class ByLength implements IComparer<string> { Compare(a: string | null, b: string | null): int32 { … } }
    names.Sort(new ByLength());

.NET needs a class that implements all methods of the interface, with the exact identities. `stateSupplies` covers a class of the library. For a class of the program, the `Delivery` has to give, beside each function, **the id of the requirement** that it supplies, also for inherited interfaces. Requirements that are `provided` and not implemented are missing in the list, and that must be visible.

### C5. Values of a library without visible fields

`DateTime`, `Guid` and `decimal` are plain data that can be copied, but their fields are private. Part 14, section 5 says for `value`: "visible fields as in any class". **Proposal:** a class of the category `value` can have no visible fields. It has methods and can be copied. `new DateTime(2026, 12, 23)` is a call of the library.

## Not needed

| | Why |
| --- | --- |
| instances for each known arrow (`each` with its arrow put in) | the native compiler does it for up to three arrows of one type: 0.45 ns with two bodies, 0.21 ns with the body put in by hand |
| instances with a common body | each closed instance is a method. .NET would share only those over classes, and those would take twice the time. |
| the state machine of a waiting body as a shared step | with B2, the rest is about regions of IL. The note of 2026-12-22 asked for it. |
| a list of plain releases | they are in the plan with their mark, and are skipped |
| a second way to pass errors | exceptions were measured against results: 2.4 ns and 3.3 ns for each step without a failure |
