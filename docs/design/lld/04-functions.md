# 4. Functions

An id such as F5 is a row of [the measurements](../measurements.md).

## 1. Files

| File | Owns | Excludes |
| --- | --- | --- |
| `layout/result` | whether a result is a value or goes to an address | |
| `layout/environment` | whether the captures of a function are in the frame or in an object | what is captured |
| `layout/view` | the classes with the code of function types and interfaces | their bodies |
| `emit/module` | the types and methods of one module | |
| `emit/body` | one body, operation by operation; branches and loops | what one operation does |
| `emit/source` | the body that is translated, and the answers about it | |
| `emit/frame` | locals, open values on the stack, active regions | |
| `emit/result` | from an operation to the slot of its result | |
| `emit/call` | calls, inputs, results | calls of libraries, [part 6](06-libraries.md) |
| `emit/closure`, `emit/view` | function values, interface values | |
| `emit/code` | the classes of `layout/view` as definitions | |
| `emit/control` | `Leave`, and how a way out crosses regions | releases |
| `emit/protect` | the regions of `Protect` | the bodies inside |
| `emit/fault` | what an operation does when it fails | when it fails |
| `emit/number`, `emit/compute` | arithmetic, comparison, conversion, checks | |
| `emit/iterate` | how a loop over a value goes on | the loop itself |
| `emit/parts` | `Unpack`, `UnpackList`, `Split`, `SharedStep` | |
| `emit/pattern` | the operations of patterns | matching |
| runtime `Fault`, `Number`, `Pattern…`, `Unicode` | | |

## 2. Operations

Every operation of the core ([part 0](https://github.com/tsoniclang/tsonic/blob/main/spec/current/lld/00-core-and-program.md) of the specification, section 3). An operation that is not written yet ends with `CIL_UNSUPPORTED` at its place, never with an error of the compiler. [HLD](../HLD.md) section 6 says what is written.

| Operation | Output | File | Section |
| --- | --- | --- | --- |
| `Move` | load of the bits | `emit/transfer` | [3](03-loans-and-releases.md), 6 |
| `Copy` | load of the bits, or a call of the copy of the type. Nothing for a copy that `Verified.spare` names: the call gets the place itself, in the form of a loan. | `emit/transfer`, `emit/helper` | [2](02-values.md), 10 |
| `Borrow` | address, value, span or stored loan | `emit/transfer`, `emit/place` | [3](03-loans-and-releases.md), 2 |
| `Write` | releases of the old value, store | `emit/transfer` | [3](03-loans-and-releases.md), 6 |
| `Pin`, `Unpin` | nothing | `emit/transfer` | [3](03-loans-and-releases.md), 5 |
| `Arithmetic`, `Unary` | one instruction, with a test before or after it | `emit/number` | 12 |
| `Compare` | one instruction; `String.Equals`; positions through the runtime | `emit/number`, `emit/text` | 12, [2](02-values.md), 7 |
| `Not` | `ldc.i4.0`, `ceq` | `emit/compute` | 12 |
| `Convert` | `conv`, with a test before it | `emit/number` | 12 |
| `Bound` | comparison without a sign, failure | `emit/compute` | 11 |
| `Find` | a call of the runtime that gives the number of the entry | `emit/map` | [2](02-values.md), 8 |
| `Test` | comparison of the arm number, or with null | `emit/union` | [2](02-values.md), 4 |
| `Begin`, `Complete` | the slot of the object, set to zero if the type has references; nothing | `emit/build` | 5 |
| `ArrayBuild`, `ArrayFill` | the array or list at its destination, element by element; zeros | `emit/array`, `emit/list` | [2](02-values.md), 5 and 6 |
| `Unpack`, `UnpackList` | moves of the parts | `emit/parts` | 10 |
| `Split` | one check, two spans | `emit/parts` | 10 |
| `ClosureBuild` | captures in the frame or in an object, and the code | `emit/closure` | 6 |
| `InterfaceBuild` | value or loan, and the code | `emit/view` | 7 |
| `Widen` | number and bytes of the active arm | `emit/union` | [2](02-values.md), 4 |
| `Join` | sizes, one text, copies | `emit/text` | [2](02-values.md), 7 |
| `Call` with an `InstanceId` | `call` | `emit/call` | 5 |
| `Call` with a `ValueTarget` | `call` if `known` has a body or an external function, else `callvirt` of the code | `emit/closure` | 6 |
| `Call` with a `SlotTarget` | `callvirt` of the code | `emit/view` | 7 |
| `Call` with an `ExternalId` | the linked method, with conversions | `emit/library` | [6](06-libraries.md), 7 |
| `Call` with a `BuiltInTarget` | by its family: list, text, map, pattern, resource, `Unknown`, place | `emit/list`, `slice`, `text`, `map`, `pattern`, `shared`, `unknown`, `transfer` | [2](02-values.md); 13; [6](06-libraries.md) |
| `Start` | the first place where a sequence waits | `emit/suspend` | [5](05-tasks-and-threads.md), 7 |
| `Await`, `Yield` | save, return, go on | `emit/suspend` | [5](05-tasks-and-threads.md), 4 and 7 |
| `Advance` | step of a sequence, with `waits` a wait | `emit/iterate`, `emit/suspend` | 9, [5](05-tasks-and-threads.md), 8 |
| `Scope` | the block, its flags, its regions and its releases | `emit/body`, `emit/cases` | [3](03-loans-and-releases.md), 7 |
| `Choose` | a branch | `emit/body` | 8 |
| `Loop` | labels and a jump back | `emit/body` | 8 |
| `Protect` | regions | `emit/protect` | 8 |
| `Leave` | `br`, `leave`, `ret` or `throw` | `emit/control` | 8 |

**Never in a closed body:** `OpenCompute`, `StaticConstant`, `OpenNumber`, `RequirementTarget`, `EvaluationTarget`, `Quoted`. One of them is an internal error. `spares(operation)` says that nobody uses a `Test`, a `Not` or a loan; then nothing is written.

## 3. Instances

**Every closed instance is a method of its own**, as `Program` lists it. A .NET generic is not used for code of the program.

- .NET shares one body between all instances over classes and looks up in a table at run time what differs, which takes twice the time (F2). Over value types it makes one body for each instance too, and classes of a program are value types here.
- Static arguments, type constructors as arguments, a `ref struct` as an element, and a union that collapses are not possible with .NET generics.
- **Size.** 25,000 small functions give 5 MB of native code and take 10 s to compile with 8 cores (O4). The native compiler puts bodies with the same instructions together if the project asks for it (`IlcFoldIdenticalMethodBodies`), which is a setting of the user.

**The runtime is generic** (`List<T>`, `Map<K, V, H>`). Its small methods are always inlined, so the table of shared bodies is not needed (F1). What is called for a type with references, such as growing a list, copies whole blocks and does not depend on `T`.

**What generic code leaves here.** The instance has the types that were chosen, so nothing below needs a form of its own: default types and types from claims; `...xs` as a list of types, with one input for each; a union or types of numbers as a bound, also in `typefn`; type constructors, `F<_>`. The operation on a number is the one of the closed type.

**Functions made by `code`** ([part 23](https://github.com/tsoniclang/tsonic/blob/main/spec/current/lld/23-code.md) of the specification) are ordinary instances. The place of the `code` has the function as a constant, and a call has it in `ValueTarget.known`, so it is a direct call. The text, the list of types and the tree are gone. The method is named `code` ([part 1](01-output.md), section 6). It has no place in a source file, except where a place of the text leads to one; an operation without a place gets no line in the debug file and no place in a message.

**`ast`** ([part 22](https://github.com/tsoniclang/tsonic/blob/main/spec/current/lld/22-ast.md) of the specification) never reaches a backend: a function with such an input has an instance only with the tree put in, and a published `Program` has neither the type nor a value of it.

## 4. Order of reading

The operands of an operation are read from left to right, in the order of the core. IL has a stack, so this is the order in which the instructions stand.

- `lateNesting` says which temporaries can be written at their use. The instructions of such a temporary are kept as one group and are put into the operation that uses it, in the order of its inputs. So the value goes through the stack of IL and needs no local. A `Choose` that gives a value is such a group too.
- **Reason for not using a local for each:** the native compiler optimizes at most 1,024 locals of one method.
- .NET empties the stack at the start of a protected region and at a `leave`. So before a region all open values get locals. `lateNesting` guarantees that nothing is open at a wait.
- Every other temporary, and every local of the program, is a local of the method: the value itself, or a reference for a loan.
- Locals are not set to zero by the method. The compiler has proved that each is written before it is read, and .NET sets references to zero in any case.
- A constant that is given where a loan is expected gets a local, and its address is given.
- The index of a place is computed once, before what stands behind it.

## 5. Calls and results

A function is a static method. The receiver is the first input. The order of the inputs is that of the language.

**Inputs** have the forms of [part 3](03-loans-and-releases.md), section 2. An owned input is a value up to 16 bytes, and above that a reference to a slot that the caller gives up. The caller does not use the slot again, so no copy is needed. An input that is taken apart by a pattern is one input with its written type, and its slot has no name.

**Results.** Up to 16 bytes, a result is returned in registers. A larger one is written through an address, the last input (F11, F12, A1 to A7).

- **Which address.** The caller gives the final place only if nobody can see the place while the call runs, neither when it succeeds nor when it fails: it is a slot of the caller, this is its first store, no input of the call refers to it, and no handler, finalizer or release reads it after a failure. In every other case it gives a temporary, and copies. So a failing call never leaves half a value behind in a place that somebody can see: `x = f()` with an old value in `x` uses a temporary. A field of an object and an element of a list are such places too.
- **Inside of the body** `Source.directResult()` gives the slot that stands for this address: a result slot (`isResult`) with one `return`, whose value no path shows before it is complete or replaces afterwards. A single store in a loop can run many times, so it does not count as one. If there is none, the result is a local and is copied to the address at the end of the body. A body can have several result slots; the others are locals.
- `ReturnExit` without a slot writes no value: the finalizer that caused it never ends normally.
- A constructor builds its object in the same way. `Begin` sets the storage to zero if the type has references, because an error can release a part of it.

**Tail calls** are not promised. **The stack.** `main` runs on the first thread of the process, with the stack that the platform gives it. Too deep a recursion ends the program, as in C#.

## 6. Function values

    ref struct (for a call)    { ref byte captures; Code code; }
    struct (owned)             { object captures;   Code code; }

`Code` stands for one abstract class for each function type, for example `Code_int32_int32` with the method `Call(ref byte captures, int x)`. Each arrow, and each function that is used as a value, gives one sealed class with the body, and one object of it that the native compiler puts into the program file. Nothing is allocated for the code.

**Why an object with a virtual method** and not a pointer to the code: the native compiler never looks behind a pointer (F3). It knows all classes of the program, so for up to three bodies it compares and inlines them (F5). With eight bodies called in turn it is slower than a pointer with two (F6, F7).

**Captures in the frame.** The captures are a value in the frame of the function that makes the arrow, and the function value has a reference to it. Nothing is allocated (F8). This is right if

1. neither the function value nor a copy or a part of it can exist after this call has ended; and
2. it is not replaced through an input for change (`replaced` of `LoanFlow`), and its slot is written once each time its scope runs; and
3. its slot has no cell, and nobody has a stored loan of it ([part 3](03-loans-and-releases.md), section 3); and
4. no second captures of the same arrow are alive when these are made, because the frame has one place for them. This includes that the value is not put into a list, a map, a field, another capture or an arm: there it has the owned form.

`Stays.inside` of `Program` answers 1, 2 and 4 for the `ClosureBuild`. `layout/environment` asks it, and adds 3, which is about the forms of loans here. If one of the answers is no, the captures are in an object.

So `each(items, (x) => { total += x; })` allocates nothing, although the input is `mut<(x: int32) => void>`: `each` calls it and does not replace it.

Condition 4 excludes the following loop, although no function value outlives the call. Every round has captures of its own, and all of them are alive together:

    for (…) fs.add(move((): int32 => k));      // fs is a local list, called after the loop

**Captures in an object.** Every other arrow. The object is one of our own, with the captures as its value. Loans in it are values or stored loans. A function without captures has none.

**Known bodies.** With `ValueTarget.known` the call goes to the method directly (F9), with the captures as its first input. The value itself is still evaluated, in its place in the order.

**Release.** `Code` has a second method `Drop(ref byte captures)`, if any body of this type owns something that has a release. It gets the reference that a call gets, so it is the same for captures in the frame and in an object. The method of an arrow whose captures own nothing does nothing. A value that is lent is not released.

## 7. Interface values

    ref struct (lent)   { ref byte value; Face face; }
    struct (owned)      { object value;   Face face; }

Each `Delivery` gives one sealed class of `Face`, with one method for each function of the interface, and one object. An owned value is in an object of its own, a `@reference` object is used as it is.

`Face` has three methods more, for a value that is owned. The functions of the program call them and never ask which class it is:

| Method | Answer |
| --- | --- |
| `ref byte Lend(ref object value)` | the address for the lent form. For a class that is a value it is that of the data in the object. For a `@reference` class it is that of the field `value` itself, because its functions take the slot with the reference. |
| `object Hold(object value, object holder, nint slot, out nint offset)` | the object and the distance for a stored loan. The slot with the owned value lies in `holder` at the distance `slot`. For a class that is a value the answer is the object with the data and the distance of the data; for a `@reference` class it is `holder` and the distance of the field `value`. It exists if a value of this interface is lent in the stored form. |
| `void Drop(object value)` | releases the value: its hook and its parts. It exists if one of the classes of this interface has something to release. An interface value that only lends its object is a loan, and the plan has no release for it. |

    const o: Shape = b ? new Tile(1) : new Dot(2);      // Tile is a `@reference` class, Dot is not
    read(o);                                            // `Lend`, then the call

- Against C# (F15): a class behind a .NET interface needs a search in the table of interfaces of the object, ours is found directly. A `struct` of C# becomes an object at each conversion.
- A value that is lent as an interface needs no object: `draw(tile)` with `s: Shape` passes the address of `tile`. So `tile` needs an address, also if it is small. All functions that one call of an interface can reach have the same forms for their inputs and results.
- **A slice as `Indexed<T>`.** A loan of a slice is the span itself, so there is no place with a count that the address could name. `a.slice(0, 2)` can be the result of a function in this way:

      function part(a: int32[]): borrow<Indexed<int32>, a> { return a.slice(0, 2); }

  So if a row of `rows.deliveries` has a slice for an interface type, the lent form of this type has a third word, the count, and each function of its `Face` gets it after the address: `ref struct { ref byte value; Face face; int length; }`. The address is that of the first element. All others behind this type, such as a list, give 0 and do not read it. Only `Indexed<T>` can have a slice behind it. The owned form stays as it is, because a slice is never owned.
- `mut<Shape>` is a reference to a slot of the second form. The compiler guarantees that such a slot exists.
- An interface of a library is another thing: [part 6](06-libraries.md), section 7.

## 8. Control flow

- Branches, loops and ways out are jumps. A `Loop` is written as the core has it: the body, the step, a jump back. Its test is the `Choose` with a `Leave` at the beginning of the body. The native compiler moves the test to the end by itself, so nothing is turned around here.
- A chain of `else if` or of `case` is a `Choose` inside of the block `no` of the one before. `emit/body` goes along such a chain in a loop, so a long `switch` needs no deep stack. A `switch` over whole numbers that lie close together becomes the instruction `switch`.
- **`do`** is the same `Loop` with its test in the step, so `continue` goes to the test. **A label** needs nothing here: `Leave` names the loop.
- **`switch`** over values is a chain of `Choose` with `Compare`. For texts the comparisons stay as they are.
- `Leave` inside of one region is `br`. Out of a protected region it is `leave`, which empties the stack and runs no `fault` region. A return out of a region stores the result into a local and leaves to the end of the method. `continue` goes to the step of its loop, `break` behind it, also through several regions.

**`Protect` with a handler.** The `catch` region stores the error into the slot of the handler and leaves. The code of the handler follows after the region, inside of the regions around. So it can wait, leave by any way, use locals that are in registers, and an error in it does not come back to the same handler. The normal way jumps over it.

**`Protect` with a finalizer** has two forms:

| When | Form |
| --- | --- |
| the finalizer ends normally or with an error, and neither it nor the protected body waits or gives an item (`yield`) | a `finally` region of .NET, without a cost that can be measured (E6) |
| the finalizer can leave by itself (`return`, `break`), or it or the protected body waits or gives an item | a `catch` region stores the error in `pending`, and every way out stores a number and its value. Then the finalizer runs as ordinary code and goes on by the number, with the rows `continuations` of the operation. A new way out takes its own releases, which include a pending value that nobody gets any more. |

A body leaves its regions at every wait, and a `finally` region would run each time: `try { await pause(); return 1; } finally { note(); }`. A `fault` region does not run then (K11). So the form is chosen while the program is compiled, and no region asks at run time why it is left.

The second form is what C# does for `await` in a `finally`. IL does not allow a jump out of a `finally` region. Each finalizer in another one keeps its own number.

`emit/body` stays the only file that goes through the blocks. `emit/protect` puts the finished groups of instructions together into regions and never calls it back.

## 9. Loops over values

The loop is the `Loop` of the core. `emit/iterate` writes how it goes on. There is no iterator object for anything but a sequence that is a value.

| Source | Form | Cost for each item |
| --- | --- | --- |
| `T[N]` | an index in a local, up to a constant. The address of the array is that of its place. | L5 |
| `T[]`, `Slice<T>` | the count and the address of the first element in locals, because nothing can change them during the loop. No check. | L5 |
| a class of the program with `implements Indexed<T>` | `count()` once, then `at(i)` as an ordinary direct call that checks | P1 |
| an interface value `Indexed<T>` | the same through the lent form of section 7 | P1 |
| `string` | an offset in a local; one unit or two | X1 |
| `Map`, `Set` | the number of the entry, over the gaps. Key and value are two references into it. | M5 |
| `Sequence<T>` from a known generator | its state in the frame, one direct call for each step | P3 |
| `Sequence<T>` as a value | one virtual call for each step | P3 |
| `AsyncSequence<T>` | a step that can wait | [part 5](05-tasks-and-threads.md), section 8 |

- **The item.** For a lent source it is a loan: a value up to 16 bytes if nobody needs its address, and otherwise a reference. So a loop over large elements copies none. For a sequence it is a slot of the round.
- **Leaving a sequence early.** `break`, `return` and an error first release the item and then close the sequence, once. On the normal ways these are releases of the plan before the jump. On an error they are in the `fault` region of the loop. A sequence that has ended or failed by itself is gone, and nothing closes it.
- **A loop that waits.** `await` and `yield` can stand in a loop over a list, an array, a text, a map or a set that the function owns ([part 9](https://github.com/tsoniclang/tsonic/blob/main/spec/current/lld/09-concurrency.md#loops-that-wait) of the specification). A managed reference cannot be in the object of the body. So the source, the count and the index or the cursor are saved, as `Facts.live` names them, and after the wait the address of the first element and the item are made again from their place (`Fillers.lent`). A loop without a wait keeps its references in locals. A loop over a sequence can wait too, and then the sequence lives in the object of the body.

## 10. Taking values apart

| Operation | Output |
| --- | --- |
| `Unpack` | the fields are moved into their slots in the order of the layout. No hook runs. For a value in a slot that nothing else reads, a slot can stand for the field itself. |
| `UnpackList` of an array | the named elements are moved to their slots, the others to `tail` or `skipped`, which are lists |
| `UnpackList` of a list | `count` gets the number of elements. A named slot has the type `T \| null` and gets the element or nothing. `tail` gets the block of the list: the elements behind the pattern move to its beginning in one pass, the freed places are set to zero. `skipped` gets a list of the elements in gaps and, if there is no rest, of those behind the last position, in their order, only if they have a release. |
| `Split` | one comparison of `at` with the count, then two spans, or two stored slices with one object. Both halves have the access of the source. |
| `SharedStep` | the offset, or a branch on the arm that gives the address ([part 2](02-values.md), section 3) |
| `Test` with several arms | [part 2](02-values.md), section 4 |

- None of the first three can fail. The time is one pass over what is moved.
- The parts are temporaries of a scope. The core moves each name out of its temporary and releases at the end of the scope what nobody took. Nothing here adds a release.
- A default is a `Compare` with the count and a `Choose`; a position that has to be there is a `Bound` against the count.

## 11. Errors

An error is a .NET exception of the class `Fault` of the runtime. It has a text and, for errors of the language, the place in the source.

**Reason.** Nearly every call can fail in Tsonic, because an index can be wrong. Errors as results would make the way without a failure a third slower, everywhere (E1). A failure costs 1.4 µs for one call and 25 µs through 50 (E4), and .NET records the calls that an exception passes, which cannot be turned off. An error is not for expected results: the language has unions for these.

- **Checks** of an index, a divisor, a shift, a conversion are a comparison, and a call that never returns, with the place as path, line and column. The call stands beside the check, so open values on the stack do not have to be saved. The native compiler moves it to the end of the method, because a `throw` follows it. Each error of the language has a method in `Fault` with its fixed text.
- **`new Error(text)`** is a `Fault` with this text and without a place. **`error.message`** reads its field. It copies nothing and runs no code of a library. `throw error` with a caught error throws the same object again.
- **An error of a library** needs no region around the call, which would cost 2 ns for each call, because it prevents inlining (E5, E8). The exception is turned into a `Fault` by the **filter** of the handler that catches it. .NET runs filters at the moment of the throw, before any `fault` or `finally` region on the way. So the text is read when the error arrives (K12). Half of a pair in it becomes U+FFFD. If the library fails while its text is read, the text is the name of the exception class. A filter must not fail, because .NET would then ignore the handler.
- **Every `catch` region has this filter**: that of a handler, that which keeps an error in `pending`, that around the cleanup of a return ([part 3](03-loans-and-releases.md), section 8), that of the list of pending work (part 3, section 9), that around the step of a task ([part 5](05-tasks-and-threads.md), section 4), and that of the entry. So the text is always the one at the throw, and none of them takes what the next point excludes.
- **The `Fault` that the filter has made waits in a local of the method**, one for each `catch`. A field of the thread would not do: a release on the way can catch an error itself. If a release fails on the way, .NET runs the filter again for the new error, and the local gets that one.
- `finally` and releases never see which kind of exception passes.
- **Not caught:** a lack of memory, a stack that is too deep, and a broken assembly. The filter answers no for them. They end the program.
- **An uncaught error** writes `Error: ` with the text, and the place if there is one, to the error output, and the exit code is 1 ([part 5](05-tasks-and-threads.md), section 11).

## 12. Numbers

| Operation | IL | Remark |
| --- | --- | --- |
| `+ - *` on 32 and 64 bits | `add`, `sub`, `mul` | they wrap |
| on 8 and 16 bits | the same, then `conv.i1` and so on | |
| with `checked` | the operation, then a test of the result | not `add.ovf`: its exception does not know the place in the source |
| `/`, `%` | test for 0 if `fails`; test for −1 for signed types, because .NET fails for the smallest value | no test for a known divisor |
| shift | test of the count if `fails` | .NET itself would use the count modulo the width |
| `>>>` of a signed type (`ShiftRightUnsigned`) | `shr.un`; for 8 and 16 bits `conv.u1` or `conv.u2` before it and `conv.i1` or `conv.i2` after it | the same test of the count |
| `**` of floats (`Power`) | `Math.Pow`, `MathF.Pow` | never fails |
| `**` of integers | a method of the runtime in `Number` that squares and multiplies, with the policy of `*` | the exponent is a `uint32`. Repeated multiplication would take as many steps as the exponent is large. |
| `/`, `%` on floats | `div`, `rem` | as the language says (K15) |
| comparison of floats | `clt`, `cgt`, and the `.un` forms for the negation | so that NaN is right on both ways |
| integer to integer | `conv`, after a test of the range if `fails` | |
| float to integer | test of the range, then `conv` | the result of .NET outside the range is not defined |
| `uint64` to `float32` | `conv.r.un`, `conv.r4` | rounds once (K14) |

`float32` is computed as `float32`. Numbers as text are in [part 2](02-values.md), section 7.

## 13. Regular expressions

[Part 19](https://github.com/tsoniclang/tsonic/blob/main/spec/current/lld/19-regular-expressions.md) of the specification fixes what matches: ECMA-262 of 2024 with the flag `u`, the same on every target. `System.Text.RegularExpressions` cannot give this: it differs in classes of characters, case, references back and what a group holds after a repetition, and it has no pairs of units as one character. So there is an engine of our own, written in C# for .NET, and it works on the UTF-16 text itself. A program that wants the engine of .NET imports `Regex` from `"System.Text.RegularExpressions"`.

| File in the runtime | Owns |
| --- | --- |
| `Pattern` | the classes `RegExp`, `Match` and `Matches`, and one method for each operation |
| `PatternCode` | from the text of a pattern to its steps |
| `PatternSearch` | the search for one match from a place |
| `PatternTables` | whether a character is in a set or has a property; the other cases of a letter |
| `Unicode` | the tables of Unicode 17.0 as data. `scripts/unicode.mjs` writes them from the lists of the shared `scripts/unicode.mjs` of the compiler ([part 24](https://github.com/tsoniclang/tsonic/blob/main/spec/current/lld/24-native-targets.md#11-tables-of-unicode) of the specification), so every target has the same ones. |

**The reader.** The compiler has checked each literal, so `PatternCode` reads only texts that are right, and does not report anything. For `new RegExp(text, flags)` the shared reader `src/patterns` of the compiler decides first. It is Tsonic, compiled by this backend when the backend is built, and delivered as `Tsonic.Patterns.dll`. Only a program with `builtRegExp` refers to it. Its limits hold here: groups at most 256 deep, at most 32,767 groups.

**From text to steps.** `PatternCode` makes one `int[]` of steps and one table of sets:

| Step | Does |
| --- | --- |
| character, set, any | compares one character, two units if it is a pair, forward or backward |
| start, end, word boundary | looks at the characters beside the place; `m` changes the first two |
| save | writes a place into a group. A repetition first clears the groups inside of it. |
| branch | remembers the second way, and goes the first one |
| repeat | counts, and stops after a round that has matched nothing |
| look ahead, look behind | runs steps on their own; backward for looking behind. What they found stays, their other ways are dropped. |
| reference back | compares with the text of a group; a group that took no part matches the empty text |

- **The search** is a loop over the steps with its own stack of remembered ways, an `int[]` that grows and is kept for the next search of the same thread. There is no recursion, so a long text does not end the native stack.
- **Where it can begin.** If every match begins with a known text or a small set, the beginning is found with the vector search of .NET (`IndexOf`, `IndexOfAny`).
- **A set** has a table of bits for the first 128 characters and sorted ranges for the others. With `i`, characters are compared after the simple folding of Unicode.
- **Time.** Some patterns need very long for some texts, as part 19 says. There is no time limit.

**Objects.** Each different literal is one `RegExp` in a field of a module, made before `main` ([part 2](02-values.md), section 11). It never changes, so it can go to another thread and be used inside of its own callback. A `RegExp` has no `===`. A `Match` has the text, an `int[]` with the two offsets of each group, −1 for a group that took no part, and the names of the pattern. Positions are made when they are asked for.

| Constant | Output |
| --- | --- |
| `builtRegExp` | reader, then the object; a mistake is an error with the text of the reader |
| `builtTest`, `builtMatch` | one search. With a position, the check that it belongs to the text comes first. |
| `builtMatches` | a sequence of the runtime ([part 5](05-tasks-and-threads.md), section 7) that owns its text and pattern. Directly in a loop its state is a value in the frame. |
| `builtSwap`, `builtSwapAll` | the parts are collected, then one text is made |
| `builtRewrite`, `builtRewriteAll` | `emit/pattern` writes the loop: next match, call of the function as in section 6, part of the result. So the runtime never calls the program, and an error of the function goes on as from every call. |
| `builtDivide` | one block of texts |
| `builtMatchText`, `builtGroup…`, `builtNamed…` | reads of the `Match`. A number or a name that the pattern does not have fails with `The pattern has no such group`. |

After an empty match the search goes on one character further, never into the middle of a pair.

## 14. Tests

The groups are in [part 8](08-tests.md). For this part:

- `cases`: the shared cases for functions, closures, interfaces, errors, numbers, records and patterns. A case with an operation that is not written yet gives `CIL_UNSUPPORTED` with a place.
- `printer`: jumps and regions of the forms in section 8, checked by the depth of the stack.
- `programs`: both branches of a large result; a `finally` that throws; a `return` in a `finally` in place of another one; a loop that carries an owner; `break` and `continue` across two regions; a failure in a handler; an async arrow that is stored.
- `programs`: a filter that reads the text of an exception while a release changes it; an exception whose text fails; the uncaught error with place and exit code.
- `cases` for numbers: all operations near the limits of each width, compared with the interpreter of the compiler.
- `programs/patterns`: the list of part 19, section 6, and random patterns and texts, compared with the target for JavaScript on a Node that has Unicode 17.0: matches, groups, positions. A text of 1,000,000 characters with a pattern that remembers a way for each.
- `runtime`: each table of characters against the lists of the shared compiler.
- `cost`: each row of the measurements F, P and E that has a form of ours; a pattern against `Regex` of .NET with the same result.
