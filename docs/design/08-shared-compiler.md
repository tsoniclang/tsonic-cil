# 8. What the shared compiler needs

[Index](README.md)

What this backend asks the compiler, its design and its interface for. Each entry has the reason and an example. Compared with the design of the compiler at commit 2df41aa12, and corrected after the review of 2026-12-23 (letters A-413 to A-415). Group A is about rules, B adds something to `Program`, C is about the interface with the caller. The last section says what is **not** needed.

| | Request | State |
| --- | --- | --- |
| A1 | tasks that stay on their thread | proposal for Jeswin. SEND01 stays in the coming PR. |
| A2 | an omitted overload with an input that no value of Tsonic fits | accepted |
| A3 | functions with `ref` and `Span`, unsafe functions with plain numbers | accepted, with the limits of [part 6](06-libraries.md), section 5 |
| A4 | identity of a library where the platform allows one version only | accepted: the caller chooses the instance |
| A5 | fixed arrays: "in place" has a limit | accepted for part 17 |
| A6 | an `await` of something that has ended | open, Jeswin decides. JavaScript keeps its queue for now. |
| A7 | C# files are compiled before the check | accepted for part 13 |
| A8 | loops over a library that has no index | the form is accepted. Left out until its protocol is defined. |
| A9 | functions and handles that go to .NET | the careful values stay |
| A10 | the text of a library error with half of a pair | accepted |
| A11 | **who states that an unmarked function of .NET is safe** | **new, open** |
| A12 | an opaque value whose copies may share something | new, open |
| A13 | releases with a bounded stack | open, Jeswin decides for all targets |
| B1 to B7 | shared answers of `Program` | accepted: built before the slice that needs them |
| C1, C2, C4 | bytes as output, cases for every backend, suppliers of an interface | open |
| C3 | the values of `protocol` for .NET | input for the design of `protocol` |
| C5 | a value of a library without visible fields | accepted |

## A. Rules

### A1. What may live across an `await`

**Today:** every value that lives across a wait has to be `Sendable` (part 9, section 6; SEND01), because the task could go on in another thread. This stays in the coming PR, and [part 4](04-tasks-and-threads.md) works with it.

**What this means on .NET.** .NET does not say of any class or opaque value whether two threads may use it. So none can live across an `await`:

    const client = new HttpClient();
    const start = DateTime.UtcNow();
    const first = await client.GetStringAsync(a);
    const second = await client.GetStringAsync(b);      // SEND01 at `client`, and at `start` if it is used later

**Proposal for Jeswin.** A task stays on the thread that started it. Then what lives across a wait needs no capability. The conditions of the review belong to the proposal:

1. **Loans.** A loan inside of an owned input is refused today only because its type is not `Sendable`. The check for loans at a wait has to refuse it by itself, also after type arguments are put in, in captures, in interface values, in a way out that is pending, and in something that only a cleanup uses. The same example is wrong on one thread: an async function gets an `owned<View>` of a local, waits, the caller releases the local, and the view is used.
2. **Tasks do not travel.** `Task` and `AsyncSequence` are neither `Sendable` nor `Shareable` at first, also inside other types and functions. Today `Task<void>` is `Sendable`, and closing it on another thread would run its cleanup with a handle that belongs to the first one.
3. **Everything happens on the thread of the task:** going on, closing, giving the result, releasing. Another thread can only leave a sendable value or a sign. It never runs a release for the task.
4. All checks where something really goes to another thread stay.
5. A thread without a loop that starts a task needs a rule.

**Cost on .NET:** a program that needs several processors for its tasks starts several threads. **Gain:** the two lines above, and no `Interlocked` for the state of a task.

### A2. An omitted overload that no value fits

**Problem.** `StringBuilder.Append` has an overload with one input of the type `ref AppendInterpolatedStringHandler`. This type has no form. If its input is unknown, every call with one input is refused:

    builder.Append("hello");       // LINK10, because of an overload that no program can call

**Accepted:** the type in `omittedInput(project, id, position, type)` can be `never`. It rules the overload out for every argument at this position. The reader states it only if it is proved that nothing can produce the type: for pointers, and for a `ref struct` without a form that no described function returns. A form that is not supported yet is no proof, and then there is no row. A call without an optional argument does not ask about its position.

### A3. `ref`, `Span` and unsafe functions on .NET

**Today** (part 14, section 6): a function with a `ref`, a `Span` or a pointer is left out, because the signature proves nothing. A function with numbers, texts and handles has `requires nothing`.

**Two problems.**
1. The second half is wrong. `Marshal.PtrToStringUni(nint)` has a number as its input and reads any memory. .NET 11 marks 239 public methods as unsafe that have neither a pointer nor a reference in their signature.
2. The first half leaves out 2,257 public methods that .NET 11 itself guarantees to be safe, among them those that read or write bytes without a copy: `Stream.Read(Span<byte>)`. Part 17, section 5 expects an input `ReadOnlySpan<int>` to be a slice without a copy, which contradicts part 14.

**Accepted, with limits.** The mark counts for the module that defines the member, and the attribute at the exact member and accessor. Where the rules are missing, nothing is proved, also not for the first kind of functions. That is A11. Memory safety, where a loan goes, and who has access are three questions ([part 6](06-libraries.md), section 5).

### A4. One version of a library

**Today** (part 11): "`instance` is one installed copy of a package or a library. Two copies of the same version in different places are two instances." Part 14, section 2: "A target that cannot guarantee this for its output refuses the program."

**On .NET** a program can load one version of an assembly. NuGet selects it for the whole project before the compiler runs, so there is never a second copy. And a namespace is not in one library: `"System.IO"` has types from several assemblies, and packages can add some. So the instance of a namespace cannot be "one installed copy of a package".

**Accepted:** the caller chooses what an instance is. On .NET it is the set of libraries that the platform has selected for the project, for example `net11.0#<digest of the selection>`. The link keeps the assembly that defines a type and the one that forwards it. Two types with one full name are left out. Tsonic packages stay separate instances.

### A5. Fixed arrays have a limit in place

**Today** (part 17, section 1): `int32[3]` stands "in place: in the variable or in the object that contains it. No heap where the platform has such values."

**On .NET** a value type of 64 KB or more cannot be an element of an array, and the stack of a thread of the pool has 1.5 MB. `new uint8[1000000]()` in a function would end many programs.

**Accepted** as a sentence for part 17: "in place up to a size that the platform sets, and a block with one owner above it. No program can notice the difference except by its speed." .NET sets 4,096 bytes. Loans count with their stored size ([part 1](01-values.md), section 3).

### A6. An `await` that does not have to wait

The design does not say whether `await t` lets other tasks run if `t` has ended. In JavaScript every `await` does. A program can see the difference:

    async function a(): Task<void> { print("1"); await ready(); print("2"); }
    async function b(): Task<void> { print("3"); }
    const x = a(); const y = b();         // 1 2 3, or 1 3 2

Not only the order: with the queue, the caller can close `x` before `2` is printed. Both forms are described in [part 4](04-tasks-and-threads.md), section 2. **To decide by Jeswin,** the same for all targets:

| | At once | Through the queue |
| --- | --- | --- |
| cost on .NET | 0.2 ns, 0 bytes | about 30 ns, 160 bytes |
| JavaScript | its own tasks have to change | as now |
| other tasks | wait until this one really waits | run in between |

If "at once" is chosen, the text has to say it for a result, for an error, for a step of `for await`, and what holds when the ended task is awaited inside of a function that another task called. In both forms a long chain of ready results needs a bounded stack, and all checks at an `await` stay.

**My recommendation** is "at once", for the cost. Until it is decided, .NET would follow JavaScript, so that one program does not print two different things.

### A7. C# files are compiled first

**Today** (part 13, section 8): `dotnet restore`, then `tsonic-cil build`, then `dotnet publish`, which also compiles the native files (B2).

**Problem.** Section 4 says that a missing function in a native file is an error of the target at the declaration. With this order nobody can see it. The native compiler of .NET accepts a call of a missing method: it prints a line and the program fails when it runs. This was tried. Also `nameItem` needs the id of the real function, which only the compiled assembly has.

**Accepted:** for a project with C# files the first step is `dotnet build`. `tsonic-cil` starts no compiler. `dotnet publish` compares the assemblies with those that were checked ([part 5](05-output.md), section 5).

### A8. Loops over a library without an index

**Problem.** Of the 121 public types of .NET 11 with `IEnumerable<T>`, 98 have no index: `Dictionary`, `HashSet`, `Queue`, the result of `File.ReadLines` and of `Directory.EnumerateFiles`. A program cannot loop over them today.

    for (const line of File.ReadLines(path).GetEnumerator()) { … }

**Accepted form:** an external function can have the result `Sequence<T>`. **It is left out until the shared design defines its protocol:** making it, a step, the end, leaving early, which error wins, and that `Dispose` runs once. The answers of .NET are in [part 6](06-libraries.md), section 8. A sequence whose close can wait (`IAsyncEnumerable<T>`) stays out.

**An indexer that returns a value** can back the loan of one round and never supplies `Indexed.at`. For this `for…of` needs a way to take a source with a count and a function that returns a value, stated by the description. The class does not implement `Indexed<T>`.

### A9. Functions and handles that go to .NET

.NET says nothing about when a function is called, how often, and on which thread. So the careful values hold for every one, and this stays. What it forbids:

| Program | Why refused |
| --- | --- |
| `names.ForEach((x) => { total += x; })` | the calls could overlap, and the function changes what it has captured |
| `names.Sort((a, b) => order.IndexOf(a) - order.IndexOf(b))` with a handle `order` | the function can be called on another thread, and a handle is not sendable |
| `list.Add(Unknown.from(client))` with a handle `client` | a handle can become an `Unknown` only if its class is `Shareable`. No class of .NET says so. |

The way out is a C# file with a small function and a `rules.json` that states what the author knows. For the last row, the function takes the handle itself.

### A10. The text of a library error with half of a pair

A text from a platform with half of a surrogate pair is refused at the boundary, so the operation fails (part 18). If the text of a library error were refused, the first error would be lost.

**Accepted:** in the text of a foreign error, each half pair becomes the character U+FFFD. The error itself stays. For every other text the check stays.

### A11. Who states that a function of .NET is safe

**Problem.** The review is right that a missing mark proves nothing: `Marshal.PtrToStringUni(nint)` shows that a plain number can be an address. In .NET 11, 9 modules follow the rules for memory safety. They have 25,417 of the public methods. The other 24,057 have no statement, among them all of `Console`, `List<T>`, `Dictionary`, `HttpClient`, `Regex` and `JsonDocument`. By part 14 an operation without `requires` is left out. So this program is refused:

    import { Console } from "System";
    Console.WriteLine("hello");              // LINK10: the library does not say whether this is safe

The same holds for every package of NuGet that was compiled without the new rules, which is nearly every one today.

**Proposal.** The project states which assemblies it trusts, in the settings of the target:

    { "targets": { "cil": { "trusted": ["System.Console", "System.Collections"] } } }

- It means: a function of these assemblies with only numbers, texts, truth values, handles, functions and values in its signature requires nothing. What has a reference, a span, a pointer, `nint` or `nuint` stays out.
- The statement is made by the one who is responsible for the program, stands in one place, and can be searched for. The compiler and the target name no library.
- It says nothing about threads, loans or copies.
- `tsonic-cil new` can write the assemblies of .NET itself into a new project, if Jeswin wants to trust them in general.

**Alternatives:** a C# file for every call, which nobody would do for `Console.WriteLine`; or a general statement of the target for old modules, which is the guess that the review refuses.

### A12. An opaque value whose copies may share something

A `struct` of .NET with hidden fields is copied by the platform at every assignment. Whether the two copies are independent, nobody says. It is not a `value` (claims independence), not an `owner` (cannot be copied), and not exactly a `handle` (has no object, `===` does not compare two objects, and methods can change it in place).

    const a = source.Token;       // CancellationToken, a struct with a hidden reference
    const b = a;                  // when `source` is cancelled, both have changed

**Used until then:** the rules of a handle, without `===`, with `mut` for a receiver that a method can change. **Proposal:** say in part 14, section 5 that a `handle` can be a value of the platform, and which two rules differ. The fact `copies` for owners (S7 of Mojo) does not cover this, because it needs an independent copy.

### A13. Releases with a bounded stack

A release that the compiler makes must not need one frame for each level of the data. This backend does it with a loop and a list of pending work ([part 2](02-loans-and-releases.md), section 6): 1,000,000 levels work, and the release is up to 1.6 times slower than calls for types that contain themselves. Which types these are follows from `cleanup(type)` and should be one shared answer: the groups of types whose release can reach itself.

## B. `Program`

All of B are accepted as shared answers of `Program`. What depends on the platform, such as sizes and forms, stays in each backend.

### B1. The flow of loans

**What is needed.** For each storage that can hold a loan (an input, a result, a local, a field, a capture, an element, an input of a function type or of an interface member), where its loan comes from, step by step, and what is done through it. This backend asks:

1. **Does something that is made from this loan need an address?** Backwards to the origin, through results, loans of loans, captures, interface members and function types. An answer for one method of an interface is an answer for all that one call can reach.

        function firstTwo(a: int32[3]): borrow<Slice<int32>, a> { return a.slice(0, 2); }     // `a` must not be a copy

2. **Does it reach an object?** Backwards in the same way.
3. **Can an arrow, or a copy or a part of it, exist after the call that made it has ended?**
4. **Is the whole referent replaced through this loan?** If not, a function that is lent for change can keep its captures in the frame:

        function each(items: int32[], f: mut<(x: int32) => void>): void { … f(item) … }
        each(items, (x) => { total += x; });      // no object

Each step has to say whether it stays in the same object (a field, an arm, an element in place) or goes into another one (an element of a list, a field of a `@reference` object, a referent).

**Why shared.** `layout/loan-nodes` and `layout/loan-scan` of the backend for JavaScript build this graph for its first question. Every backend whose language distinguishes addresses would write the same scan of all operations again. The HLD of the compiler, section 9, says that this belongs in the frontend.

**Proposal.** `program/loan-flow`: the nodes, the edges and the direct uses of each node, computed when a backend asks. The forms that follow from them stay in each backend.

### B2. What lives across a wait

`live(operation)` has the places and whether each one is an owner. A backend that saves them itself also needs:

- **Flags** of conditional owners that are asked later. Today a backend has to find out itself which flags are read after the wait.
- **The sequence of a loop.** `for (const x of numbers()) { await save(x); }` is allowed, and the loop owns the sequence. The same for the inner sequence of `yield*`. If they are slots in core, `live` covers them. If they stay inside `Loop`, `live` has to name them. Loops over arrays, maps and texts need nothing, because a wait inside them is refused (SUSPEND03).
- **Pending values** of a finalizer that waits: the slot of a result (there today as `Continuation.value`), and which way is pending.
- **A loan of a temporary.** Part 9, section 5 allows one: in `use(new P(1), await step())` the loan of `P` lives across the wait. A managed reference cannot be saved. The backend has to make the loan again and needs the place that it refers to. The compiler knows it ("exactly one operation fills the slot"). `LivePlace` should have a field `lent: PlaceId | null`. The indexes in this place are slots that live across the wait too, so nothing is computed twice.
- **Groups of async functions and generators that can reach themselves**, because the state of one cannot be a part of itself.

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

A stack trace, a debugger and a profile show the name of a method. `Instance.name` is `combine` for all instances. **Proposal:** one function that writes the closed type arguments and static arguments: `combine<int32, Point>`, `Matrix<3, 4>.get`. It is for people. The identity of an instance is its id. It needs the names of types, which the compiler has for its messages. A backend decides which characters its platform allows.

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
| inputs | used until the task ends, also after a close. So an input with a loan is not possible: either the close waits for the library, or the function stays out. |
| it settles | on any thread. The target brings it to the thread of the program. |
| close | ends the waiting only. The work goes on. |
| a result that nobody receives | is taken once and dropped. If its type has `Dispose`, a duty is lost, and the protocol has to say who does it. A handle without `Dispose` has none. |
| an error after the close | is ignored |
| how often it can be awaited | `Task<T>`: any number. `ValueTask<T>`: exactly once, also after a close, because its object can belong to a pool. |

### C4. The suppliers of an interface of a library

    class ByLength implements IComparer<string> { Compare(a: string | null, b: string | null): int32 { … } }
    names.Sort(new ByLength());

.NET needs a class that implements all methods of the interface, with the exact identities. `stateSupplies` covers a class of the library. For a class of the program, the `Delivery` has to give, beside each function, **the id of the requirement** that it supplies, also for inherited interfaces. Requirements that are `provided` and not implemented are missing in the list, and that must be visible.

### C5. Values of a library without visible fields

**Accepted:** a class of the category `value` can have no visible fields. It keeps its contents: two `DateTime` values stay different through copies, in lists and as type arguments, and it is not the same as a class of the program without fields.

On .NET a target can state this category only for an `enum` and a `struct` whose fields are all public. For `DateTime`, `Guid` and `decimal` it has no evidence, and A12 holds.

## Not needed

| | Why |
| --- | --- |
| instances for each known arrow (`each` with its arrow put in) | the native compiler does it for up to three arrows of one type: 0.45 ns with two bodies, 0.21 ns with the body put in by hand |
| instances with a common body | each closed instance is a method. .NET would share only those over classes, and those would take twice the time. |
| the state machine of a waiting body as a shared step | with B2, the rest is about regions of IL. The note of 2026-12-22 asked for it. |
| a list of plain releases | they are in the plan with their mark, and are skipped |
| a second way to pass errors | exceptions were measured against results: 2.4 ns and 3.3 ns for each step without a failure |
