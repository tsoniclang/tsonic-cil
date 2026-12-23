# 3. Functions

[Index](README.md) · [Values](01-values.md) · [Loans and releases](02-loans-and-releases.md) · [Tasks and threads](04-tasks-and-threads.md)

## 1. Files

| File | Owns | Excludes |
| --- | --- | --- |
| layout/result | whether a result is a value or goes to an address | |
| layout/environment *(not written yet)* | whether the captures of a function are in the frame or in an object | |
| layout/code *(not written yet)* | the classes with the code of function types and interfaces | |
| emit/call | calls, inputs, results | calls of libraries |
| emit/closure, emit/view *(not written yet)* | function values, interface values | |
| emit/code *(not written yet)* | the classes of `layout/code` as definitions | |
| emit/control | `Choose`, `Loop`, `Leave` | releases |
| emit/protect *(not written yet)* | `Protect` | |
| emit/fault | what an operation does when it fails | |
| emit/number | arithmetic, comparison, conversion | |

## 2. Generics

**Every closed instance is a method of its own**, as `Program` lists it. A .NET generic is not used for code of the program.

| | One method for each instance | .NET generic |
| --- | ---: | ---: |
| count equal texts in a list | 0.90 ns | 2.05 ns |
| read texts from a list | 0.51 ns | 0.50 ns |

- .NET shares one body between all instances over classes, and looks up in a table at run time what differs. Over value types it makes one body for each instance too. As classes of a program are value types here, there is little that it could share.
- **Not possible with .NET generics** in any case: static arguments, type constructors as arguments, a `ref struct` as an element, a union that collapses.
- **Size.** 25,000 small functions give 5 MB of native code, about 150 bytes for each, and take 10 s to compile with 8 cores. 2,500 functions take 1.9 s.
- The native compiler puts bodies with the same instructions together if the project asks for it (`IlcFoldIdenticalMethodBodies`). That is a setting of the user.

**The runtime is generic** (`List<T>`, `Map<K, V, H>`). Its small methods are always inlined, so that the table of shared bodies is not needed: the second row above. What is called for a type with references, such as growing a list, copies whole blocks and does not depend on `T`.

## 3. Calls and results

A function is a static method. The receiver is the first input. The order of the inputs is that of the language.

**Inputs** have the forms of [part 2](02-loans-and-releases.md), section 2. A small input that is lent for reading is a value only if `Program` answers that no result, no stored loan and no comparison of places needs its address. Without this answer it is a reference. An owned input is a value up to 16 bytes, and above that a reference to a slot that the caller gives up. The caller does not use the slot again, so no copy is needed.

**Results.** Up to 16 bytes, a result is returned in registers. A larger one is written through an address, the last input. The place `result` of the body is that address, so an object or an array is built directly at its destination.

| | As .NET returns it | At an address |
| --- | ---: | ---: |
| 24 bytes | 1.31 ns | 1.09 ns |
| 64 bytes | 1.52 ns | 1.39 ns |
| `int32[256]` | 199 ns | 126 ns |

- **Which address.** The caller gives the final place only if nobody can see the place while the call runs, neither when it succeeds nor when it fails: it is a slot of the caller, this is its first store, no input of the call refers to it, and no handler, finalizer or release reads it after a failure. In every other case, also without a proof, it gives a temporary, and copies. So a failing call never leaves half a value behind in a place that somebody can see: `x = f()` with an old value in `x` uses a temporary. A field of an object and an element of a list are such places too. The same rule holds for an object or an array that is built part by part at its destination.
- A body with several result slots (part 8 of the compiler) writes the one for the last `return` into the address. The others are locals.

**Tail calls** are not promised.

**The stack.** `main` runs on the first thread of the process, with the stack that the platform gives it. Too deep a recursion ends the program. That is the same as in C#.

## 4. Function values

    ref struct (for a call)    { ref byte captures; Code code; }
    struct (owned)             { object captures;   Code code; }

`Code` stands for one abstract class for each function type, for example `Code_int32_int32` with the method `Call(ref byte captures, int x)`. Each arrow, and each declared function that is used as a value, gives one sealed class with the body, and one object of it that the native compiler puts into the program file. Nothing is allocated for the code.

| Calls of a function value | Ours | Delegate |
| --- | ---: | ---: |
| body known at the call | 0.21 ns | - |
| 1 body of this type in the program | 0.23 ns | 1.05 ns |
| 2 bodies | 0.45 ns | |
| 3 bodies | 0.67 ns | |
| 8 bodies | 1.09 ns | |
| made and called once, captures in the frame | 2.5 ns | 8.7 ns, 72 bytes |
| made and called once, owned | 4.2 ns, 24 bytes | the same |

**Why an object with a virtual method** and not a pointer to the code: a call through a pointer takes 1.26 to 1.36 ns, and the native compiler never looks behind it. It knows all classes of the program, so for up to three bodies it compares and inlines them. The earlier proposal of 2026-12-22 had pointers.

**Captures in the frame.** The captures are a value in the frame of the function that makes the arrow, and the function value has a reference to it. Nothing is allocated. This is right if

1. neither the function value nor a copy or a part of it can exist after this call has ended. `Program` answers this for each arrow (part 0 of the compiler, section 7); and
2. it is not replaced through an input for change, and its slot is written once each time its scope runs; and
3. its slot has no cell and no stored loan (rule R5 of part 2).

So `each(items, (x) => { total += x; })` allocates nothing, although the input is `mut<(x: int32) => void>`: `each` calls it and does not replace it.

**Captures in an object.** Every other arrow. The object is one of our own, with the captures as its value. Loans in it are stored values or stored loans ([part 2](02-loans-and-releases.md), section 4). A function without captures has none.

**Known bodies.** With `ValueTarget.known` the call goes to the method directly.

**Release.** `Code` has a second method `Drop(object captures)`, if any body of this type owns something that has a release. The object knows its class, so a value that is lent needs no information about it.

## 5. Interface values

The same two words: the value, and an object with one method for each member of the interface.

    ref struct (lent)   { ref byte value; Face face; }
    struct (owned)      { object value;   Face face; }

Each `Delivery` of the compiler gives one sealed class of `Face` and one object. An owned value is in an object of its own, a `@reference` object is used as it is.

| C# | Difference |
| --- | --- |
| a `class` that implements an interface | the same two loads and one jump. C# searches the table of interfaces of an object, ours is found directly: 3.56 ns and 3.81 ns (2026-12-22). |
| a `struct` that implements an interface | C# makes an object at each conversion: 7.31 ns, 24 bytes |

A value that is lent as an interface needs no object: `draw(tile)` with `s: Shape` passes the address of `tile`. So `tile` needs an address, also if it is small. All methods that one call of an interface can reach have the same forms for their inputs and results.

`mut<Shape>` is a reference to a slot of the second form. The compiler guarantees that such a slot exists.

## 6. Control flow

- Branches, loops and ways out are jumps. The JIT sees the same loops as from C#.
- A loop has its test at the end, as the C# compiler writes it.
- `Leave` out of a protected region is the instruction `leave`. It runs no `fault` region.

**`Protect` with a handler.** The `catch` region stores the error into the slot of the handler and leaves. The code of the handler follows after the region. So it can wait, leave by any way and use locals that are in registers.

**`Protect` with a finalizer** has two forms:

| When | Form |
| --- | --- |
| the finalizer ends normally or with an error, and does not wait | a `finally` region of .NET. Inlined and free, as section 6 of [part 2](02-loans-and-releases.md) shows. |
| it can leave by itself (`return`, `break`), or waits | a `catch` region stores the error, and every way out stores a number. Then the finalizer runs as ordinary code and goes on by the number. |

The second form is what C# does for `await` in a `finally`. IL does not allow a jump out of a `finally` region.

**Expressions.** `Program` says which temporaries can be written at their use (`program/nesting`). The instructions of such a temporary are kept as one group and are put into the operation that uses it, in the order of its inputs. So the value goes through the stack of IL and needs no local. A `Choose` that gives a value is such a group too. .NET empties the stack at the start of a protected region and at a `leave`; so before a region all open values get locals. Every other temporary, and every local, is a local of the method: the value itself, or a reference for a loan.

- Locals are not set to zero by the method. The compiler has proved that each is written before it is read, and .NET sets references to zero in any case.
- A constant that is given where a loan is expected gets a local, and its address is given.

## 7. Errors

An error is a .NET exception of the class `Fault` of the runtime. It has a text and, for errors of the language, the category and the place in the source.

| | Exceptions | Error as a result, tested after each call |
| --- | ---: | ---: |
| a parser where nearly every function can fail, no failure, per character | 2.41 ns | 3.31 ns |
| the same with a failure 9 calls deep | 9,400 ns | 62 ns |
| throw through 1 call | 1,370 ns, 240 bytes | |
| throw through 50 calls | 25,400 ns | |

**Reason.** Nearly every call can fail in Tsonic, because an index can be wrong. Errors as results would make the way without a failure a third slower, everywhere. An error is not for expected results: the language has unions for these.

- **An error of a library** needs no region around the call. A region would cost 2 ns for each call, because it prevents inlining. The exception is turned into a `Fault` by the **filter** of the handler that catches it. .NET runs filters at the moment of the throw, before any `fault` or `finally` region on the way. So the text is read when the error arrives, as part 15, section 5 of the compiler asks. Half of a pair in it is treated by part 18, section 1. This was tried: a release on the way changed the text of the exception, a filter had the old text and a `catch` the new one.
- **`error.message`** is the field of the `Fault`. Reading it runs no code of the library and copies nothing. An error of the language has the fixed text of its category.
- If the library fails while its text is read, the text is the name of the exception class. A filter must not fail, because .NET would then ignore the handler.
- A `Fault` is made by the filter, one for each library exception that a handler catches. `finally` and releases never see it.
- `throw error` with a caught error throws the same object again.
- .NET records the calls that an exception passes. This cannot be turned off, and is most of the cost above.
- An uncaught error ends the program as part 0, section 7 of the compiler says. `Start` writes the message.
- A lack of memory, a stack that is too deep, and a broken assembly are no errors of the language. They end the program.
- **Checks** of an index, a divisor, a shift, a conversion are a comparison, and a call that never returns, with the place in the source as numbers. The call stands beside the check, so the values that are open on the stack do not have to be saved. The native compiler moves it to the end of the method, because a `throw` follows it. The text of the place is only made for a message.

## 8. Numbers

| Operation | IL | Remark |
| --- | --- | --- |
| `+ - *` on 32 and 64 bits | `add`, `sub`, `mul` | they wrap |
| on 8 and 16 bits | the same, then `conv.i1` and so on | |
| with `checked` | the operation, then a test of the result | not `add.ovf`: its exception does not know the place in the source |
| `/`, `%` | test for 0 if the compiler says that it can fail; test for −1 for signed types, because .NET fails for the smallest value | no test for a known divisor |
| shift | test of the count if it can fail | .NET itself would use the count modulo the width |
| `/`, `%` on floats | `div`, `rem` | tested: `5.5 % inf`, `-0 % 3`, `inf % 2` |
| float to integer | test of the range, then `conv` | the result of .NET outside the range is not defined |
| `uint64` to `float32` | `conv.r.un`, `conv.r4` | rounds once: 9,223,372,586,610,589,697 gives 9,223,373,136,366,403,584 |
| comparison of floats | `clt`, `cgt`, and the `.un` forms for the negation | so that NaN is right on both ways |

**Numbers as text.** .NET gives the same shortest digits as the language asks for and another notation: `1E+21` for `1e+21`, `1E-07` for `1e-7`, `1.2345678901234568E+20` for `123456789012345680000`. `NumberText` takes the digits of .NET, in a buffer in the frame, and writes them in the notation of the language.

## 9. Text

`string` of .NET, UTF-16.

| Operation | How |
| --- | --- |
| `===` | `String.Equals` |
| `+`, templates | all parts are measured first, then one text is made. Numbers are written into a buffer in the frame first. Three parts and a number: 20 ns and 56 bytes; with a text for the number 22 ns and 95 bytes. |
| `find`, `contains`, `startsWith` | the functions of .NET for ordinal comparison, which use vector instructions |
| `compare` | the common beginning is skipped with vector instructions, then one unit decides. Units from D800 on are ordered so that the result is that of characters. 5.6 ns, `CompareOrdinal` 3.9 ns, which has another order for characters above FFFF. |
| `for…of` | one unit, or two for a pair: 0.68 ns for each unit. `EnumerateRunes` of .NET takes 1.94 ns. |
| `upper`, `lower` | .NET for all characters with a simple mapping. A table of the 100 or so special ones of Unicode, and the rule for `Σ` at the end of a word. .NET leaves `ß`, `ŉ` and `İ` as they are and makes `ασ` from `ΑΣ`. |
| `trim` | by the property White_Space of Unicode, with a table. U+0085 is taken off, U+FEFF is not. |
| `join` | the sizes are added first: 4.6 ns for each part, `StringBuilder` 14.4 ns |
| `Position` | the text and a number. Two texts are compared as references first, then by length, then by contents. |

The culture of the computer has no influence. The project is built with `InvariantGlobalization`, so that no library for cultures is loaded.

## 10. Loops over values

`emit/step` *(not written yet)* owns how a loop goes on. The loop itself is the `Loop` of core. There is no iterator object for anything but a sequence that is a value.

| Source | Form | Cost for each item |
| --- | --- | --- |
| `T[N]` | an index in a local, up to a constant. The address of the array is that of its place. | 0.22 ns |
| `T[]`, `Slice<T>` | the count and the address of the first element in locals, because nothing can change them during the loop. No check. | 0.22 ns; `foreach` over `List<T>` compares a version number each time |
| a class of the program with `implements Indexed<T>` | `count()` once, then `at(i)` as an ordinary direct call that checks | 0.72 ns with the check; C# with `IReadOnlyList<T>` 2.38 ns, with `foreach` 6.42 ns |
| an interface value `Indexed<T>` | the same through the two words of section 5 | 1.23 ns |
| `string` | an offset in a local; one unit or two | 0.68 ns for each unit |
| `Map` | a number in the block of entries, over the gaps. `entry.key` and `entry.value` are two references into the entry. No object for the pair. | 0.65 ns, `Dictionary` 1.71 ns |
| `Set` | the same with the key only | not measured on its own |
| `Sequence<T>` from a known generator | its state in the frame, one direct call for each step | [part 4](04-tasks-and-threads.md), section 3 |
| `Sequence<T>` as a value | one virtual call for each step | the same |

- **The item.** For a lent source it is a loan: a value up to 16 bytes, and otherwise a reference. So a loop over large elements copies none. For a sequence it is a slot of the round.
- **Leaving a sequence early.** `break`, `return` and an error first release the item and then close the sequence, once. On the normal ways these are releases of the plan before the jump. On an error they are in the `fault` region of the loop. A sequence that has ended or failed by itself has its state "ended", and closing it does nothing.

      for (const row of rows()) { if (row.last) break; use(row); }

  `break` releases `row`, then runs the `finally` blocks of `rows` through its `Close`, then goes on after the loop.

| A generator of 10 items, left at the sixth, for each whole loop | |
| --- | ---: |
| state in the frame | 6.8 ns, 0 bytes |
| as a value | 13.6 ns, 32 bytes |
| C# iterator with `foreach` and `break` | 48.5 ns, 40 bytes |

- `await` and `yield` inside a loop over a lent source are refused by the language (SUSPEND03). So no count, address or place of such a loop ever has to be saved. A loop over a sequence can wait, and then the sequence lives in the object of the body.

## 11. Slice 2 implementation order

The following work starts from the existing method writer. Use the closed
operations and the verified facts from the same body. Keep ordinary code
outside protected regions on its existing path.

### Error values and throw

* `src/runtime/catalog.ts` owns the imported reference type
  `Tsonic.Runtime.Fault` in the existing runtime assembly. Publish
  `typeFault: ImportedType`, `newFault(tree: mut<Tree>): Id<ImportedMethod>`
  and `faultText(tree: mut<Tree>): Id<ImportedMethod>`. Both methods have
  `Signature.instance` set. The constructor is `.ctor(string): void`.
  The accessor is `get_Message(): string` with zero explicit parameters.
  It returns the stored text of the sealed class in `runtime/Fault.cs`.
* `layout/shape.ts` recognizes the standard library Error identity. Represent
  it by a distinct `FaultShape` in the existing choice. `OutputTypes.of`
  uses the imported reference above. `layout/size.ts` counts one managed
  word. A user class named Error retains its own layout.
* `emit/call.ts` handles `BuiltInTarget` for `builtError` and
  `builtErrorText` before requesting a user or external signature. Each
  has one input and produces one value. Load the text once and issue
  `newobj` for the first. Load the receiver once and call the accessor for
  the second. If the slot holds a loan, load the object through the address
  as in `hand`. The instance receiver stays outside the signature's input
  list. Discarding either result must consume the stack value exactly once
  without asking for a user signature. Preserve the refusal for every other
  unimplemented operation.
* `emit/control.ts` loads the `Taken` of `ThrowExit.error` and emits
  `ilThrow`. Rethrowing a caught error preserves the same object. Check
  literal and computed texts, a borrowed receiver, a discarded read,
  rethrow, a user class with the same spelling and a caught division error.
  A native exception requiring conversion still needs the filter in §7.

### Protected blocks and exits

`emit/body.ts` retains the recursive traversal. Add
`Writer.protect(this: mut<Writer>, id: OperationId, operation: Protect): void`.
`emit/protect.ts` owns assembling an IL region from already emitted
instruction groups. It never calls the writer. `emit/control.ts` owns the
choice of transfer for a resolved target. `emit/frame.ts` tracks active
regions and the nesting level at which a loop target was defined.

1. Settle held expressions belonging to the incoming path before starting
   a region. Keep branch-local pending ranges separate. The evaluation
   stack must be empty at each protected entry and every `leave`. The
   catch entry alone has an exception on it. Store it immediately in the
   home of `Handler.error`. Leave to the user's handler outside its own
   catch, within any enclosing finalization. A throw there cannot reenter
   that catch. A normal path skips the handler.
2. Use a branch within one protected extent and `leave` when crossing
   outward. Target the exact loop's step for continue and its end for
   break. Do not branch into a region. Route a return crossing a region
   to a method epilogue with a stable local for the result. Ordinary
   returns stay direct. Emit neither a return nor an outgoing jump inside
   a native finally.
3. For a finalizer that only completes or throws, use a real finally,
   ending the completing path with `endfinally`. If a finalizer can
   replace an exit or suspend, use the continuation rows of
   `facts.operations.at(id).continuations`. Save the incoming edge and
   its value before leaving the inner region. Store a pending error in
   `Finalizer.pending`. Run the finalizer once as ordinary code. Dispatch
   the saved exit only on fallthrough. A new exit uses its own verified
   releases, including any abandoned pending owner. Each nested finalizer
   retains its own continuation. Reject unsupported suspensions until
   slice 5.
4. In `emit/source.ts` replace the highest-slot selection in `last()` with
   `directResult(): SlotId | null`. Only map a proven fresh result slot to
   the caller's hidden address. Require `isResult`, a unique destination,
   and no path that exposes a partial value or replaces the return.
   A single static write inside a loop can run many times. When the proof
   is unavailable, keep a local and copy to the caller only at successful
   method exit. Never redirect a construction over a live old value.

Exercise both branches of a large struct result, a throwing finally,
a replacement return, a loop carrying an owner, break and continue across
two regions, and a caught failure followed by a failure in the handler.
Verify traces and stack joins. Keep every previously working method and
its result. A compiler build alone would miss a broken return path.
