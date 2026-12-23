# 4. Tasks, sequences, threads

[Index](README.md) · [Functions](03-functions.md) · [What the shared compiler needs](08-shared-compiler.md)

## 1. Files

| File | Owns | Excludes |
| --- | --- | --- |
| emit/wait *(not written yet)* | a body that can wait: the object for what lives on, saving, going on | what is released |
| emit/close *(not written yet)* | closing a body while it waits | |
| emit/step *(not written yet)* | the step of a sequence in a loop | |
| emit/shared *(not written yet)* | `Shared`, `Weak`, `Atomic`, `Mutex` | whether something may go to another thread |
| selection/threads *(not written yet)* | whether the program can have a second thread | |
| runtime/Wait.cs, Loop.cs, Items.cs, LibraryTask.cs *(not written yet)* | tasks, the loop of a thread, sequences, tasks of .NET | |

## 2. A body that waits

**The body runs in the frame of its caller until it has to wait.** Only then an object is made, and it gets the places that live on. When the task goes on, the body is called again with this object, loads the places into its locals and jumps to the place where it waited.

    bool load(Load self, uint page, out Page result, ref Wait waiting)
        // true: ended, the result is there
        // false: it waits, and `waiting` is the object

- `await f(x)` with a known `f` calls the body directly. If it ends at once, no task ever existed.
- A task as a value, as in `const t = load(1)`, is an object `Wait<Page>`: the one of the body if it waits, or a small one with the result.
- `await t` looks first whether `t` has ended and then goes on without waiting.
- What is saved are the places that `live(operation)` names, the number of the wait, and the flags of conditional owners. A place that does not live on is not saved and not kept from the collector.

| Two async functions, one calls the other | Ours | `async Task` | `async` of the runtime of .NET 11 | `ValueTask` of the same |
| --- | ---: | ---: | ---: | ---: |
| nothing has to wait | 0.2 ns, 0 bytes | 20.4 ns, 144 bytes | 11.0 ns, 72 bytes | 9.4 ns, 0 bytes |
| one real wait | 23 ns, 160 bytes | 113 ns, 320 bytes | 97 to 111 ns, 328 bytes | 108 to 112 ns, 328 bytes |

**Why not the `async` of .NET.** Besides the time: a task of .NET cannot be closed at the place where it waits with its releases in order, and it cannot give items.

**Regions.** IL cannot jump into a protected region from outside. A body that goes on inside one enters the region at its beginning, where a `switch` jumps on to the place. Handlers and finalizers that wait are outside of regions anyway ([part 3](03-functions.md), section 6).

**No growing stack.** When a task ends, the one that waits for it goes on in the loop of the thread (section 4) and not inside the call. Within one body, a wait for something that has ended does not leave the body. So a loop over 100,000 ready items needs one frame.

## 3. Closing, sequences

**Closing** calls the body with the object and the order to close. At the place of the wait it takes the lists of the `closed` edge, from the inner scope to the outer ones, runs finalizers on the way, and passes no handler. An error of a release or a finalizer replaces the one before and goes on closing. The last error reaches the one who closes.

**A sequence** is the same body with an item instead of a result. Its step has three answers: an item, the end, an error.

| Source of a loop | Form | Cost |
| --- | --- | --- |
| a call of a known generator, directly in the loop | the state is a value in the frame. No object. | 1.9 ns for each item (2026-12-22), .NET iterator 4.3 ns |
| a sequence as a value | an object with a virtual `Next(ref T item)` | an iterator of C# has two such calls for each item |

An item is written to an address that the loop gives. The answer is a number, so an item can be `null`.

**An async sequence** has both: a step is a call that can wait. No task object is made for a step. `for await` calls the step directly if the generator is known and through a virtual method if not. If an item is ready, the loop goes on without waiting. The object has a number for its state:

| State | What `Close` does |
| --- | --- |
| not started | releases the inputs in reverse order. The body is not called. |
| waits for a task | takes itself off the list of those who wait, closes the task, then calls the body with the order to close. A result that comes later finds the state "ended" and is dropped. |
| an item is ready and not taken | releases the item, which is in the object, then as above |
| waits at a `yield` | calls the body with the order to close |
| ended | nothing |

- A step that is open while the sequence closes ends with "no item". An error while closing goes to the one who closes.
- `finally` blocks run once: the state is "ended" before the body is called to close. They cannot wait (CLOSE01), so closing is an ordinary call that returns when all is done.
- **`yield*`** keeps the inner sequence as a field of the state. A known generator stands there in place. The step of the outer one asks the inner one in a loop. So 100,000 items that are ready need one frame for each level of `yield*`, and no more.
- The cost of an async generator is not measured yet. Its parts are: the step of a sequence, and a wait of section 2.

**Async methods and arrows.** An async method is an async function with the receiver as its first input. A receiver, an input or a capture that is lent is a reference and is used only before the first wait, so it is never saved. An owned one lives in the object if it is used later. An async arrow gets its captures as a loan. What it needs after the first wait is a copy that the plan of the compiler makes, and this copy lives in the object of this call. So two tasks of one arrow have nothing in common.

**Protected regions and going on.** Going on inside two regions, one in the other, was tried natively: each region is entered at its beginning, a `switch` jumps on, and after a later failure the `fault` regions run from the inner one to the outer one.

**A loan across a wait.** There is one case: a temporary without a name is lent to a call that has another input with a wait, `use(new P(1), await step())`. The temporary is saved, and after the wait the loan is made again from its new place. For this the backend has to know which place it is ([part 8](08-shared-compiler.md), B2).

## 4. On which thread a task goes on

**Proposed: a task stays on the thread that started it.** Each thread that starts tasks has a loop. `main` runs in the loop of the first thread. When a library has finished something on another thread, it puts the task that waits into the queue of its own loop. This is how JavaScript works, and a C# program with a user interface.

| | |
| --- | ---: |
| go on through the own queue | 9.7 ns |
| go on through the pool of .NET | 151 ns |
| from a thread of the pool back to a loop that sleeps | 720 ns |

- **What it gives.** Handles of libraries, functions and `Shared` with a plain count can live across an `await`. With the rule of today (SEND01) a program cannot keep an `HttpClient` across an `await`, because .NET does not say of any class whether it may be used from two threads.
- **What it costs.** The tasks of one thread use one processor. A server that needs more starts several threads, each with its own loop. C# spreads tasks over the pool by itself.
- This is a rule of the language and has to be decided there ([part 8](08-shared-compiler.md), A1). If the rule of today stays, the queue is replaced by the pool of .NET and nothing else in this part changes.

## 5. Tasks of libraries

- **A `Task<T>` of .NET as ours.** If it has ended, its result is taken at once and no object is made. Otherwise the object that waits registers itself and is put into the queue of its loop when the task ends. Neither the context of .NET nor its scheduler is used.
- Its error becomes a `Fault` with the text of the first inner exception.
- **Closing** ends the waiting. The work of the library goes on, its result is dropped and its error is ignored. .NET offers no general way to stop it. A program that wants to stop it passes a `CancellationToken`, which is a handle like any other.
- **Our task as a `Task<T>`**, for a library that asks for one: an object of .NET's `TaskCompletionSource` that ends with ours.
- `IAsyncEnumerable<T>` becomes an `AsyncSequence<T>`, with `DisposeAsync` when it is closed.

The facts for `protocol` that follow from this are in [part 8](08-shared-compiler.md), C3.

## 6. `Shared` and `Weak`

An object with the value and two numbers: owners, and weak ones.

| `layout/shared` selects for each closed type | When | Copy and release |
| --- | --- | --- |
| no count | the release of the value does nothing, and the program has no `Weak` of this type | nothing. The same as an object in C#. |
| plain count | one thread only: either the program has none that starts another, or the type cannot go to it | 1.50 ns |
| atomic count | the type can go to another thread and the program can have one | 3.12 ns |

- `selection/threads` says whether a second thread can exist: a function of the program is passed to a library that can call it on another thread (fact `calls` of part 14), or is an entry of a library.
- When the last owner goes, the value is released first and then the weak ones find nothing. `upgrade` with an atomic count takes an owner only if the count is not 0, in one step.
- The memory is freed by the collector when nobody has the object.

## 7. `Atomic` and `Mutex`

- **`Atomic<T>`**: `Interlocked` for changes, `Volatile` with a full fence where the language asks for one order for all threads. A `boolean` and small numbers use the forms for 8 and 16 bits of .NET 9 and later.
- **`Mutex<T>`**: an object with a `Lock` of .NET and the value. `Lock` can be taken twice by the same thread. The language does not allow that, so the thread is compared first: `IsHeldByCurrentThread`. Together 6.8 ns, without the comparison 5.1 ns. The comparison is needed only for a lock that the compiler could not prove to be free.
- A guard is a loan of this object, and releasing it is `Exit`.

## 8. Threads

The language has no way to start a thread, and this backend adds none. `Thread` of `"System.Threading"` is a class like any other: its constructor takes a function, and the facts say that the function is called later and on another thread. The checker then asks for a function whose captures may go there.
