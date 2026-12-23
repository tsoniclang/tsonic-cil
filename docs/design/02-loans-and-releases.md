# 2. Loans and releases

[Index](README.md) · [Values](01-values.md) · [Functions](03-functions.md)

The compiler has proved all loans and has written down every release. This part says how both look. Nothing is proved again.

## 1. Files

| File | Owns | Excludes |
| --- | --- | --- |
| layout/demand *(not written yet)* | which loans must be an address, and which must be stored | the flow of loans, which is an answer of `Program` (part 0 of the compiler, section 7) |
| layout/stored *(not written yet)* | which types are stored, which slots need a cell, which captures an object | why a loan needs an address |
| layout/lent *(not written yet)* | the form of each loan, from the two files before | |
| layout/release *(not written yet)* | which types have something to do at their release, and which of them contain themselves | the order |
| emit/place | a place as a value, as a reference, or as an object with a distance | |
| emit/transfer | `Move`, `Copy`, `Borrow`, `Write` | |
| emit/cases, emit/flags *(not written yet)* | the different lists in a protected region, conditional owners | what one release does |
| emit/release | one release as instructions, lists of releases, the release function of a type | when a list applies |

## 2. The forms of a loan

A loan is a place and sometimes one thing more: a slice has a length, a loan of an interface value or a function has the object with the code ([part 3](03-functions.md)). There is one rule for all of them:

| Form | .NET | When |
| --- | --- | --- |
| **reference** | `T&`; `Span<T>`; a reference and the code | the usual one. It can be only on the stack. |
| **stored** | the containing object, the distance of the place from its beginning, and the length or the code | the loan is, or can become, part of an object on the heap |
| **value** | the bits of `T` | nobody after it needs an address, section 4 |

    struct Stored<T>      { object owner; nint offset; }
    struct StoredSlice<T> { object owner; nint offset; int length; }
    struct StoredCode     { object owner; nint offset; Code code; }

- A managed reference can be only on the stack. That is why the second form exists. `Memory<T>` of .NET is the same for arrays only.
- **From stored to reference:** one addition, at each use. The reference is not kept. A store through it has the write barrier of .NET as every store through a reference.
- **From reference to stored: impossible**, because .NET does not say in which object a reference points. So a loan that will be stored must have this form from its origin on. Section 4 finds these loans before any form is chosen.
- `mut<T>` is never a value. For a `@reference` class it is a reference to the slot, because the borrower can replace the whole object. `mut<Slice<T>>` is the slice itself, because no other slice can be put in its place.

| | |
| --- | ---: |
| open a stored slice of 8 elements and add them | 3.05 ns |
| the same with `Memory<int>` | 3.92 ns |
| the same with `Span<int>` | 2.61 ns |

## 3. The containing object

`emit/place` follows a place step by step and always knows the object and the distance. The object is that of the storage in which the place really is, never that of a handle or of a copy on the stack.

| Step | Object | Distance |
| --- | --- | --- |
| slot with a cell | the cell | that of its field |
| slot without a cell | none. A stored loan cannot begin here. | |
| field, arm of a union, value of `T \| null`, element of an array in place | the same | plus the distance inside |
| element of a list or of an array that is a block | **the block**, not the object with the list in it | that of the first element, plus the index times the size |
| element of a slice | the object of the slice | that of the slice, plus the index times the size |
| key or value of an entry of a map | the block of entries | that of the entry, plus the distance inside |
| field of a `@reference` object | this object | that of the field |
| value of a `Shared`, of a guard | the object with the count or the lock | that of the value |
| capture of a function whose captures are in an object | that object | that of the capture |
| referent of a stored loan | its object | its distance |
| referent of a loan that is a reference | not known. Section 4 excludes it. | |
| module constant | a cell or a block that `Start` makes. Constant numbers in the data of the assembly are in no object, so a constant that is lent in this form is made as a block. | |
| `ref` or `Span` from a library | not known | |
| any other place for which `emit/place` finds no object | not known | |

- **A loan that has to be stored and whose object is not known is refused** (CIL06), with the place where it is made and the one where it is stored. Nothing is copied to make it fit.
- **A part of a slice** is computed with numbers: the same object, `offset + start * size`, `end - start`. No reference is made for it. So an empty part, also behind the last element, is right and is never read. `split` gives two of these.
- The distance of the first element of a block, and of a field in a cell, is the difference of two references into the same object. It is constant for a type.
- The index of an element is computed once and before the address. It is not computed again when the loan is used.
- **Bounds.** The index was checked by a `Bound` of the compiler. A test build of the runtime also checks that offset and length are inside of the object.

This was tried natively and with the JIT: 1,000 loans each into the third step of a list, a cell, a `@reference` object and an entry of a map, with an array in place at the end, stored in a list and in an arm of a union, while the collector moved the objects 20 times. The same with empty parts and with the two halves of a split.

## 4. Which form a loan gets

Four questions, in this order. Each one uses only answers of the ones before.

**1. Which fixed arrays are blocks?** This follows from the types alone ([part 1](01-values.md), section 3). For this question, each loan counts with its stored size, whatever form it gets later. So the answers below cannot change it.

**2. Which loans need an address?** A loan needs one if

- it is `mut`, or a slice, or a loan of an interface value or of a function, or its type is larger than 16 bytes, has an `Atomic` in place, or is a value of a library whose layout is not known;
- or somebody compares or keeps the place and not the value, so that the original address counts;
- **or a loan that is made from it needs one**, and the step between the two does not go into another object.

The second point goes backwards over the whole program: through results, loans of loans, captures, interface members and function types, to the slot at the origin. All members that one call can reach have one answer, because the caller cannot know which one it is.

    function firstTwo(a: int32[3]): borrow<Slice<int32>, a> { return a.slice(0, 2); }

`a` has 12 bytes and would be passed as a value. But the slice needs an address, so `a` needs one, and the caller passes a reference. As a value, the slice would refer to a copy that is gone when the function returns. This was tried: the result was `2 0` in place of `1 2`.

**Until the answer of `Program` exists** (`program/loan-flow`, part 0 of the compiler, section 7), nothing here is guessed: every loan needs an address and is a reference. That is correct for each program without stored loans, and slower for small inputs. Slices 1 and 2 are built like this. Stored loans wait for the answer.

A slice of a list is different: `a: int32[]` can still be passed as its block and its count, because the slice refers to the block and not to them.

**3. Which loans can be a value?** A loan for reading that needs no address by question 2. Such a type has at most 16 bytes, so the value is never larger than the stored form, and the sizes of question 1 hold. Example: `() => pixel.red` with a small `Pixel` stores the bits. They may be copied for the time of the loan, because nobody can change the place. This is no copy in the sense of the language: the borrower releases nothing.

**4. Which of the others are stored?** All marks start as "no" and are only ever set. The rules are repeated until nothing changes. No rule asks for a missing mark, so the result does not depend on the order.

| | If | then |
| --- | --- | --- |
| R1 | a value of type `T`, or the bits of a loan that is a value, is an element of a list, a value in a map, an element of an array that is a block, the content of a cell, a capture in an object, or the value of an interface value that is owned | `T` is stored |
| R2 | `T` is stored | every type with a loan directly in it (field, arm, `T \| null`, element of an array in place) is stored, and every loan in it that cannot be a value has the stored form |
| R3 | a loan has the stored form | the loans that it is made from have it too, unless the step between them goes into another object. Backwards as in question 2. |
| R4 | such a loan is made from a slot | the slot gets a cell. A slot that begins again in each round of a loop gets a new cell in each round. |
| R5 | a function value can outlive its frame, or its slot has a cell | its captures are in an object |

- A type that is not stored and has a loan that is a reference is a `ref struct`. A stored type is an ordinary value type. A type **around** a stored type is not stored for that reason: a `ref struct` can contain ordinary values.
- A type has one form in the whole program. If one list of `View` exists, `View` has stored loans everywhere.
- `@reference` objects, `Shared`, `Mutex`, tasks and sequences never hold a loan (OWNERSHIP in the specification). They need no rule here.
- The .NET generics of the runtime (`List`, `Map`, `Nullable`, `Shared`) get only stored or loan-free types, because R1 has reached them. So the rule of .NET that a `ref struct` cannot be a type argument is never in the way.

**Nested example.** `View` has a slice, 24 bytes in stored form. `View[2][100]`, two rows of 100, is 4,800 bytes and larger than the limit. By question 1, `View[100]` is 2,400 bytes and stays in place, and the outer array is a block. By R1 `View[100]` is stored, by R2 `View` and its slice. By R3 and R4, the list or the slot that the slice comes from gives its object.

| A function that captures a loan and is returned | |
| --- | ---: |
| ours | 6.8 ns, 32 bytes |
| C#, with a lambda | 12.0 ns, 72 bytes |

C# puts every variable that a lambda uses into an object. We do this only by R4 and R5.

## 5. Moves and stores

- A `Move` copies the bits. The old place is not cleared, because no release refers to it any more. **Exception:** a slot in an object that lives on, for example in a cell or the state of a task, is set to zero if it has references. Otherwise the collector would keep the memory.
- Two places never overlap in a copy, because the compiler has proved it.
- **A `Write`** computes the new value, releases the old one by the list of `replaced(write)`, and stores the new one.
- **If a release in this list can fail**, the new value is stored all the same, and then the error goes on. The `released` edge of the compiler says this: "the new value is stored", and the scopes around have their lists for this edge, with the new value among the owners.

      .try { … release the old value … leave next } finally { … store the new value … endfinally }
      next:

  The store stands once and runs on both ways. Its value is already computed, so it cannot fail. The flag of the place is set there too. The region around counts the state after this store and not the one before. Tried: after a failing release the place has the new value, and the next replacement releases exactly this one.
- The region is only written if `fails(operation)` says that a release here can fail and the closed type has something to close. It costs nothing measurable (3.3 ns with it, 3.7 ns without).

## 6. Releases

A release of type `T` is a call of its release function, `drop(ref T)`. It exists only for types with a row in `Cleanup` that does something: a hook, an owner that is counted and matters, a task, a sequence, a function or an interface value with such a part. Everything else is plain and is skipped, because the collector frees the memory.

**The function** calls the hook, then the parts in the order of the row. The arm of a union is found by its number. The elements of an array, a list or a block are released from the last one to the first one, in one loop.

**Normal ways out.** The releases of the list are written there. If a list has more than three steps and several ways out use it, they jump to one copy of it. The lists of the compiler share their ends (`ReleaseList.rest`), so one chain of labels serves all lists of a scope: each way out enters the chain at its place. A number says where control goes on at the end of the chain.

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
- If the lists of the operations differ, a local number says how far the scope has come. It is written where the list changes. In the region, a `switch` enters the chain of labels.
- An owner that is there only on some paths has a boolean local, which `emit/flags` sets and clears on the edges of the compiler.

| 100,000,000 calls with one release | Called | Inlined |
| --- | ---: | ---: |
| no region, wrong after a failure | 2.3 ns | 0.39 ns |
| `finally` | 2.6 ns | 0.40 ns |
| `fault`, and the release on the normal way | 2.5 ns | 0.39 ns |
| `catch` that throws again | 2.4 ns | 2.4 ns |

So a region costs nothing measurable, and a function with one can still be inlined. A function with a `catch` cannot. C# has no `fault`. The equivalent there is `using` or `finally`.

**A release that fails.** The closing of a task or a sequence can end with an error. Then the rest of the list has to run, and the new error replaces the old one. The rest of the list is in one more region around this release. In .NET an error in a `fault` region replaces the one that is on its way, which is the rule of the language: the last error wins. If the body fails with E and two releases then fail with A and B, both releases have run and the program sees B. This holds in the same way for a release from inside many calls, for the loop below, and for the closing of a task or a sequence.

**Long chains.** Whether the language promises that such a release needs a bounded stack is open ([part 8](08-shared-compiler.md), A13). This is the form if it does. If it does not, `emit/release` writes calls for these types too, and nothing else changes. A chain of 1,000,000 nodes with a release function that calls itself ends the program (tried: the stack is full).

- `layout/release` finds the types whose release can reach themselves: groups in the table of `Cleanup`, through lists, blocks, `Shared`, function values and interface values. All others are nested only as deep as their types, and stay calls.
- For such a group there is one loop with a list of pending work. An entry is an object with elements and how many are left, or a part that still has to be released. The first 8 entries are in the frame, further ones in a block that grows.
- **The order is that of the calls:** the hook of a value, then its parts, each one completely before the next. An error is kept, the rest goes on, a later error takes its place, and the last one is thrown at the end. Each entry is taken from the list before its release runs, so nothing is released twice.
- A tail is no special case. A chain keeps one entry. A tree with work after each child keeps one for each level.
- The same loop closes tasks that wait for each other ([part 4](04-tasks-and-threads.md), section 3). `Copy` of such types uses a loop too.
- Recursion that the program has written, also in a hook, is not changed.
- A value without a hook, a count or a task needs none of this. The collector frees it.

| Release of nodes with a hook, for each node | Calls | Loop |
| --- | ---: | ---: |
| 3 nodes | 2.5 ns | 3.2 ns |
| tree of 1,048,575 | 3.6 ns | 5.6 ns |
| chain of 1,000,000 | the program ends | 3.7 ns |
| 1,000,000 levels, each with one more child after it | the program ends | 5.8 ns, 17 bytes |

The loop is up to 1.6 times slower than calls. C# has the same choice: `Dispose` that calls `Dispose` fails for such a chain.

## 7. What the native compiler sees

- A reference to a local keeps this local in memory. A loan for change that no operation takes only names a place. It stands for the place itself, with an index that was computed before. This changes the address only, and neither the order of evaluation nor a check.
- Locals are declared without the instruction to set them to zero. .NET still sets references to zero.
- A temporary that is used once, right after it was made, stays on the stack of IL and gets no local. `nesting` of the compiler says which ones. **Reason:** the native compiler optimizes at most 1,024 locals of one method.
- The stack is empty at the beginning of a region and at a wait. `nesting` guarantees the second. For the first, `emit/frame` stores open values into locals before a region starts.

## 8. Reading the plan in slice 2

`emit/cases.ts` indexes the exits of one `Facts` by scope and edge once.
Use `facts.scopes.at(scope)` and its run in `facts.pool` to read
`facts.exits`. The operation id and edge way together identify the edge.
The same edge can leave several scopes. Retain scope identity. A present
exit with an empty release list still leaves the scope.

`emit/flags.ts` assigns a local to each needed flag. On each entry to
`Scope.mark`, including each loop iteration and the root on entry, load
that scope's `Flag.start` values. Index `set` and `clear` by edge. Preserve
the pre-operation value of every flag named in `FlagChange.unless` until
the changes have been applied. For example, if A was set and the same
edge clears A and sets B unless A, B stays as it was. Running the clear
first and reading the new A would set B incorrectly. Apply each change
only on its own edge, including the chosen yes or no edge. Do not move
a change for a successful call ahead of the call.

`emit/release.ts` consumes `ReleaseListId | null`. A null id ends the
current list. Follow the chosen branch of `Either` to its end, then the
original row's `rest`. With `Either(flag, [B, A], [A, B])` followed by C,
the two traces must be BAC and ABC. Emit common tails once per cleanup
context. For `Release`, observe `when` and use the supplied place and
closed type. A taken conditional exit release consumes its ownership
flag even when the hook fails. Only a proven plain storage release may
lose its call under the GC. Preserve the control effects of that step.
Use the program's cleanup rows to order the hook and its parts.

`emit/body.ts` and `emit/transfer.ts` pass the exact edge to these
owners. Distinguish ordinary completion, failure of an operation, an
explicit exit, and failure during release. Keep separate points for
`closed` and `ended` when sequence support arrives. Process exits inside
out, crossing each intervening finalizer in place. Never run a list
again while propagating its own failure.

| Point where cleanup fails | State seen by the next enclosing cleanup |
| --- | --- |
| End of a scope | That scope has already gone |
| Explicit exit | All scopes left by that exit have gone. The root can still release an abandoned return value |
| Replacement write | The new value has been installed, including its flag |

The source of the replacement list is `facts.operations.at(id).previous`.
Compute the replacement and the destination's projections once, in program
order. Do the old cleanup, then install the new value even on failure as in
§5. Continue through the remaining list on every failure. Propagate the
last failure. Test an initial error followed by two failing releases, a
conditional move on alternate loop iterations, a failed replacement
followed by a second write, both orders of acquisition and the shared
tail. The tests must compare the complete trace including the result and
the owner released at the outer edge.
