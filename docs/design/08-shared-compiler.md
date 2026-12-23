# 8. What the shared compiler needs

[Index](README.md)

The specification and every rule that several backends share are in the repository `tsonic`, `spec/current`, and nowhere else. This page says where the answers to the requests of this backend stand there, what is still missing, and what is open. Only what is open has its full text here. When it is decided, the text goes to `tsonic` and one line stays.

Compared with `tsonic` at commit 329e47e7b. "Part 14" is `spec/current/lld/14-…`.

## 1. Accepted

| | Request | Stands in |
| --- | --- | --- |
| A2 | an omitted overload with an input that nothing fits: the type `never` | part 11, "Descriptions", under kinds |
| A3 | functions with `ref` and `Span`; unsafe functions with plain numbers | part 14, section 6, guarantees of .NET |
| A4 | the caller chooses what an instance of a library is | part 11, "Identity" |
| A5 | a platform sets the size from which a fixed array is a block | part 17, sections 1 and 4 |
| A7 | C# files are compiled before the check | part 13, section 8, B8 |
| A8 | `GetEnumerator()` with the result `Sequence<T>`, left out until its protocol is defined | part 14, section 7, iteration. Missing: M7 |
| A9 | careful values for functions that go to .NET; no handle is sendable by itself | part 14, sections 4 and 5 |
| A10 | half of a pair in the text of a library error becomes U+FFFD | part 18, section 1 |
| A11 | modules without rules for memory safety: three cases | part 14, section 6. The .NET side is in [part 6](06-libraries.md), section 5. Open: A14 |
| A12 | a `struct` whose copies are not known to be independent is a handle without `===` | part 14, sections 4 and 5. Missing: M1, M2. Open: A15 |
| B1 | the flow of loans; whether captures can stay in the frame | part 0, section 7. Missing: M3 |
| B2 | what lives across a wait | part 0, section 7. Missing: M4 |
| B3 | one search for an entry of a map: `Find` | part 0, section 7 |
| B4 | a text from many parts: `Join` | part 0, section 7 |
| B5 | line and column of a `Site` | part 0, section 7 |
| B6 | the name of an instance for people | part 0, section 7 |
| B7 | operations of lists, maps and texts; two results in two slots | part 0, section 7. Missing: M8 |
| C2 | the runner of the shared cases | part 0, section 7. Missing: M9 |
| C5 | a value without visible fields | part 14, section 5 |

Part 0, section 7 answers three more questions that this backend uses: who made a task or a sequence ([part 4](04-tasks-and-threads.md), section 3), whether an owner of a `Shared` can reach another thread (section 6 there), and how a program ends ([part 3](03-functions.md), section 7). That no loan crosses a wait, whatever is decided about threads, is in part 9, section 6.

## 2. Missing in the shared text

| | What | Where | Why this backend needs it |
| --- | --- | --- | --- |
| M1 | how a target **states** that a handle has no `===` | part 14, sections 4 and 9; part 11 | Section 5 has the rule. No fact expresses it, and section 9, "Classes", step 7 allows `===` for every handle. Proposal: a fact `identity` with `yes` and `no`, careful value `no`. |
| M2 | a method that changes such a handle | part 14, section 5 | "A changing method takes the handle by read" is right for an object. A `struct` is changed in its place. Example below. |
| M3 | three details of `program/loan-flow` | part 0, section 7 | (a) Each edge says whether the step stays in the same object (field, arm, element in place) or goes into another one (element of a list, field of a `@reference` object). (b) All members and bodies that one call can reach have one answer. (c) A use says whether it replaces the whole referent. |
| M4 | two details of `live` | part 0, section 7 | (a) The inner sequence of `yield*` belongs to it like the sequence of a loop. (b) So do the indexes in the place from which a loan of a temporary is made again. Otherwise they are computed twice. |
| M5 | types whose **release** can reach itself | part 0, section 7, "What does a closed type contain?" | "Itself" speaks of the type. A release can also come back through a function value, an interface value or a `Shared`. The answer has to be the groups of types, as for functions that wait. |
| M6 | the id of the requirement in a `Delivery` for an interface of a library | part 0, section 7, `delivery(id)` | .NET needs a class with every method of the interface under its exact identity, also inherited ones. A requirement that is `provided` and not implemented has to be visible as missing. |
| M7 | `for…of` over a class of a library whose index gives a **value** | part 14, section 7; part 15, section 1 | `at` of `Indexed` gives a loan, and the indexer of .NET gives none. The value has to stand in a slot of the round. 23 classes of .NET have an index. |
| M8 | the type of an entry of a map as a whole | part 18, section 3 | Two slots are right for `entry.key` and `entry.value`. For `show(entry)` the text has to name a type or refuse it. |
| M9 | two things for the shared cases | part 12 | the external functions with which a program prints, the same in every backend; and output files with bytes, because the result here is an assembly and not a text |
| M10 | who reads the metadata | part 13, section 9 | The text says that the reader for .NET uses the metadata library of .NET. This design has a reader in Tsonic (D13 of the [HLD](HLD.md)), so that one program runs on Node and as a native program. |

**Example for M2.** `HashCode` of .NET is a `struct` with hidden fields, and `Add` changes it:

    let hash = new HashCode();
    hash.Add(1);                 // by read, .NET would change a copy or the compiler would believe that nothing changes
    print(hash.ToHashCode());

Proposal: for a handle without identity, a method that .NET does not mark as `readonly` takes the receiver by `mut`. Part 14, section 9, "Classes", step 5 allows that already.

## 3. Open: decisions of Jeswin

The design fits every answer. What changes with it is named.

### A1. What may live across an `await`

**Today:** everything that lives across a wait is `Sendable` (part 9, section 6). .NET says of no class whether two threads may use it, so no handle can:

    const client = new HttpClient();
    const first = await client.GetStringAsync(a);
    const second = await client.GetStringAsync(b);      // SEND01 at `client`

**Recommendation:** a task stays on the thread that started it, and what lives across a wait needs no capability. Conditions:

1. `Task` and `AsyncSequence` are neither `Sendable` nor `Shareable` at first, also inside other types and functions.
2. Going on, closing, giving the result and releasing happen on the thread of the task. Another thread can only leave a sendable value or a sign.
3. All checks where something really goes to another thread stay, and so does the rule that no loan crosses a wait.
4. A thread without a loop that starts a task needs a rule.

**What it changes here:** the table in [part 4](04-tasks-and-threads.md), section 4. **Cost:** a program that needs several processors for its tasks starts several threads.

### A6. An `await` of something that has ended

Whether other tasks run before the body goes on can be seen:

    async function a(): Task<void> { print("1"); await ready(); print("2"); }
    async function b(): Task<void> { print("3"); }
    const x = a(); const y = b();         // 1 2 3, or 1 3 2

| | At once | Through the queue |
| --- | --- | --- |
| cost on .NET | 0.2 ns, 0 bytes | about 30 ns, 160 bytes |
| JavaScript | its own tasks have to change | as now |
| other tasks | wait until this one really waits | run in between |

**Recommendation:** at once, for the cost. Until it is decided, .NET follows the queue of JavaScript, so that one program does not print two different things. **What it changes here:** one of two forms in `emit/wait` ([part 4](04-tasks-and-threads.md), section 2).

### A13. Long chains of values

A release that calls itself needs one frame for each level. A chain of 1,000,000 nodes with a hook then ends the program (tried).

| | The language promises a bounded stack | The language names a depth |
| --- | --- | --- |
| release of a type that contains itself | a loop with pending work, up to 1.6 times slower | calls, and a chain that is longer ends the program |
| what a programmer has to do | nothing | release long chains in a loop of their own |

**Recommendation:** the bounded stack. **What it changes here:** `emit/release` writes a loop or calls for the types that `layout/release` has marked ([part 2](02-loans-and-releases.md), section 6).

## 4. Open: questions to the design of the compiler

### A14. What counts as unchecked code in a package

Case (2) of part 14 excludes a module that refers "to a member of (1) that is excluded". Case (1) excludes every function with a `ref`, a `Span` or an address. Those are left out as calls **of a Tsonic program**, because no loan can be described for them. In C# without `unsafe` the C# compiler has checked them. Read literally, this excludes every package that calls `int.TryParse(text, out number)`, and every package that makes a delegate, because the constructor of a delegate has an `IntPtr`.

83 assemblies of packages on one computer, most of them for tests and tools:

| No `UnverifiableCode`, no native import, no explicit layout, and no reference to | Assemblies |
| --- | ---: |
| any member that (1) excludes | 5 |
| members that .NET marks as unsafe, and the listed types | 28 |
| the same, and no call through reflection | 13 |

**Proposal:** the third row. A module may not refer to a member with `RequiresUnsafe`, to a listed type, or to a member that calls or changes something through reflection. **Reason for reflection:** `MethodBase.Invoke` has no mark and can call every method of `Marshal`. `Newtonsoft.Json` and `YamlDotNet` pass the second row and not the third.

**Until it is decided** the first row holds, because it only forbids more.

**What no row proves:** `UnverifiableCode` is written by the C# compiler. Other tools can write unchecked IL without it, and .NET does not ask for it. The assemblies of this backend are an example.

### A15. Who says that `DateTime` is a value

Part 14, section 5 names `DateTime` as a value without visible fields. By the rule of A12 this needs knowledge about its copies, and .NET has none in its metadata: `DateTime`, whose field is a number, looks like a `struct` whose number stands for something that has to be given back.

    const start = DateTime.UtcNow();
    if (start === end) { … }            // refused for a handle without identity

**Proposal:** the target lists the types of the pinned framework that are values, as it lists the types for unchecked memory: `DateTime`, `DateOnly`, `TimeOnly`, `TimeSpan`, `DateTimeOffset`, `Guid`, `Decimal`, `Half`, `Int128`, `UInt128`, `Rune`. Each entry needs a test that two copies are independent. **Until it is decided** they are handles without `===`, and `Equals` or an operator of the type compares them.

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

The answers for an enumerator are in [part 6](06-libraries.md), section 8.

## 5. Not needed

| | Why |
| --- | --- |
| instances for each known arrow (`each` with its arrow put in) | the native compiler does it for up to three arrows of one type: 0.45 ns with two bodies, 0.21 ns with the body put in by hand |
| instances with a common body | each closed instance is a method. .NET would share only those over classes, and those would take twice the time. |
| the state machine of a waiting body as a shared step | with B2, the rest is about regions of IL |
| a list of plain releases | they are in the plan with their mark, and are skipped |
| a second way to pass errors | exceptions were measured against results: 2.4 ns and 3.3 ns for each step without a failure |
