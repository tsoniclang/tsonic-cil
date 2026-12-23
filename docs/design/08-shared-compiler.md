# 8. What the shared compiler needs

[Index](README.md)

The specification and every rule that several backends share are in the repository `tsonic`, `spec/current`, and nowhere else. This page says where the answers to the requests of this backend stand there, what is still missing, and what is open. Only what is open has its full text here. When it is decided, the text goes to `tsonic` and one line stays.

Compared with `tsonic` at commit 329e47e7b. What was accepted after it on 2026-12-23 is marked "new" and is being written there. "Part 14" is `spec/current/lld/14-…`.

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
| A11 | modules without rules for memory safety: `nothing` for the pinned framework and by `rules.json`, a condition for every other package | part 14, section 6. New. The .NET side is in [part 6](06-libraries.md), section 5 |
| A12 | a `struct` whose copies are not known to be independent is a handle without `===` | part 14, sections 4 and 5. New: the fact `identity`, and `mut` for a method that changes such a handle |
| B1 | the flow of loans; whether captures can stay in the frame | part 0, section 7. New: whether a step stays in the same object, whether a use replaces the whole, one answer for all bodies that a call can reach |
| B2 | what lives across a wait | part 0, section 7. New: the sequence of `yield*` |
| B3 | one search for an entry of a map: `Find` | part 0, section 7 |
| B4 | a text from many parts: `Join` | part 0, section 7 |
| B5 | line and column of a `Site` | part 0, section 7 |
| B6 | the name of an instance for people | part 0, section 7 |
| B7 | operations of lists, maps and texts; two results in two slots | part 0, section 7. New in part 18, section 3: the entry of a map alone is no value |
| C2 | the runner of the shared cases | part 0, section 7. Missing: M9 |
| C4 | the id of the requirement for each slot of a `Delivery` | part 0, section 7. New |
| C5 | a value without visible fields | part 14, section 5. .NET has none. |
| C6 | types whose release can come back to themselves | part 0, section 7. New |
| C7 | the reader for .NET is written in Tsonic | part 13, section 9. New |
| C8 | `declareType` for the head of a class | part 11, "Descriptions". New |

Part 0, section 7 answers three more questions that this backend uses: who made a task or a sequence ([part 4](04-tasks-and-threads.md), section 3), whether an owner of a `Shared` can reach another thread (section 6 there), and how a program ends ([part 3](03-functions.md), section 7). That no loan crosses a wait, whatever is decided about threads, is in part 9, section 6.

## 2. Missing in the shared text

| | What | Where | Why this backend needs it |
| --- | --- | --- | --- |
| M7 | `for…of` over a class of a library whose index gives a **value** | part 14, section 7; part 15, section 1 | `at` of `Indexed` gives a loan, and the indexer of .NET gives none. The value has to stand in a slot of the round. 23 classes of .NET have an index. |
| M9 | two things for the shared cases | part 12 | the external functions with which a program prints, the same in every backend; and output files with bytes, because the result here is an assembly and not a text |
| M11 | an operation with a condition that is not written as a call | part 9, section 8; part 14, section 7 | UNSAFE01 covers a call and a name used as a value. Not said is what holds if such an operation supplies a requirement of an interface, or is a step of a loop. |

**Example for M11.** A package defines `Rows` with an enumerator of its own, `for (const row of unsafe(() => table.GetRows())) { … }`. Each step calls the package, and no `unsafe` stands at a step. The same happens when a class of a package is passed as an interface and a method is called through it. Proposal: the acknowledgement of the call that returned the object covers both, as for a method that a class of a package overrides.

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

## 4. Input for the design of `protocol`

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
