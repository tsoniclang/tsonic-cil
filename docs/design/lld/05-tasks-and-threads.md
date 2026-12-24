# 5. Tasks, sequences and threads

The rules are in [part 9](https://github.com/tsoniclang/tsonic/blob/main/spec/current/lld/09-concurrency.md) and [part 15](https://github.com/tsoniclang/tsonic/blob/main/spec/current/lld/15-iteration-and-async.md) of the specification. An id such as T1 is a row of [the measurements](../measurements.md).

## 1. Files

| File | Owns | Excludes |
| --- | --- | --- |
| `emit/suspend` | a body that can wait: its object, saving, going on; `Start`, `Await`, `Yield` | what is released |
| `emit/closing` | closing a body while it waits | |
| `emit/iterate` | the step of a sequence in a loop, `Advance` | the loop |
| `emit/shared` | `Shared`, `Weak`, `Atomic`, `Mutex` | whether something may go to another thread |
| `selection/threads` | whether the program can have a second thread | |
| `project/start` | the entry method | |
| runtime `Task` | the object of a task: state, who waits, result | the body |
| runtime `Loop` | the queue of a thread, its sleep, work from outside | what an entry does |
| runtime `Sequence` | the objects of sequences and async sequences | |
| runtime `LibraryTask` | a task of .NET as ours, and the other way | |

The object of a body, `Frame` below, is a class of the output that derives from `Task<T>`, `Sequence<T>` or `AsyncSequence<T>` of the runtime. These names are in the namespace `Tsonic.Runtime` and are not the classes of .NET.

## 2. The frame

**The body runs in the stack frame of its caller until it has to wait.** Only then an object is made, and it gets the places that live on. When the task goes on, the body is called again with this object, loads the places into its locals and jumps to the place where it waited.

    bool load(Frame self, uint page, out Page result, ref Task waiting)
        // true: ended, the result is there
        // false: it waits, and `waiting` is the object

**What is saved:** the places that live across this wait and are full, the number of the wait, and the flags of conditional owners. Two places that never live at the same time can share a field if they have the same type. A place that does not live on is not saved, and its field is set to zero after going on if it has references.

| What lives on | How |
| --- | --- |
| an owned input or local | the value, moved into a field of the object and back. If it has a loan, which can only be one of a constant, its type is stored (rule R1 of [part 3](03-loans-and-releases.md)). |
| a receiver, an input or a capture that is lent | never. The language allows its use only before the first wait. |
| a temporary that is lent to a call with a later input that waits, `use(new P(1), await step())` | the temporary, and the indexes with which the loan was made. After the wait the loan is made again from the new place. No call and no index is computed twice. `Program` says which place it is. No other loan crosses a wait. |
| the value of a `return` that waits for a finalizer, a pending error | a field |
| what an async arrow needs after its first wait | the copy that the plan of the compiler makes. So two tasks of one arrow have nothing in common. |

**Going on.** IL cannot jump into a protected region from outside. A body that goes on inside of one enters the region at its beginning, where a `switch` jumps on to the place. With two regions, one in the other, each is entered in this way, and after a later failure the `fault` regions run from the inner one to the outer one (tried natively). Handlers and finalizers that wait are outside of regions ([part 4](04-functions.md), section 8). At a wait nothing is open on the stack of IL.

**Async methods and arrows** are the same. The receiver is the first input, and the captures of an arrow are a loan.

**Why not the `async` of .NET.** A task of .NET cannot be closed at the place where it waits with its releases in order, and it cannot give items. It also takes more time: T1 against T3 to T6.

## 3. Where a frame lies

| | Where | Cost |
| --- | --- | --- |
| `await f(x)` with a known `f` that does not wait | on the stack. No task ever exists. | 0.2 ns, 0 bytes (T1) |
| the same, and it waits | one object for each body that waits, made at the first wait | 23 ns, 160 bytes for two bodies (T1) |
| a task as a value, `const t = load(1)` | an object: that of the body if it waits, or a small one with the result | T2 |
| a generator directly in a loop | the state is a value in the frame of the loop | P3, P4 |
| the same if the generator goes through itself, `yield* walk(node.left)` | the inner one is an object, because its state would contain itself | P3 |
| a sequence as a value | an object with a virtual step | P3 |

`Frames.inside` of `Program` says for each call of a task or a sequence whether its state can lie in the caller, and `makerOf` which call made what a loop goes over. A generator in the frame of a body that itself waits is a field of the object of this body.

The objects are freed by the collector. No object is used again for another task, because a late event could then reach the wrong one.

## 4. Await

**A task that has ended does not wait: the body goes on at once.** It takes the result or the error, and no object is made and no queue is used. This is what .NET does. So a loop over 100,000 results that are ready stays in one frame and lets no other task run. The specification does not fix the order of two tasks here, and a program must not rely on it.

**A task that has not ended.** The body saves what lives on, writes itself into the task as the one that waits, and returns. Its own caller does the same, up to the first one that holds a task as a value.

- A task that waits is an object of its own, whether somebody waits for it or not. So a task that was started and not yet awaited goes on when its timer ends, and can finish what another task waits for.
- **When a task ends** that somebody waits for, the waiting one is put into the queue of the thread. It does not run inside of the call that ended the task. So a chain of tasks that end one after the other needs one frame, and one step of the queue takes 9.7 ns (T7).
- **The error of a task** is caught where its step is called: by the loop, and at the start of a task that becomes a value. The `catch` there is in the runtime and has the filter of [part 4](04-functions.md), section 11. The task keeps the `Fault`, and the `await` throws this object. A body that is called directly and has not waited yet has no such `catch`: its error passes to the caller as that of every call.
- An error arrives at the `await` as an error at this place, with the operation `Await` as its edge.
- A task has one owner and is awaited once. Its result is moved out.

The checks for a wait (no loan, no lock) are made by the compiler for every `await`, also if it does not wait at run time.

## 5. The loop of a thread

A task runs on the thread that started it, from its first statement to its release. Each thread on which tasks are started has one `Loop`: a queue, and a dispatcher that runs its entries one after the other on this thread. Everything that belongs to a task happens there: steps, going on, closing, and the release of the object and of the result. The object keeps its loop in a field. So no count and no lock is needed for what only one thread sees.

- Entries run in the order in which they arrive. This is our choice and no rule of the language, so a program must not rely on it.
- An entry is the object of a task with the number of its wait. If the task waits somewhere else by then, or has ended, the entry does nothing. The entry is a field of the object, so none is allocated.
- **From outside** a thread adds an entry under the lock of the queue and wakes the loop if it sleeps. The test for an empty queue and the start of the sleep are one step under this lock.
- **Sources.** The loop counts what can still bring an entry from outside: a timer, a task of a library. A source is registered before the library can call back, because it can call at once. It is counted until its entry is in the queue or until it is withdrawn. A task that waits only for another task is no source.
- **The end.** After the last task has ended or was closed, the loop takes no entry for the program any more. What is still in the queue has a closed record and is released. A source whose late result can be released only on this thread keeps the loop until it has arrived.

**Why a loop of our own.** The language fixes one thing: a task stays on the thread that started it, because its frame can have values that must not leave this thread ([part 9](https://github.com/tsoniclang/tsonic/blob/main/spec/current/lld/09-concurrency.md#6-threads) of the specification, section 6). How a target does that is its own matter. The pool of .NET goes on with a task on any thread, and a console program has no context that brings it back. So this queue is the smallest thing that keeps the rule. A program with one loop uses one core for its own code. For more, it gives work to libraries, or later to threads with loops of their own.

A `SynchronizationContext` of a host is not enough: its `Post` can use a thread of the pool. A host can offer its thread through the loop only if it guarantees this one thread for the life of the task.

## 6. Closing

Closing calls the body with its object and the order to close. At the place of the wait the body takes the lists of the `closed` edge, from the inner scope to the outer ones. It runs finalizers on the way and passes no handler. An error of a release or of a finalizer replaces the one before and closing goes on. The last error reaches the one who closes.

- The state is "ended" before the body is called, so every `finally` runs once. A `finally` that closing reaches cannot wait (CLOSE01), so closing is an ordinary call that returns when all is done.
- The task on which the closed one waits is closed first. It is removed from its loop or its source, and the number of the wait changes, so an entry that is in the queue already does nothing.
- **Tasks that wait for each other** can be a long chain only if an async function can reach itself. Closing is a call, so such a chain is as long as the stack allows. The specification says so (part 0, section 5), because a body has to run between the closes, and that body belongs to the program.

## 7. Sequences

A generator is the same body with an item instead of a result. Nothing runs before the first item is asked for: `Start` is its first place.

    bool next(ref State self, out Item item)       // false: the end

- The item is written to an address that the loop gives. The answer says whether there is one, so an item can be `null`.
- **Closing** is as in section 6. A sequence that was not started releases its inputs in reverse order, and no code of the program runs. One that has ended does nothing.
- **`yield*`** keeps the inner sequence as a field of the state. A known generator stands there in place. The step of the outer one asks the inner one in a loop, so 100,000 items need one frame for each level of `yield*`.
- The sequences of the runtime, such as `builtMatches`, have the same two functions.

## 8. Async sequences

An async generator is a body whose form has both `waits` and `yields`. It has both abilities of the sections above: its step can wait, and it gives items.

`Advance.waits` marks the step of a `for await`. The step is a suspension with four ways out:

| Edge | When | The sequence |
| --- | --- | --- |
| completed | an item is there | stays |
| ended | no further item | is gone |
| failed | the body or its cleanup ended with an error | is gone |
| closed | the body with the loop is closed while the step waits | is closed by this operation |

No task object is made for a step. The loop calls the step directly if the generator is known, and through a virtual method otherwise. If an item is ready, the loop goes on at once. The object has a number for its state:

| State | What closing does |
| --- | --- |
| not started | releases the inputs in reverse order. The body is not called. |
| waits for a task | takes itself off the list of those who wait, closes the task, then calls the body with the order to close |
| an item is ready and not taken | releases the item, which is in the object, then as above |
| waits at a `yield` | calls the body with the order to close |
| ended | nothing |

A step that is open while the sequence closes ends without an item. `yield*` takes both kinds of sequence. The cost of an async generator is not measured yet; its parts are the step of a sequence and a real wait.

## 9. Results from other threads

An operation of a library that has not ended has a record with two owners, the task and the library. Its state changes once under the lock of the queue, from waiting to *arrived* or to *closed*:

| First | Then |
| --- | --- |
| the result arrives | the record with the result goes into the queue. If the task is closed before it goes on, closing releases the result on the owner thread. |
| the task is closed | the task goes on with closing and does not wait. A later result finds the record closed. It is released on the owner thread by the loop, or by the library on its own thread if its contract allows that. The program never sees it. |

- What crosses the thread is the native result, for which the library has said so, or only the message that it is ready. A value of the language that is not `Sendable` is made on the owner thread. No release and no function of the program runs under the lock.
- A wake-up from the pool to a loop that sleeps takes 720 ns (T8).

**A task of .NET is a `Task<T>`** in the description and in the declaration of a C# file. It needs no fact of its own: what a library and a backend owe each other is the same for every operation ([part 9](https://github.com/tsoniclang/tsonic/blob/main/spec/current/lld/09-concurrency.md#8-external-operations) of the specification, section 8), and an operation that cannot keep it is left out. What .NET does:

| | `Task<T>` of .NET |
| --- | --- |
| at the call | the function runs until its first wait. It can fail at the call or through the task. |
| inputs | used until the task ends, also after a close. So an input with a loan is not possible, for example `ReadAsync(Memory<byte>)` on a list of the program. |
| it settles | on any thread. `LibraryTask` brings it to the loop of the owner. |
| close | ends the waiting only. The work goes on. A program that wants to stop it passes a `CancellationToken`. |
| a result that nobody receives | is taken once and dropped. If its type has `Dispose`, a duty is lost, and the contract has to say who does it. |
| an error | becomes a `Fault` with the text of the first inner exception. After a close it is ignored. |
| how often it can be awaited | `Task<T>`: any number. `ValueTask<T>`: once, also after a close, because its object can belong to a pool. |

- **Our task for a library** is a `TaskCompletionSource` that gets the result if it can go to another thread. The object of the body stays with its owner.
- **As an input** a task is only possible as `owned`, because it is waited for once. Another one is `CIL_LINK`.
- **`IAsyncEnumerable<T>`** is left out: its `DisposeAsync` can wait, and closing here ends when it returns.

## 10. Threads

The language has no way to start a thread, and this backend adds none. The constructor of `Thread` in `"System.Threading"` takes a function that is called on another thread, which the shared compiler does not support yet (part 14 of the specification, section 9). A C# file is checked by the same rule. So until then all code of a program runs on one thread, and other threads belong to libraries.

- The compiler checks what may go to another thread (SEND01) and refuses a `Task` and both kinds of sequence there. Nothing is tested when the program runs.
- `selection/threads` answers whether a second thread of the program can exist: it does if a linked operation calls a function of the program on another thread, or if an export can be called by a host. `layout/counts` uses the answer for `Shared` ([part 2](02-values.md), section 9). The fact that each task stays on its thread is no proof that there is only one.
- A later function that starts a thread gets its inputs moved, and starts its own loop there.

## 11. An entry that waits

`project/start` writes the entry method for `main`. It reads the declared result in the signature of the instance, not in the slots of its body: a function that is not async can return a `Task<void>` too.

    make the loop of this thread
    .try {
        .try {
            call main once
            Task<void>: Start.Run(task) takes the task, runs the loop until it has ended, and moves out its end
            void:       Start.Run() runs the loop only if a source is registered
            leave zero
        } finally { close what is left, run the releases that belong to this thread, end the loop }
    } filter (Fault.Take) { Start.Uncaught(error); leave one }

- An error before the first wait, one after it, and one of the cleanup reach the same `catch`. The last one is reported. Its filter is that of every handler ([part 4](04-functions.md), section 11): the text of an error of a library is read at the throw, and a lack of memory is not caught.
- **`Start.Uncaught`** writes out what is in the output buffer, then `Error: ` with the text to the error output, and the line `    at path:line:column` if the error has a place. The exit code is 1.
- **A wait that nothing can end.** If the task of `main` has not ended, the queue is empty and no source is registered, no entry can ever come. `Start.Run` ends this with an error through the same `catch`. The three are tested under the lock of the queue. There is no time limit.
- The start never blocks on a task of .NET whose continuation needs this loop.
- **An async function for callers in C#** is refused with `CIL_EXPORT` at first ([part 6](06-libraries.md), section 11). When it is supported, it needs a loop on the calling thread. Without one the call ends with an error that says so, before anything of the body runs.
- A library has no entry method.

## 12. Tests

The groups are in [part 8](08-tests.md). For this part:

- `cases`: the shared cases for tasks and sequences. Where the order of two tasks after an `await` of an ended one is not fixed, a case must not compare it.
- `programs/tasks`: at each wait of a body: going on, an error, closing. The order of releases for each. Two regions, one in the other. A temporary that is lent across a wait with an index.
- `programs/tasks`: each state of section 8 closed by `break`, `return`, an error and the close of the outer task. A `yield*` of both kinds. 100,000 ready results, and 100,000 tasks that end one after the other.
- `programs/threads`: a result that arrives during the registration, before the close and after it, and an entry for a wait that is over. Two loops at the same time. The thread of each step, close and release is recorded and compared.
- `programs`: `main` as `void`, as an async function and as a plain function that returns a task; an error at once and after a wait; a finalizer that fails; a stalled `main`; a source that ends without a value.
- `runtime`: `Loop` and `LibraryTask` called from C#, with several threads that end tasks while the loop goes to sleep.
- `cost`: T1, T2, T7 and T8, an item of an async generator, and the memory of 100,000 tasks that wait.
