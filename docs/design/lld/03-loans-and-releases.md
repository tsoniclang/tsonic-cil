# 3. Loans and releases

The compiler has proved all loans and has written down every release. This part says how both look. Nothing is proved again. An id such as E5 is a row of [the measurements](../measurements.md).

## 1. Files

| File | Owns | Excludes |
| --- | --- | --- |
| `layout/loan` | the form of each loan, from the two files below | the flow of loans, which `Program` answers |
| `layout/loan-demand` | which loans must be an address | which of them are stored |
| `layout/loan-stored` | which types and loans are stored in objects, which slots need a cell, which captures an object | why a loan needs an address |
| `layout/release` | which types have something to do at their release, and which of them contain themselves | the order |
| `emit/place` | a place as a value, as a reference, or as an object with a distance | |
| `emit/transfer` | `Move`, `Copy`, `Borrow`, `Write` | what a copy of a type does |
| `emit/cases` | the different lists in a protected region | what one release does |
| `emit/flags` | the variables of conditional owners | |
| `emit/release` | one release, lists of releases, the release function of a type | when a list applies |
| runtime `Stored`, `Pending` | stored loans; pending work of a release | |

## 2. The forms of a loan

A loan is a place and sometimes one thing more: a slice has a length, a loan of an interface value or of a function has the object with the code, and a loan of a union for reading has the number of the arm. There is one rule for all of them:

| Form | .NET | When |
| --- | --- | --- |
| **reference** | `T&`; `Span<T>`; a reference and the code; a reference and a number | the usual one. It can be only on the stack. |
| **stored** | the containing object, the distance of the place from its beginning, and the length, the code or the number, for some unions both of the last two | the loan is, or can become, part of an object |
| **value** | the bits of `T` | a loan for reading whose address nobody needs |

    struct Stored<T>      { object owner; nint offset; }
    struct StoredSlice<T> { object owner; nint offset; int length; }
    struct StoredCode     { object owner; nint offset; Code code; }
    struct StoredIndexed  { object owner; nint offset; Face face; int length; }      // Indexed<T> with a slice behind it
    struct StoredArm      { object owner; nint offset; uint arm; }
    struct StoredArmCode  { object owner; nint offset; uint arm; object code; }

- **From stored to reference:** one addition at each use (V7). The reference is not kept.
- **From reference to stored: impossible**, because .NET does not say in which object a reference points. So a loan that will be stored has this form from its origin on. Section 3 finds these loans before any form is chosen.
- `mut<T>` is never a value. For a `@reference` class it is a reference to the slot, because the borrower can replace the whole object. `mut<Slice<T>>` is the slice itself.
- A loan as a value is no copy in the sense of the language: the borrower releases nothing, and nobody can change the place meanwhile.

**A loan of a union for reading** is the number of the arm and a reference to the value of the arm, not a reference to a union:

    ref struct { uint arm; ref byte value; }

    function f(x: A): borrow<A | B, x> { return x; }

- `x` is a plain `A`, and nowhere is there a union with its number. So the loan gets the number of `A`, which is a constant, and the reference to `x`. Nothing is copied, and the loan names the original, also for a comparison of identity.
- From a place with a union it gets the number that stands there and the address of this arm. Nobody can change the arm while the loan lives.
- For `A | B | null` the number 0 says that nothing is there.
- `Test` compares the number. After it the reference is the loan of the arm.
- It has the form of a value by question 3 of section 3, as every loan, if the whole union has at most 16 bytes and nobody needs an address.
- `mut<A | B>` is a reference to the place with the union, because the borrower can store another arm. The language does not let it go through `Widen`.

**An arm that is an interface or a function.** `s: Shape` that is already lent is an address and a `Face`, and no slot has the two words of an owned value. So the loan of a union with such an arm has a third word, the `Face` or the `Code` of the arm. It is null for the other arms:

    ref struct { uint arm; ref byte value; object code; }

    function wide(s: Shape): borrow<Shape | Big, s> { return s; }

- The first word is the number of `Shape`, the other two are those of `s`. After the test, `value` and `code` are the loan of the arm. The number says which class `code` has, so its class is not tested.
- A `Dot` that is lent as `Shape | Big` gets the number of `Shape`, its address and its `Face`.
- An arm `Indexed<T>` with a slice behind it has the count as one word more, also in the stored form ([part 4](04-functions.md), section 7).
- From a place with an owned value of this arm, `Face.Lend` gives the address ([part 4](04-functions.md), section 7).

**`Widen` of a loan.** An arm has the same number in every union ([part 2](02-values.md), section 4). So between two forms with a number nothing happens, except that `code` is null, and the count 0, if only the wider one has them. The other cases are between a form with a number and one without:

| From | To | Output |
| --- | --- | --- |
| `A` | `A \| B`, `A \| B \| null` | the number of `A` and the reference |
| `A \| null` | `A \| B \| null` | a test of the sign of absence of section 4: the number of `A`, or 0 |
| `A \| B \| null`, `B` excluded by a test | `A \| null` | the reference, or the sign of absence for the number 0 |
| `A \| B`, `B` excluded by a test | `A` | the reference |

**The containing object.** `emit/place` follows a place step by step and always knows the object and the distance. The object is that of the storage in which the place really is, never that of a handle or of a copy on the stack.

| Step | Object | Distance |
| --- | --- | --- |
| slot with a cell | the cell | that of its field |
| slot without a cell | none. A stored loan cannot begin here. | |
| `FieldStep`, `SharedStep`, `ArmStep`, `PayloadStep` of `T \| null`, `ElementStep` of an array in place | the same | plus the distance inside |
| `ElementStep` of a list or of an array that is a block | **the block**, not the object with the list in it | that of the first element, plus the index times the size |
| `ElementStep` of a slice | the object of the slice | that of the slice, plus the index times the size |
| `EntryStep` | the block of entries | that of the entry, plus the distance of key or value |
| `FieldStep` of a `@reference` object | this object | that of the field |
| `PayloadStep` of a `Shared`, of a guard | the object with the count or the lock | that of the value |
| capture of a function whose captures are in an object | that object | that of the capture |
| value of an interface value that is owned | what `Face.Hold` answers ([part 4](04-functions.md), section 7): the object with the data, or for a `@reference` class the object with the slot | that of the data, or that of the slot |
| captures of a function value that is owned | the object with the captures; null without captures | that of the captures |
| `TargetStep` of a stored loan | its object | its distance |
| `TargetStep` of a loan that is a reference | not known. Section 3 excludes it. | |
| module constant | a cell or a block that the initializer of the assembly makes | |
| `ref` or `Span` from a library | not known | |
| input that is lent by a caller in C# ([part 6](06-libraries.md), section 11) | not known | |

- **A loan that has to be stored and whose object is not known is refused** with `CIL_LIMIT`, at the place where it is made, and the place where it is stored is named. Nothing is copied to make it fit.
- **A part of a slice** is computed with numbers: the same object, `offset + start * size`, `end - start`. No reference is made for it. So an empty part, also behind the last element, is right and is never read (K4).
- The distance of the first element of a block, and of a field in a cell, is the difference of two references into the same object. It is constant for a type.
- The index of an element is computed once and before the address. It is not computed again when the loan is used.
- A `SharedStep` whose field has different offsets chooses the distance by the arm, once, when the loan is made.

Tried natively and with the JIT, with collections and with a second thread that collects (K1 to K3).

## 3. Which form a loan gets

Four questions, in this order. Each one uses only answers of the ones before.

**1. Which fixed arrays are blocks?** This follows from the types alone ([part 2](02-values.md), section 5). Each loan counts with its stored size, whatever form it gets later, so the answers below cannot change it.

**2. Which loans need an address?** A loan needs one if

- it is `mut`, or a slice, or a loan of an interface value or of a function, or an input of a function for callers in C#, or its type is larger than 16 bytes, has an `Atomic` in place, or is a value of a library whose size is not known;
- or somebody compares or keeps the place and not the value (`compared` of `LoanFlow`);
- **or a loan that is made from it needs one**, and the step between the two does not go into another object.

The last point goes backwards over the whole program, along the edges of `LoanFlow`: through results, loans of loans, captures, interface members and function types, to the slot at the origin. All bodies that one call can reach have one answer, because the caller cannot know which one it is.

    function firstTwo(a: int32[3]): borrow<Slice<int32>, a> { return a.slice(0, 2); }

`a` has 12 bytes and would be passed as a value. But the slice needs an address, so `a` needs one, and the caller passes a reference. As a value, the slice would refer to a copy that is gone when the function returns (K5). A slice of a list is different: `a: int32[]` can still be passed as its block and its count, because the slice refers to the block and not to them.

**3. Which loans can be a value?** A loan for reading that needs no address by question 2. Such a type has at most 16 bytes, so the value is never larger than the stored form, and the sizes of question 1 hold. Example: `() => pixel.red` with a small `Pixel` stores the bits.

**4. Which of the others are stored?** All marks start as "no" and are only ever set. The rules are repeated until nothing changes. No rule asks for a missing mark, so the result does not depend on the order.

| | If | then |
| --- | --- | --- |
| R1 | a value of type `T`, or the bits of a loan that is a value, is in an object or is the element of a slice. The places are listed below. | `T` is stored |
| R2 | `T` is stored | every type with a loan directly in it (field, arm, `T \| null`, element of an array in place) is stored, and every loan in it that cannot be a value has the stored form |
| R3 | a loan has the stored form | the loans that it is made from have it too, unless the step between them goes into another object. Backwards as in question 2. |
| R4 | such a loan is made from a slot | the slot gets a cell. A slot that begins again in each round of a loop gets a new cell in each round. |
| R5 | the captures of an arrow cannot be in the frame ([part 4](04-functions.md), section 6), or the slot of the function value has a cell | its captures are in an object |

**The places of R1:**

- an element of a list, a value in a map, an element of an array that is a block;
- the content of a cell, a capture in an object, the value of an interface value that is owned;
- a field of a `@reference` object, the content of a `Shared` or a `Mutex`;
- a slot that is saved in the object of a task or a sequence, and the result of a task or an item of a sequence that is an object;
- an element of an array in place, if a slice of such elements exists: .NET allows no `ref struct` as the type argument of `Span`.

The third and the fourth line are only for loans that depend on nothing, which are those of constants of modules ([part 6 of the specification](https://github.com/tsoniclang/tsonic/blob/main/spec/current/lld/06-closures.md)). The language refuses all others there:

    const LIMITS: int32[3] = [1, 2, 3];
    new Shared<View>(new View(LIMITS));      // `View` is stored, and `LIMITS` stands in a cell

- A type that is not stored and has a loan that is a reference is a `ref struct`. A stored type is an ordinary value type. A type **around** a stored type is not stored for that reason: a `ref struct` can contain ordinary values.
- A type has one form in the whole program. If one list of `View` exists, `View` has stored loans everywhere.
- The generic types of the runtime and of .NET (`List`, `Map`, `Nullable`, `Shared`, `Mutex`, `Span`) get only stored or loan-free types, because R1 has reached them. So the rule of .NET that a `ref struct` cannot be a type argument is never in the way.

**Example.** `View` has a slice, 24 bytes in stored form. `View[2][100]`, two rows of 100, is 4,800 bytes and larger than the limit. By question 1, `View[100]` is 2,400 bytes and stays in place, and the outer array is a block. By R1 `View[100]` is stored, by R2 `View` and its slice. By R3 and R4, the list or the slot that the slice comes from gives its object.

C# puts every variable that a lambda uses into an object. We do this only by R4 and R5 (F10).

**Functions for callers in C#.** Their lent inputs are references, and the object behind them is not known. A function that would have to store one of them is refused with `CIL_LIMIT` at the place where the loan is stored:

    export function keep(a: Slice<int32>): int32 { const l: View[] = [new View(a)]; … }

**External functions.** A `mut` input is a managed reference to the place of the caller, and the function sees and changes this place. A lent input is a reference or a value as the link says ([part 6](06-libraries.md), section 5). A lent result is a reference or a span, never a value: the origin in the text of the description says to which input it belongs. If such a result would have to be stored, it is refused, because its object is not known.

## 4. Loans that can be missing

`borrow<V | null>` as the result of a function, a local or an input is a loan with an answer whether something is there. Its form follows from the form of the loan of `V`:

| Loan of `V` | Loan of `V \| null` |
| --- | --- |
| reference `V&` | the reference, null if nothing is there. .NET allows a null reference as long as nobody reads through it. |
| value | the value `V \| null` in the form of [part 2](02-values.md), section 4 |
| stored | the stored form, with a null object if nothing is there; for an interface value and a function the code is null |
| slice | the span and a boolean, because an empty slice exists |
| interface value, function | the same words. Nothing is there if the `Face` or the `Code` is null. |
| union | the number 0 if nothing is there |

- **`Find` with `misses`** gives such a loan for `m.get(key)`: one search, then the reference into the entry or null. The core writes it as `Find`, a test and one of two loans; the test and the choice cost one comparison of the entry number.
- A test for `null` compares the reference with null (`ldc.i4.0`, `conv.u`, `ceq`). After it the same reference is the loan of `V`.
- **A loan for reading of a place with `T | null` inside** has this form too: the reference to the value inside if the place has one, else null. So `f(x: A): borrow<A | null, x> { return x; }` gives the reference to `x`, and `Widen` does nothing. A place with `Shape | null` is tested first, and then `Face.Lend` gives the address.
- **`mut<T | null>`** is another thing: a reference to the place, and through it the place can become empty or full.
- A loan for change that can be missing does not exist in the language.

## 5. Checks of loans

.NET checks nothing about ownership. The JIT and the native compiler accept every use of a managed reference that has the right type, and the collector keeps the object alive in which it points. So nothing is checked for them again, and no rule of C# (`scoped`, ref safety) has to be satisfied, because no C# is written.

What the output has to fulfil for .NET:

- a managed reference is only in a slot, an input, a result or a `ref struct`, never in an object. Section 3 gives this.
- a reference never points behind the frame that has the place. The compiler has proved it for loans. For the address of a result ([part 4](04-functions.md), section 5) and for a temporary the backend itself is responsible.
- `ILVerify` is expected to refuse four things that this design uses: addresses of elements without a check, stored loans, shared bytes, and references to a value whose class a second word says (functions, interface values, lent unions). It runs for the programs that have none of these.

What the native compiler sees:

- A reference to a local keeps this local in memory. A `Borrow` that no operation takes only names a place. It stands for the place itself, with an index that was computed before. This changes the address only, and neither the order of evaluation nor a check.
- **Two loans of one call are separate.** The compiler has proved it, also for what they refer to, so one input can be written before another one is read.
- `Pin` and `Unpin` write nothing. `Copy.view` and `Write.view` are for the checker.

## 6. Moves, stores and exchange

- **A `Move`** copies the bits. The old place is not cleared, because no release refers to it any more. **Exception:** a slot in an object that lives on, for example in a cell or in the object of a task, is set to zero if it has references. Otherwise the collector would keep the memory.
- Two places never overlap in a copy, because the compiler has proved it.
- **A `Write`** computes the new value and the steps of the place once, in the order of the program, releases the old value by the list `previous` of the operation, and stores the new one.
- **If a release in this list can fail**, the new value is stored all the same, and then the error goes on:

      .try { … release the old value … leave next } finally { … store the new value … endfinally }
      next:

  A release never waits (CLOSE01), so the region is not left in between. The store stands once and runs on both ways. Its value is already computed, so it cannot fail. The flag of the place is set there too. The region around counts the state after this store and not the one before (K6). The region is written only if `Program` says that a release here can fail and the closed type has something to do. It costs about 0.5 ns (E13).
- **`builtReplaceValue`** reads the whole place, writes the new value and gives the old one. Its loan needs no address of its own: the operation works on the place. Nothing is released.
- **`builtExchange`** is in [part 2](02-values.md), section 5. Both elements stay owned by the same array, so nothing is released and no flag changes.
- **`Unpack` and `UnpackList`** move the parts into their slots ([part 4](04-functions.md), section 10). The old value is empty afterwards as after a `Move`.

## 7. Releases

A release of type `T` is a call of its release function, `drop(ref T)`. It exists only for types with a row in `cleanup` that does something: a hook, an owner that is counted, a task, a sequence, a function or an interface value with such a part.

**The function** calls the hook, then the parts in the order of the row. The arm of a union is found by its number. The elements of an array, a list or a block are released from the last one to the first one, in one loop. A record releases its fields as a class does, in the order of its row.

**The plan.** `emit/release` reads the lists of `Facts`, a `ReleaseListId | null`. Null is the empty list. A row is a step and the rest.

| In the plan | Output |
| --- | --- |
| `Release` with `always` | the call, if `Releasing` says that the type has something to do |
| `Release` with `ByFlag(flag)` | a test of the flag around the call |
| `plain` | nothing |
| `Either(flag, first, second)` | a branch on the flag; each side writes its list to the end; then the rest. `Either(f, [B, A], [A, B])` before C gives B A C or A B C. |
| `ScopeExit` for `(scope, edge)` | the list at this way out of this scope. One edge can leave several scopes, from the inner one to the outer one, each with its own list, also if it is empty. A finalizer between two of them runs between their lists. |

**Flags.** `emit/flags` gives each `Flag` a boolean local. It gets its start value at each entry of its scope, also in each round of a loop. The changes of an edge are made on this edge only, after the operation. Where `unless` names another flag, its value from before the operation counts, so all of them are read before the first is written. The release of an exit that depends on a flag clears it, also if the release then fails.

**Normal ways out.** The releases of the list are written there. If a list has more than three steps and several ways out use it, they jump to one copy of it. Lists with the same end share their rows, so one chain of labels serves all lists of a scope: each way out enters the chain at its place, and a number says where control goes on at the end.

**Failures.** A `fault` region runs when an error passes, and never otherwise.

    .try {
        … operations that can fail …
        leave next
    } fault {
        … the releases …
        endfault
    }
    next: … the same releases on the normal way …

- A scope gets one region. It reaches from the first operation that can fail with something to release to the last one. Operations with no failing edge need no region.
- If the lists of the operations differ, a local number says how far the scope has come. It is the answer `Numbers` of `Program`, and `Regions` gives the operations of the region. `emit/cases` writes the number where the list changes, before each operation that can fail with another list, also in a handler and in a finalizer. In the region, a `switch` enters the chain of labels. `Exits` gives the exits of each operation, and nothing searches the table again.
- A region costs nothing measurable, and a function with one can still be inlined (E5 to E7). A function with a `catch` cannot (E8). C# has no `fault`; the equivalent there is `using` or `finally`.
- The stack is empty at the beginning of a region and at a wait. `emit/frame` stores open values into locals before a region starts.
- A normal way out leaves the region before its releases run, so an error of a release is not caught by the region of the same scope.

## 8. Releases that fail

The closing of a task or a sequence can end with an error. Then the rest of the list has to run, and the new error replaces the old one.

- The rest of the list is in one more region around this release. In .NET an error in a `fault` or `finally` region replaces the one that is on its way, which is the rule of the language: the last error wins. If the body fails with E and two releases then fail with A and B, both releases have run and the program sees B.
- The `released` edge says what the scopes around see: at the end of a scope the scope is gone; at a `Leave` all scopes that it leaves are gone; at a `Write` the new value is stored; at an operation such as `clear` it is complete.
- **A result that nobody gets.** A return has stored its result, and then a release on the way out fails. The caller gets the error, so the result is released where the error stops, by the exit for the edge `(return, released)`. This list stands in a `catch` around the cleanup of the return. It has the filter of [part 4](04-functions.md), section 11, so the error is a `Fault` with its text from the throw. It releases and throws this `Fault`. If the error stops at a handler of the body, the `catch` is inside of the region of this handler, before the handler begins. It is never written into the handler itself, because that also gets other errors. If the release of the result fails too, its error goes on.
- A result at an address of the caller is released in the same way through this address, and the caller does not look at the place after a failure.
- `fault` regions cannot hold this list, because the exits of the other errors of the scope are different.

## 9. Deep structures

A chain of any length can be released: the release of a type that can contain itself uses no native stack that grows with the depth ([part 0](https://github.com/tsoniclang/tsonic/blob/main/spec/current/lld/00-core-and-program.md#5-releases) of the specification). `Releasing.group` gives the types whose release can reach themselves, through lists, blocks, `Shared`, function values and interface values. All others are nested only as deep as their types, and their releases are calls. C# has no such rule: a `Dispose` that calls `Dispose` ends the program for a chain of 1,000,000 nodes (E11).

There is one loop for each group, with a list of pending work in the runtime (`Pending`):

- An entry is an object with elements and how many are left, or a part that still has to be released. The first 8 entries are in the frame, further ones in a block that grows.
- **The order is that of the calls** (K7): the hook of a value, then its parts, each one completely before the next. An error is kept by a `catch` with the filter of [part 4](04-functions.md), section 11, the rest goes on, a later error takes its place, and the last one is thrown at the end. Each entry is taken from the list before its release runs, so nothing is released twice.
- A chain keeps one entry. A tree with work after each child keeps one for each level.
- Closing a task or a sequence is a call and belongs to no group ([part 5](05-tasks-and-threads.md), section 6). A copy of such types uses a loop too.
- It is up to 1.6 times slower than calls (E9 to E12).

Recursion that the program has written, also in a hook, is not changed. A type without a hook, a count or a task in it has no release here, because the collector frees its memory.

## 10. What the platform releases by itself

The collector frees the memory of every object, block and text, also in a cycle. So a release that only gives storage back (`plain`) writes nothing, and most types have no release function: numbers, texts, lists and maps of them, classes and records without a hook, functions without an owner in their captures.

The collector decides nothing that a program can see. No finalizer of .NET is used, in the output and in the runtime. A handle of a library is not released: whoever has to close it calls `Dispose` or puts it into a class with `@finish`.

## 11. Tests

The groups are in [part 8](08-tests.md). For this part:

- `programs/loans`: for each step in section 2 the object and the distance. Empty slices at the start and behind the end, both halves of a split. The rules R1 to R5 with nested arrays, unions, `T | null`, interface members and recursion, in two orders of the program. A small array whose slice leaves the function. A loan from a map that is there and one that is missing.
- `programs/loans` with a collection at every allocation (`DOTNET_GCStress=1`, works with the released runtime and the JIT), and natively while a second thread collects all the time.
- `programs/releases`: for each kind of way out the order of all releases, compared with the interpreter of the compiler. An error followed by two releases that fail, in one function, through 50 calls and while a task closes. A conditional move in alternate rounds of a loop. A replacement whose release fails, followed by a second one. Both orders of acquisition with a shared end. A result that nobody gets, with and without a handler, also in a finalizer.
- `programs/releases`: a chain of 1,000,000 nodes, a tree and a deep tree with work after each child, with the order and the errors of nested calls.
- `programs/loans`: slices and `split` of an array in place whose elements have a loan; a loan of a constant in a `Shared`, a `Mutex`, a `@reference` object, a task and across an `await` and a `yield`; `borrow<A | B>` from an `A`, from a union and from a wider one, with a comparison of identity against the original. The same with arms that are an interface or a function, from a lent and from an owned value; each row of the table for `Widen`, with and without a value.
- `programs/loans`: an owned interface value of a class and of a `@reference` class, lent into an element of a list. A slice as `Indexed<T>`: as a result, as an arm of a union, and in an element of a list, also from a part of a list that a function has made. Arrows that a loop puts into a list and that are called after it, each with its own captures.
- `libraries`: a C# function with a `ref` input changes the variable of the program, and one that returns a `ref` or a `Span` gives the place itself.
- `cases`: the shared cases with a recorded order of releases.
