# 1. Values

[Index](README.md) · [Loans and releases](02-loans-and-releases.md) · [Measurements](measurements.md)

`layout` answers for each closed type which .NET type it is, how large it is and where it has references. The answer is the same everywhere in the program.

## 1. Files

| File in `src/layout` | Owns | Excludes |
| --- | --- | --- |
| size | bytes and alignment of a type, and at which offsets it has references | the choice of a form |
| shape | the .NET type of every closed type. The only file that maps a type. | how it is lent |
| array *(not written yet)* | whether a fixed array stands in place | |
| absence *(not written yet)* | the form of `T \| null` | unions with more arms |
| union *(not written yet)* | the number of each arm, and which arms share bytes | tests as code |
| shared *(not written yet)* | whether owners of a type are counted, and how | |

## 2. The form of each type

| Tsonic | .NET | What a C# programmer writes | Cost of ours against it |
| --- | --- | --- | --- |
| `int8` … `uint64`, `float32`, `float64`, `boolean` | the same type | the same | the same |
| `Index<N>` | `uint` | `int` | the same |
| `string` | `string` | the same | the same |
| `Position` | value with a `string` and an `int` | an `int` beside the text | the same for a walk through a text |
| class | a value type with the fields in their order | `struct`, or a `class` | a returned value of 24 bytes takes 1.1 ns, an object 4.2 ns and 40 bytes |
| class with a loan | a `ref struct`, or an ordinary value type if it is stored in an object ([part 2](02-loans-and-releases.md), section 4) | the same, where C# allows it | the same |
| `@reference` class | a sealed class | the same | the same |
| `T[N]` | in place, or a block, section 3 | `new T[N]` | less, section 3 |
| `T[]` | a value with a `T[]` and a count, section 4 | `List<T>` | one object less |
| `Slice<T>` | `ReadOnlySpan<T>`, or `Span<T>` for changing. Stored in an object: owner, offset and length. | the same, and `Memory<T>` | the same |
| `Map`, `Set` | a value with two blocks, section 5 | `Dictionary`, `HashSet` | section 5 |
| `T \| null` | section 6 | `T?` | the same |
| union | section 7 | a class for each arm, or a `struct` with a tag | no object |
| function, interface value | two words, [part 3](03-functions.md) | delegate, .NET interface | less |
| `Shared<T>`, `Weak<T>` | an object with the value, [part 4](04-tasks-and-threads.md) | a class | the same if nobody can notice the count |
| `Atomic<T>` | a value with one field, in place, changed with `Interlocked` | the same | the same |
| `Mutex<T>` | an object with a `Lock`, and the value | the same | a test for the same thread, 1.7 ns |
| `Task<T>`, `Sequence<T>`, `AsyncSequence<T>` | [part 4](04-tasks-and-threads.md) | `Task<T>`, `IEnumerable<T>` | less |
| `Error` | the exception class of the runtime | `Exception` | the same |
| `Unknown` | a value with one `object` | `object` | the same |
| any other handle of a library | the object | the same | the same |
| a handle of a library that is a `struct` ([part 6](06-libraries.md), section 4) | its .NET type, with everything that is in it | the same | the same |

**Slices.** `mut<Slice<T>>` is the `Span<T>` itself and not a reference to one, because no other slice can be put in its place. `slice(start, end)` checks once and makes a new one. `split(at)` gives two as two results of one operation. All of this holds for both forms of a slice.

**A `struct` of a library** has no visible fields in Tsonic and still has contents. `shape` takes its .NET type from the link and never from the empty list of fields. So it is not the same as a class of the program without fields, also as an element, in a union and as a type argument. Its fields are read from the assembly that the native compiler uses, and the digest of this assembly is compared again before that compiler runs ([part 5](05-output.md), section 5). A reference assembly does not list them completely. If there is only that one, the layout is **unknown**, and nothing is assumed about it:

- it is lent by reference and returned at an address
- a fixed array of it, or of a type that contains it, is a block
- an arm of a union that contains it shares no bytes
- a class that contains it is refused as an element of a list or a block (CIL01), because the limit of .NET for elements cannot be checked. The `struct` itself is allowed there.

**Names of fields** are the written names. A type of the program is public in its assembly, so that a debugger shows it.

**A list, a map, a text, a function and an interface value** have one form for every place: a local, a field, an element. So a value that is moved is copied bit by bit, and nothing is converted.

**An `Atomic`** changes while it is lent for reading. So a type that has one in place is always lent as a reference and never as a copy of its bits ([part 2](02-loans-and-releases.md), section 2). It can only be moved when nobody has a loan of it, and then a copy of its bits is right.

## 3. Fixed arrays

An array stands in place if it takes at most **4,096 bytes**. A larger one is a block of its own, `T[]` with one owner.

In place, the type is a value with `InlineArray`. Up to 4 elements it is a value with one field for each element if every index in the program is constant, because the native compiler then keeps the elements in registers.

| `int32`, made in one function and read in another | In place | Heap |
| --- | ---: | ---: |
| 2 elements | 2.3 ns | 5.3 ns, 32 bytes |
| 16 | 10 ns | 15 ns, 88 bytes |
| 256 | 126 ns | 191 ns, 1 KB |
| 4,096 | 1.9 µs | 2.7 µs, 16 KB |

- This holds only if a result is written directly to its destination ([part 3](03-functions.md), section 3). With the way in which .NET returns a value, the array is copied once more and is slower than the heap.
- **Why there is a limit.** A move of 4 KB takes 43 ns and one of 16 KB 190 ns. A thread of the pool has a stack of 1.5 MB. And .NET refuses a value type of 64 KB or more as an element of an array (`TypeLoadException`).
- **The size** is computed from the inner type to the outer one, and every loan counts with the largest form that it can get: 24 bytes for a slice, a function or an interface value, 16 for every other one. A loan is a value only up to 16 bytes ([part 2](02-loans-and-releases.md), section 4), so no later choice makes a type larger. So whether an array is a block follows from the types alone, before the forms of loans are chosen. An array of 300 views with one loan is 4,800 bytes and a block.
- An inner array that is a block counts as one reference in the outer one. An array type is in place or a block in the whole program.
- A class that is larger than 32 KB with this rule: its array types over 64 bytes become blocks, everywhere in the program. This is repeated until no class is larger. Marks are only added, and sizes only shrink. If a class still has 64 KB or more, the program is refused (CIL01).
- When all forms are chosen, `size` computes each closed type again and compares it with the size that was counted here and with both limits. A larger one is a defect of the backend and stops the build before anything is written.
- **Elements with a loan** can be in both forms. In place they can be a `ref struct`. In a block they are stored values ([part 2](02-loans-and-releases.md), section 4).
- `new uint8[4096]()` is set to zero once, by the instruction for the whole value or by the allocation.
- `int32[2][3]` is 6 numbers in a row. An outer array that is a block contains the inner arrays that are in place.
- A block is copied by a new block, and moved as a pointer.

**Access.** The compiler has checked the index already. The element is read through the address of the first one without a second check of .NET. Sum over a large list: 0.22 ns for each element without a check, 0.42 ns with one, 0.44 ns with `List<int>`.

## 4. Lists

    struct List<T> { T[] items; uint count; }

This is a type of the runtime, a .NET generic with small methods that are always inlined. The larger ones (growing, inserting, removing) are called.

| | Ours | `List<T>` |
| --- | ---: | ---: |
| 1,000,000 times `add` of an `int32` | 1.9 ns | 4.7 ns |
| the same with a `string` | 5.8 ns | 7.3 ns |
| 200,000 lists with 3 elements | 7.3 ns, 40 bytes | 10.1 ns, 72 bytes |
| sum with an index and one check | 0.42 ns | 0.44 ns |
| any index | 0.68 ns | 0.69 ns |

- It needs no object of its own, because a list has one owner.
- Growing doubles the block. The first one has 4 places. `reserve` makes exactly the size that is asked for.
- `items` is never null, also for an empty list. So a null there says "no list" (section 6).
- An index is compared with `count` only. The block is never shorter than that.
- `pop`, `remove`, `clear` and `resize` set the freed places to zero if the element has references, so that the collector can free what they refer to. This is no release. Releases are in the plan of the compiler.
- A list has at most 2,147,483,591 elements. That is the limit of .NET for one block. A larger one fails like every lack of memory: the program ends.
- `List<bool>` and small numbers take one byte or two for each element, as `T[]` does.

## 5. Maps and sets

    struct Map<K, V> { int[] heads; Entry[] entries; uint used; uint count; }
    struct Entry { uint hash; int next; K key; V value; }

The entries stand in the order in which they were added. `heads` finds the first entry for a hash, `next` the following one. A removed entry leaves a gap. When `entries` is full, the entries move together in the same blocks if more than a quarter are gaps, else into blocks of twice the size.

| | Ours | `Dictionary` |
| --- | ---: | ---: |
| count 200,000 words, each word looked up once | 24.7 ns | 27.3 ns. With `get` and `set`, as it is mostly written, 47.5 ns. |
| find a word | 19.2 ns | 26.0 ns |
| find an `int32` among 1,000,000 | 10.9 ns | 10.2 ns |
| add 1,000,000 `int32` | 19.3 to 20.9 ns, 42 bytes | 16.5 to 17.7 ns, 54 bytes |
| walk through 1,000,000 | 0.65 ns | 1.71 ns |
| add one and remove one in a map of 100 | 18.9 ns | 7.4 to 8.3 ns |

- **The last row is slower than .NET.** `Dictionary` puts a new entry into the gap at once, because it promises no order. Ours keeps the order that the language promises. To be improved in slice 6; the limit for it is 2 times `Dictionary`.
- `OrderedDictionary` of .NET keeps the order, but `Remove` moves all later entries.
- **Hash of a text.** Two multiplications for each 16 bytes, with a number that is chosen when the program starts, so that nobody can prepare texts with the same hash. The order of a map does not depend on it.
- **Hash and equality** are a type parameter of the runtime type, a value type without fields. So the call is known and inlined.
- The place of a value is a reference into the block of entries, or this block and a distance. It stays valid as long as the loan lives, because nothing in the map can change meanwhile.

## 6. Absence

| `T` | `T \| null` |
| --- | --- |
| `string`, `@reference` class, handle, `Shared`, `Weak`, `Mutex`, `Task`, `Error` | the same type. Nothing is there if it is null. |
| list, map, `Position` | the same type. Nothing is there if its block, its heads or its text is null. An empty list has a block and an empty map has heads. |
| function value, interface value | the same type. Nothing is there if the object with the **code** is null. The captures are no sign: a function without captures has null there and exists. |
| a class with a field, also inside of a field, that is one of the types above and not itself `T \| null` | the same type, with the first such field as the sign |
| number, boolean, `Unknown`, union, `struct` of a library, every other value | `Nullable<T>` of .NET |
| a type that is a `ref struct` | a `ref struct` with a boolean and the value, because `Nullable` cannot hold it. If the type is stored, it is an ordinary value and has `Nullable<T>`. |

- **A field is a sign only with a proof**: every value of `T` that exists has a reference in exactly this field. `absence` answers with the path to the field, or with "none". A `struct` of a library never has one, because its default value exists and has only zeros: `DateTime | null` tells the first moment of the calendar apart from nothing.
- **Zeros are absence** in every form. So an array of `T | null` that was set to zero has no value in any element.
- Widening `T | null` into a larger union tests the sign and writes the number of the arm or 0. The bits are never taken over.
- **`Nullable<T>` and not a type of our own:** for `int32 \| null` it takes 0.51 ns where a value with the same two fields takes 1.4 to 1.7 ns, because the native compiler knows it. It is also what libraries use.
- A loan of the value inside is a reference to its field.
- `Unknown \| null` is `Nullable<Unknown>`. So an `Unknown` without a value and no `Unknown` stay two things.

## 7. Unions with more arms

A value type with a number for the active arm and storage for the arms.

- The number belongs to the arm type in the whole program. So the number stays the same when a value goes into a wider union.
- Absence is the number 0. The number of a storage that was never written is also 0.
- **Arms with their own fields** if all of them together take at most 32 bytes.
- **Arms that share bytes** if they take more. .NET does not allow that a reference and a number stand at the same offset (`TypeLoadException`). So only arms with references at the same offsets share: they form one group, and each group has its own bytes.

| | Own fields | Shared bytes |
| --- | ---: | ---: |
| `int32 \| float32`, made and tested in one function | 2.2 ns | 7.8 ns |
| the same through a call | 3.7 ns | 7.7 ns |
| two classes of 16 bytes, in an array | 2.9 ns | 2.9 ns |
| arms of 24 and more bytes (measured on 2026-12-22) | 1.74 ns | 1.10 ns |

The native compiler does not keep a value in registers if its fields overlap. So sharing is only for arms that would be in memory anyway.

- If all arms are texts, handles, lists or objects of `@reference` classes, the union still has a number. A test of the .NET type would be slower and would not tell two arms with the same .NET type apart.
- A loan of an arm is a reference to its bytes.
- `Unknown` as an arm is one `object` with its own number. A text inside of it is not the arm `string`.
- A union with an arm that is a `ref struct` is one too, and has one field for each arm. If the union is stored, all its arms are, and it is an ordinary value type: a stored loan is an object and a number, so arms with loans can share bytes by the rule above.
- `Widen` between two unions copies the number and the bytes of the arms that both have.

## 8. Copies

| Type | Copy |
| --- | --- |
| number, text, handle, function without captures | the bits. For a handle that is a `struct` this says nothing about what the copies have in common. |
| class whose fields are all of these, if the compiler allows the copy | the bits |
| eligible class or record with a field requiring a copy helper | the helper from `emit/helper` copies the owned fields in layout order and preserves read loans |
| `Shared` | acquire another owner under the count policy of [part 4](04-tasks-and-threads.md) |
| union or optional value | dispatch on the active arm or presence using the layout from sections 6 and 7 |

A small value can still own a counted handle. Size alone never authorizes a
bitwise copy. Use `program.copies(arm)` on each closed member of a
used union ([part 8](08-shared-compiler.md), M12). The compiler also
interns types from abandoned attempts. An aggregate with no published
layout cannot be queried. For a permitted arm, layout determines
whether that operation needs just the value, a retain or a helper. An
ordinary move of a list, map or block transfers its ownership.

### Copying after a test

A core `Copy` can still have the type of the whole union when `is` has
ruled out some members. The source place retains its full representation.
`layout/union.ts` records the available copy operation beside each arm.
`emit/helper` branches on the original tag. Keep all arm numbers, field
offsets, presence tests, widening maps and release paths unchanged.

- A member without a copy has no copy branch and creates no dependency on
  a helper. This includes a class with a mutable loan. Where a tag would
  reach no valid branch, use the internal invariant failure path before
  copying or publishing a payload. Never return the source as a fallback.
- For an eligible active arm, read just that payload. Copy owned storage
  as its layout directs. For a read loan preserve the same reference, or
  the same base object and offset for a stored loan. The pointee may be a
  list with no copy. Its contents do not belong to the enclosing value.
- Complete the new payload before writing its tag. A copied `Shared` has
  the retain required by its layout. If the representation uses ordinary
  scalar copying, issue the corresponding load and store. No access to
  an inactive reference field or padding is needed.

**Required cases for the union slice.** Compile a union containing a class
with a list and a union containing a class with a mutable loan and a
changed counter. Exclude those classes with `is` and copy the remaining
arms. Neither excluded class needs a copy helper. Repeat inside a record.
For the positive case use a `Copyable` class with a read loan to a list
and an owned counter initially zero. Increment the counter on the copy.
The original counter stays zero and both views still see the same list.
`100 * original.count + copied.count` must be 1. Check the tag through
widening, and balance one added owner against one release for `Shared`.
Run these under both the JIT and NativeAOT.

## 9. Constants

- A number, a truth value and a text are written where they are used.
- A constant array of numbers is data in the assembly. A read of it takes the address of the data and copies nothing.
- Every other constant, and one whose address is needed, is a static field of its module. The initializer of the assembly (`<Module>..cctor`) fills all of them once, before anything else runs, in the order in which the program uses them. Their values are known, so no code of the program runs.
- **Why not a static constructor of each module**, as C# makes for a `static readonly` field: the native compiler computes it at build time only for numbers, arrays of numbers, single texts and objects of numbers. For a list, an array of texts or a value with a text the constructor stays, and every use asks whether it has run: 1.52 ns for a read, 1.08 ns for a field that was filled before.
- The value of `comptime(…)` in a body is a constant like these. A static parameter is a number, a truth value or a text in the closed instance, written where it is used. Nothing of either is left in the output.
- A constant that is lent for reading is lent as it stands. Nobody can change it.

## 10. Layout checks before emission in slice 2

The first layout job precedes both unions and fixed arrays. Use a closed
type id as the key. Include every reachable use, even a local whose type
never crosses a function boundary. An unrelated open template has no
storage to measure.

1. `layout/shape.ts` caches whether a type has an unsupported component and
   whether it carries a loan. Traverse dependencies with explicit work
   records, marking the nodes being visited and those already finished.
   Reference storage ends an inline-size dependency. Reuse each answer
   for every path to the same type. Treat a required but unavailable
   shape as unsupported before accessing its size.
2. `layout/size.ts` calculates aligned size per closed type. Check
   multiplication before forming a product and addition before padding or
   advancing a field. Track an over-limit result separately from any
   valid size. No wraparound or sentinel encoded by adding one to an
   unchecked size. Account for the maximum loan forms of §3. Apply the
   array promotions monotonically and recompute affected parents. Verify
   final sizes and reference positions after placement.
3. `selection/diagnostic.ts` owns the `CIL01` code. Before constructing
   the output tree, `project/emission.ts` asks the layout for the first
   invalid reachable representation. Return a diagnostic with its source
   site and no project. A proven backend invariant violation stops the
   build separately. Test a one-byte leaf and sixteen levels of pairs of
   the previous type, including a local-only use. A 65,536-byte value
   remaining after promotion is refused. A repeated subgraph must cost
   time proportional to its nodes and edges in each pass.
4. `layout/absence.ts` supplies one presence test for each optional shape
   using the proof in §6. `layout/union.ts` assigns the arm numbers and
   checks the reference map before sharing storage. `emit/union.ts` uses
   those same answers for construction, widening, testing and extraction.
   Write the payload before publishing the arm. Read or release only the
   active payload. Test a zero integer, a live empty collection, a default
   library struct, a nested optional field, widening and two large arms
   containing references at different offsets.
5. `layout/array.ts` owns the inline or block decision. `emit/array.ts`
   evaluates the base and index once, performs the checked bounds operation
   before access and preserves the address used for a loan. Construction
   failure releases only initialized elements in the verified order.
   Check 4,096 and 4,097 bytes before class promotion, nested arrays,
   indexing at length, side effects in an index and a failed construction
   with an observable cleanup. Check a class above the promotion threshold
   from §3 in both a field and a standalone use of the same array type.

### Measurement for the existing scalar and class forms

The first checked pass covers only representations already available to
the emitter. A loan field in the current IL is a managed byref of eight
bytes. Measure that physical size for calling conventions. The upper
bounds in section 3 guide array promotion once there is an array form. They
never replace an actual argument size. Keep unknown forms on the existing
unsupported path.

* Build two reverse graphs in addition to the marks for shape selection.
  One edge per owned inline field lets a child wake each parent when
  ready. Keep an outstanding count for each such parent. Start with
  primitives, objects and classes without inline children. A field may
  occur twice with the same type, so count and discharge both edges.
  Each ready node computes its layout once, with no recursive calls.
  Leftover dependencies among known values are an invariant failure.
* Align each field before adding it and round the final size to the
  largest alignment. Use at least one byte for an empty value. A nullary
  result may take zero bytes. Track readiness and overflow separately.
  Check each increment against the space left below 65,536 bytes. Once
  over the limit, skip further arithmetic and propagate failure. An object
  reference and a managed byref take one word, independent of the size of
  the referent. A second graph propagates invalid definitions through
  every field of each supported class, including reference and loan edges.
  This protects a valid small outer representation that would need a
  rejected inner type. Use the worklist in section 10 for both passes.
* Keep `Sizes.of(type: TypeId): uint32` for valid physical sizes and add
  `Sizes.invalid(type: TypeId): boolean` for the propagated answer.
  In `selection/diagnostic.ts` use
  `sizeDiagnostic(program: Program, sizes: Sizes): CilDiagnostic | null`.
  Check instances then closures in row order, their signature inputs,
  result and body slots, then external signatures and module constants.
  A named slot gives its origin. For another slot or a signature use the
  declaration origin. Constants give their own origin. Report the first
  affected use through `siteOf` with code `CIL01` and no output. A type
  encountered only while interning or checking a bound is no such use.
* In `project/emission.ts` resolve links first. Construct one layout,
  check it and move it into `Link` on success. Never build a tree to find
  out whether the layout fits.
