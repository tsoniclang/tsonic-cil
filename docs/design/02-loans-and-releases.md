# 2. Loans and releases

[Index](README.md) · [Values](01-values.md) · [Functions](03-functions.md)

The compiler has proved all loans and has written down every release. This part says how both look. Nothing is proved again.

## 1. Files

| File | Owns | Excludes |
| --- | --- | --- |
| layout/lent *(not written yet)* | whether a loan is a value, a reference or a pair | which loans exist |
| layout/stored *(not written yet)* | which types and loans are stored in objects, and which slots need a cell for it | the flow of loans, which is asked of the compiler ([part 8](08-shared-compiler.md), B1) |
| layout/release *(not written yet)* | which types have something to do at their release | the order |
| emit/place *(not written yet)* | a place as a value or an address | |
| emit/transfer *(not written yet)* | `Move`, `Copy`, `Borrow`, `Write` | |
| emit/regions, emit/cases, emit/flags *(not written yet)* | protected regions, the different lists in them, conditional owners | what one release does |
| emit/release *(not written yet)* | one release as instructions, lists of releases, the release function of a type | when a list applies |

## 2. The three forms of a loan

| Form | .NET | When |
| --- | --- | --- |
| as a value | `T` | a loan for reading of a type up to 16 bytes, if the type has nothing in it that can change while it is lent |
| as a reference | `T&` | every loan for change, and larger loans for reading |
| as a stored pair | `Stored<T>`: an object and a distance in bytes | a loan that is part of an object on the heap, section 3 |

- **As a value.** Nobody can change the place while it is lent for reading. So the bits can be passed, also for a type that owns something: a list is passed as its block and its count, in two registers. The borrower releases nothing. The exception is a type with an `Atomic` in place, which is lent as a reference.
- `mut<T>` is always `T&`, also for a `@reference` class, because the borrower can replace the whole object.
- **`borrow<T>` as a result** has the same form as the input. A class of 8 bytes that is lent from a list comes back as a value.
- C# has the same three forms: a parameter, `ref` and `in`, and an object that contains the variable. C# makes the last one for every variable that a lambda uses.

## 3. Loans that are stored in objects

A managed reference can only be on the stack. The language allows a loan in more places:

    function reader(pixel: Big): () => int32 {
        return () => pixel.red;            // the function leaves this frame and has a loan of `pixel`
    }
    const views: View[] = [];              // a list of objects with a loan

In both cases .NET needs the loan in an object. Such a loan is a pair: the object that contains the place, and the distance from its beginning. `Memory<T>` of .NET works in the same way. From a pair a reference can always be made, with one addition. The other direction is not possible.

    struct Stored<T> { object owner; nint distance; }

**When a loan has this form.** `layout/stored` answers it once for the program:

1. A closed type with a loan is **stored** if a value of it is an element of a list, of a map or of a block, is captured by a function whose environment is an object, is the value of an interface value that is owned, or is in a field of a `@reference` class. A type that contains a stored type is stored, and so is a type with a loan inside a stored one.
2. A stored type is an ordinary value type, and its loans are pairs. A type that is not stored is a `ref struct`, and its loans are references.
3. A slot, an input or a result that passes its loan on to a pair is a pair itself.
4. A slot whose place is lent as a pair lives in a cell: an object with this one field. A place in a list, a map, a block or a `@reference` object is in an object already and needs none.
5. A loan for reading that goes into a stored type is a value if the type has up to 64 bytes and no `Atomic` in place. So `() => pixel.red` with a small `Pixel` stores the bits and needs neither a pair nor a cell.

| A function that captures a loan and is returned | |
| --- | ---: |
| ours | 6.8 ns, 32 bytes |
| C#, with a lambda | 12.0 ns, 72 bytes |

The pairs were tested with 1,000 objects that the collector moved 20 times.

**Never needed for a task or a sequence**, because no loan lives across a wait, with one exception in [part 4](04-tasks-and-threads.md), section 3.

## 4. Places

| End of the place | Address | Value |
| --- | --- | --- |
| slot | address of the local | the local |
| field | address of the field | |
| element of a fixed array in place | address of the first element, and the index times the size | the field for a constant index in the small form |
| element of a block, a list or a slice | address of the first element of the block, and the index times the size | |
| entry of a map | the reference that the search gave | |
| arm of a union | address of the bytes of the arm | |
| referent of a loan | the reference, or the pair as a reference | the value itself in the first form of a loan |
| value of a `Shared` or a guard | address of the field in the object | |

The index is already checked by a `Bound` of the compiler. No address is computed before this check. An address is computed at the use and not kept, except for a loan with a slot.

## 5. Moves and stores

- A `Move` copies the bits. The old place is not cleared, because no release refers to it any more. **Exception:** a slot in an object that lives on, for example in a cell or the state of a task, is set to zero if it has references. Otherwise the collector would keep the memory.
- A `Write` first computes the new value, then runs the releases of `replaced(write)`, then stores.
- Two places never overlap in a copy, because the compiler has proved it.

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

**A release that fails.** The closing of a task or a sequence can end with an error. Then the rest of the list has to run and the new error replaces the old one. The rest of the list is in one more region around this release. In .NET an error in a `fault` region replaces the one that is on its way, which is the rule of the language.

## 7. What the native compiler sees

- A reference to a local keeps this local in memory. `emit/transfer` makes no reference for a loan that only names a place: a loan for change that no operation takes stands for the place itself. The design for JavaScript has the same rule (`layout/loan-place`).
- Locals are declared without the instruction to set them to zero. .NET still sets references to zero.
- A temporary that is used once, right after it was made, stays on the stack of IL and gets no local. `nesting` of the compiler says which ones. **Reason:** the native compiler optimizes at most 1,024 locals of one method.
- The stack is empty at the beginning of a region and at a wait. `nesting` guarantees the second. For the first, `emit/frame` stores open values into locals before a region starts.
