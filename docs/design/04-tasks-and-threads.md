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
- A task that waits is an object of its own, whether somebody waits for it or not. It is woken by itself. So a task that was started and not yet awaited goes on, for example when a timer ends, and can finish what another task waits for.
- What is saved are the places that `live(operation)` names, the number of the wait, and the flags of conditional owners. A place that does not live on is not saved and not kept from the collector.

| Two async functions, one calls the other | Ours | `async Task` | `async` of the runtime of .NET 11 | `ValueTask` of the same |
| --- | ---: | ---: | ---: | ---: |
| nothing has to wait | 0.2 ns, 0 bytes | 20.4 ns, 144 bytes | 11.0 ns, 72 bytes | 9.4 ns, 0 bytes |
| one real wait | 23 ns, 160 bytes | 113 ns, 320 bytes | 97 to 111 ns, 328 bytes | 108 to 112 ns, 328 bytes |

**Why not the `async` of .NET.** Besides the time: a task of .NET cannot be closed at the place where it waits with its releases in order, and it cannot give items.

**Regions.** IL cannot jump into a protected region from outside. A body that goes on inside one enters the region at its beginning, where a `switch` jumps on to the place. Handlers and finalizers that wait are outside of regions anyway ([part 3](03-functions.md), section 6).

**A wait for something that has ended.** Whether the body goes on at once or lets other tasks run first can be seen in the order of the output. This is open ([part 8](08-shared-compiler.md), A6). `emit/wait` can write both, and only one is used, the same on all targets. Until it is decided it is the queue:

| | Goes on at once | Goes on through the queue, as JavaScript does now |
| --- | --- | --- |
| what happens | the body takes the result, or the error, and goes on. No object. | the body saves what lives on, puts itself into the queue and returns. The caller gets a task that has not ended. |
| cost | 0.2 ns, 0 bytes | about that of a real wait: 23 ns, 160 bytes, and one step of the queue, 9.7 ns |
| other tasks | run when this one really waits. A long chain of ready results holds them up. | run in between |
| closing | nobody can close the task between the call and the code after the `await` | the caller can close it before this code runs |
| stack | the body does not leave its frame. A call of an async function inside of it is an ordinary call and nests as deep as the calls are written. | one frame for each step of the queue |

The checks of the compiler for a wait (no loan, no lock) are the same in both cases.

**No growing stack.** When a task ends that somebody waits for, the waiting one is put into the queue and does not run inside of the call. So a chain of tasks that end one after the other needs one frame. In the first form a loop over 100,000 ready items stays in one frame as well.

## 3. Closing, sequences

**Closing** calls the body with the object and the order to close. At the place of the wait it takes the lists of the `closed` edge, from the inner scope to the outer ones, runs finalizers on the way, and passes no handler. An error of a release or a finalizer replaces the one before and goes on closing. The last error reaches the one who closes.

**A sequence** is the same body with an item instead of a result. Its step has three answers: an item, the end, an error.

| Source of a loop | Form | Cost |
| --- | --- | --- |
| a call of a known generator, directly in the loop (`Program` says who made a sequence) | the state is a value in the frame. No object. Not if the generator goes through itself, as in `yield* walk(node.left)`: its state would contain itself. Then the inner one is an object. | 1.9 ns for each item (2026-12-22), .NET iterator 4.3 ns |
| a sequence as a value | an object with a virtual `Next(ref T item)` | an iterator of C# has two such calls for each item |

An item is written to an address that the loop gives. The answer is a number, so an item can be `null`.

**An async sequence** has both: a step is a call that can wait. No task object is made for a step. `for await` calls the step directly if the generator is known and through a virtual method if not. If an item is ready, the loop goes on without waiting. The object has a number for its state:

| State | What `Close` does |
| --- | --- |
| not started | releases the inputs in reverse order. The body is not called. |
| waits for a task | takes itself off the list of those who wait, closes the task, then calls the body with the order to close. A wake-up that is in the queue already has the number of the wait. It finds another number and does nothing. A late result is treated as section 5 says, once. |
| an item is ready and not taken | releases the item, which is in the object, then as above |
| waits at a `yield` | calls the body with the order to close |
| ended | nothing |

- A step that is open while the sequence closes ends with "no item". An error while closing goes to the one who closes.
- **Tasks that wait for each other** are closed in a loop and not by nested calls: the loop goes down to the innermost one and closes from there to the outer ones. A body that has to close a task among its own releases gives it to this loop and goes on after it, at the number of that place, as after a wait. This is written only for async functions that can reach themselves ([part 2](02-loans-and-releases.md), section 6).
- `finally` blocks run once: the state is "ended" before the body is called to close. They cannot wait (CLOSE01), so closing is an ordinary call that returns when all is done.
- **`yield*`** keeps the inner sequence as a field of the state. A known generator stands there in place. The step of the outer one asks the inner one in a loop. So 100,000 items that are ready need one frame for each level of `yield*`, and no more.
- The cost of an async generator is not measured yet. Its parts are: the step of a sequence, and a wait of section 2.

**Async methods and arrows.** An async method is an async function with the receiver as its first input. A receiver, an input or a capture that is lent is a reference and is used only before the first wait, so it is never saved. An owned one lives in the object if it is used later. An async arrow gets its captures as a loan. What it needs after the first wait is a copy that the plan of the compiler makes, and this copy lives in the object of this call. So two tasks of one arrow have nothing in common.

**Protected regions and going on.** Going on inside two regions, one in the other, was tried natively: each region is entered at its beginning, a `switch` jumps on, and after a later failure the `fault` regions run from the inner one to the outer one.

**A loan across a wait.** There is one case: a temporary without a name is lent to a call that has another input with a wait, `use(new P(1), await step())`. The temporary is saved with the indexes and other values that the loan was made with. After the wait the loan is made again from the new place and these values. No call and no index is computed a second time. `Program` says which place it is. No other loan crosses a wait (part 9, section 6 of the compiler). The frames of this backend rely on that.

## 4. On which thread a task goes on

**The rule of today** is in part 9, section 6 of the compiler: a task can go on in another thread, so everything that lives across a wait is `Sendable`.

**What this backend does with it.** Each task has a home, where it goes on:

| Started | Home | One step |
| --- | --- | ---: |
| on the first thread | the loop of `main` | 9.7 ns, 720 ns if the loop sleeps and another thread wakes it |
| on another thread, for example in a function that .NET calls | the pool of .NET | 151 ns |

- The loop is right under this rule, because "can go on in another thread" does not ask for it. It is faster, and two tasks of the first thread never run at the same time.
- **Several threads.** A task can be awaited or closed on another thread than its home, and can run at that moment. So its state is one number that is changed with `Interlocked`: waits, in the queue, runs, closes, ended. The one who waits is stored in the task by one exchange. Whoever changes "waits" to "closes" runs the cleanup, on its own thread. If the task is running, the closer waits until it has reached its next wait or its end. **Reason:** after a close, everything is released, and its error belongs to the closer. **Danger:** if the closer holds a lock that the task wants, both wait forever. A C# program that joins a thread with a lock in hand has the same problem.
- If the program can have only one thread (`selection/threads`), the state is an ordinary field and there is no waiting.

**Open** ([part 8](08-shared-compiler.md), A1; decision of Jeswin): a task stays on the thread that started it, and what lives across a wait need not be `Sendable`. If it is approved, this changes here:

| | Today | With the proposal |
| --- | --- | --- |
| what lives across a wait | `Sendable`. No handle of .NET is, also no `struct` such as `DateTime`. | anything without a loan |
| `Task`, `AsyncSequence` | `Sendable` if the result is | never `Sendable` or `Shareable` at first, also inside other types and functions |
| running, waking, closing, giving the result, releasing | on the home, or on the thread of the closer | only on the thread that started the task |
| what another thread may do | end a wait, close, take the result | put a number or a sendable value into the queue. It never runs a release for this task. |
| state of a task | changed with `Interlocked`, closer can wait | an ordinary field. The queue is the only thing that two threads use. |
| started on a thread without a loop | goes on in the pool | has to be settled with the proposal: such a thread needs a loop, or a start there is an error |
| a server with several processors | tasks on the pool | several threads, each with its own loop |

Everything else in this part is the same in both cases.

## 5. Tasks of libraries

**Left out until the fact `protocol` exists** ([part 8](08-shared-compiler.md), C3). This is what .NET can do then:

- **A `Task<T>` of .NET as ours.** If it has ended, its result is there. Otherwise the object that waits registers itself, and the library thread that ends the task only puts a wake-up into the queue of the home. The result is read there. Neither the context of .NET nor its scheduler is used.
- Its error becomes a `Fault` with the text of the first inner exception.
- **Inputs, closing, a late result:** the answers of .NET are in [part 8](08-shared-compiler.md), C3. So a function with a loan as an input stays out, such as `ReadAsync(Memory<byte>)` on a list of the program: after a close the library would still write into the list. .NET has no general way to stop the work. A program that wants that passes a `CancellationToken`.
- **Our task as a `Task<T>`**, for a library that asks for one: an object of .NET's `TaskCompletionSource` that ends with ours.
- **`IAsyncEnumerable<T>` is left out.** Its `DisposeAsync` can wait, and a close of ours ends when it returns.

## 6. `Shared` and `Weak`

An object with the value and two numbers: owners, and weak ones.

| `layout/shared` selects for each closed type | When | Copy and release |
| --- | --- | --- |
| no count | the release of the value does nothing, and the program has no `Weak` of this type | nothing. The same as an object in C#. |
| plain count | `Program` says that no owner of this type can reach another thread, or `selection/threads` says that there is only one | 1.50 ns |
| atomic count | in every other case | 3.12 ns |

- The first answer is shared (part 0, section 7 of the compiler).
- `selection/threads` answers whether a second thread can exist on .NET. It can if any function of the program is passed to a library whose facts do not exclude another thread, if a function of the program is an entry of a library, or if a task has its home in the pool.
- **The last owner.** The step of the count to 0 comes first, and from it on `upgrade` finds nothing. Only then the cleanup of the value starts, exactly once. So an `upgrade` from inside this cleanup finds nothing either, and no value comes back from 0 (RESOURCES in the specification).
- `upgrade` with an atomic count takes an owner only if the count is not 0, in one step: it reads the count and exchanges it for one more, again if another thread was faster. Either it is first and the cleanup does not start, or it finds nothing.
- The object with the counts lives until the cleanup has ended, also if the cleanup releases the last `Weak`. The cleanup has a reference to the object, and the collector frees it when nobody has one.

## 7. `Atomic` and `Mutex`

- **`Atomic<T>`**: `Interlocked` for changes, `Volatile` with a full fence where the language asks for one order for all threads. A `boolean` and small numbers use the forms for 8 and 16 bits of .NET 9 and later.
- **`Mutex<T>`**: an object with a `Lock` of .NET and the value. `Lock` can be taken twice by the same thread. The language does not allow that, so the thread is compared first: `IsHeldByCurrentThread`. Together 6.8 ns, without the comparison 5.1 ns. The comparison is needed only for a lock that the compiler could not prove to be free.
- A guard is a loan of this object, and releasing it is `Exit`.

## 8. Threads

The language has no way to start a thread, and this backend adds none. `Thread` of `"System.Threading"` is a class like any other. Its constructor takes a function that is called on another thread, which the shared compiler does not support at first (part 14, section 9). A C# file does not change that, because its contract is checked by the same rule. So until then a program has one thread, except for threads that a library uses for itself.

## 9. An entry that waits

Planned for slice 5. Part 15 §2 of the shared compiler defines the entry
signature and what happens if a program can no longer make progress.

### From the signature to the loop

Keep `project/start.ts` as the only writer of the entry method.
`addStart(link: mut<Link>, main: InstanceId): void` reads
`link.program.rows.instances.at(main).signature.result`. A plain function
can return a task and an async body can have a void result slot. In both
cases the published signature decides. No launcher is added to a library.

Keep the existing void call. For a task, install the first thread's loop
before calling the selected method, which may immediately register work.
Within the entry's protected body the generated IL has this order, with
an empty stack on every exit.

    enter the loop
    try
        call the selected method once
        call Start.Run with the returned wait
    finally
        detach the loop and retire registrations
    store exit code zero
    leave to the common return

`runtime/Start.cs` exposes `static void Run(Wait entry)` for the
result-free wait of `runtime/Wait.cs`. It takes ownership on entry and
consumes the final outcome once through the same machinery as an ordinary
wait. A call that throws before returning creates no task to close. A
failed outcome and an immediate throw both reach the existing
`Start.Uncaught(Exception)` handler after cleanup. Retain the last failure
if cleanup fails. Import the runtime methods through `src/runtime/catalog.ts`.
The launcher never blocks on a .NET task whose continuation needs this loop.

### Progress and completion

`runtime/Loop.cs` owns the ready queue, inbound deliveries and live sources
of work. The following operations share the same synchronization as the
decision to sleep.

* Register a source for the current wait generation before exposing a
  callback to a timer, worker or library. Count a submitted pool operation
  until its outcome is queued or it withdraws. A suspended frame waiting
  only on another suspended frame is not itself a source of progress.
* `runtime/LibraryTask.cs` arranges the registration before subscribing.
  Completion may be synchronous. Move the registration into a queued
  delivery in one critical section and wake the loop. If subscription
  fails or the wait closes first, withdraw once and wake the loop even
  when no value arrived. Reject duplicate and old generations.
* Between steps, consume any valid delivery or runnable work. If the
  entry is incomplete and the queue, inbox and live source set are all
  empty, signal a stalled entry through the existing error path. Otherwise
  wait for a change and recheck under the same lock. No deadline applies.
* Shutdown detaches outstanding registrations and removes queued values
  under the lock. Invoke continuations and release discarded values after
  unlocking. A late producer follows the library's late-result contract.
  It cannot resume a retired frame.

### Proofs

Run the ordinary void entry, a plain function returning a task and an async
entry under both the JIT and NativeAOT. Compare output, error text, status
and the number and order of releases for an immediate result, a synchronous
throw, a failure after suspension and a failing finalizer. Exercise a callback
during subscription, delivery during sleep, cancellation racing delivery,
the last registration disappearing without a value and a stale callback
after slot reuse. A live delayed callback must prevent a false stall. A
cycle with no outside producer must reach the stalled-entry path.
