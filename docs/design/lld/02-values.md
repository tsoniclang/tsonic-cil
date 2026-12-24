# 2. Values

`layout` answers for each closed type which .NET type it is, how large it is and where it has references. The answer is the same everywhere in the program. An id such as A5 is a row of [the measurements](../measurements.md).

## 1. Files

| File | Owns | Excludes |
| --- | --- | --- |
| `layout/shape` | the .NET type of every closed type, records included. The only file that maps a type. | how it is lent |
| `layout/size` | bytes and alignment of a type, at which offsets it has references, and whether it is too large | the choice of a form |
| `layout/array` | whether a fixed array stands in place | the type of its elements |
| `layout/absence` | the form of `T \| null`, and the test for it | unions with more arms |
| `layout/union` | the number of each arm, which arms share bytes, how each arm is copied | tests as code |
| `layout/counts` | whether owners of a `Shared` are counted, and how | what may go to another thread |
| `emit/build` | objects of classes and records | |
| `emit/array`, `emit/list`, `emit/slice`, `emit/text`, `emit/map`, `emit/union`, `emit/shared` | the operations of these types | the form |
| `emit/constant` | constants in the code, in the data of the assembly and in fields | |
| `emit/helper` | functions for one type: copy, release, equality | when they are called |
| runtime `List`, `Map`, `Set`, `Key`, `Text`, `Case`, `NumberText`, `Position`, `Shared`, `Mutex` | what is too long to stand at each use | |

## 2. The form of each type

| Tsonic | .NET | By hand |
| --- | --- | --- |
| `int8` … `uint64`, `float32`, `float64`, `boolean` | the same type | the same |
| `Index<N>` | `uint`, never compared again for the same `N` | `int` |
| `string` | `string` | the same |
| `Position` | value with a `string` and an `int` | an `int` beside the text |
| class | a value type with the fields in their order | `struct`, or a `class`: a returned value of 24 bytes takes 1.1 ns, an object 4.2 ns and 40 bytes (F11) |
| class with a loan | a `ref struct`, or an ordinary value type if it is stored in an object ([part 3](03-loans-and-releases.md), section 3) | the same, where C# allows it |
| `@reference` class | a sealed class | the same |
| record | a value type with its fields in the order of the layout | a `record struct` |
| `T[N]` | in place, or a block, section 5 | `new T[N]` |
| `T[]` | a value with a `T[]` and a count, section 6 | `List<T>` |
| `Slice<T>` | `ReadOnlySpan<T>`, or `Span<T>` for changing. Stored in an object: owner, offset and length. | the same, and `Memory<T>` |
| `Map`, `Set` | a value with two blocks, section 8 | `Dictionary`, `HashSet` |
| entry of a map | `int`, a number in the block of entries, −1 for none | the same |
| `T \| null` | section 4 | `T?` |
| union | section 4 | a class for each arm, or a `struct` with a tag |
| function, interface value | two words, [part 4](04-functions.md) | delegate, .NET interface |
| `Shared<T>`, `Weak<T>` | an object with the value, section 9 | a class |
| `Atomic<T>` | a value with one field, in place | the same |
| `Mutex<T>`, its guard | an object with a `Lock` and the value; the guard is a reference to it | the same |
| `Task<T>`, `Sequence<T>`, `AsyncSequence<T>` | [part 5](05-tasks-and-threads.md) | `Task<T>`, `IEnumerable<T>`, `IAsyncEnumerable<T>` |
| `RegExp`, `Match` | classes of the runtime, [part 4](04-functions.md), section 13 | `Regex`, `Match` |
| `Error` | the exception class `Fault` of the runtime | `Exception` |
| `Unknown` | a value with one `object` | `object` |
| handle of a library | the object | the same |
| handle of a library that is a `struct` | its .NET type with everything that is in it | the same |

- **One form for every place**: a local, a field, an element. A value that is moved is copied bit by bit, and nothing is converted.
- **Slices.** `mut<Slice<T>>` is the `Span<T>` itself and not a reference to one, because no other slice can be put in its place. This holds for both forms of a slice.
- **A user class** with the name `Error` or `Mutex` keeps its own form. `shape` recognizes a type of the language by its identity, never by its name.
- **An `Atomic`** changes while it is lent for reading. So a type that has one in place is always lent as a reference and never as a copy of its bits. It can be moved only when nobody has a loan of it, and then a copy of its bits is right.

## 3. Classes and records

**Classes.** The fields have the order and the names of the source. A type of the program is public in its assembly, so that a debugger shows it. An empty value has one byte. A `@reference` class is a sealed class whose identity `===` compares.

**Records.** `Program` has one `RecordLayout` for each closed record type, with the same fields and positions wherever it is used, also in another module. Each becomes one value type of the assembly, in the module that has it first in the order of `Program`. Its name is the text of the type ([part 1](01-output.md), section 6). All rules for classes hold for it: size, `ref struct`, copies, releases, absence. It has no methods.

**A field that several members have.** `x.age` for `x: Cat | Person` is one place, a `SharedStep`. If the field has the same offset from the beginning of the union in all remaining members, the place is this offset and there is no test. For a loan of the union the offset from the beginning of the arm counts. Otherwise a `switch` on the number of the arm gives the address once, for a read or for a loan. No field is moved for this: an arm has the form of its class.

**A `struct` of a library** has no visible fields in Tsonic and still has contents. `shape` takes its .NET type from the link and never from the empty list of fields. Its real fields are read from the assembly that the native compiler uses, whose digest is compared again before that compiler runs. A reference assembly does not list them completely. If there is only that one, the size is **unknown**:

- it is lent by reference and returned at an address;
- a fixed array of it, or of a type that contains it, is a block;
- an arm of a union that contains it shares no bytes;
- a class that contains it is refused as an element of a list or a block with `CIL_LIMIT`, because the limit of .NET for elements cannot be checked. The `struct` itself is allowed there.

## 4. Absence and unions

### Absence

| `T` | `T \| null` |
| --- | --- |
| `string`, `@reference` class, handle, `Shared`, `Weak`, `Mutex`, `Task`, `Error`, `RegExp`, `Match` | the same type. Nothing is there if it is null. |
| fixed array that is a block | the same type. Nothing is there if the block is null. |
| `Sequence`, `AsyncSequence` | the same type, always as an object ([part 5](05-tasks-and-threads.md), section 3). Nothing is there if it is null. |
| list, map, set, `Position` | the same type. Nothing is there if its block, its heads or its text is null. An empty list has a block and an empty map has heads. |
| function value, interface value | the same type. Nothing is there if the object with the **code** is null. A function without captures has null for the captures and exists. |
| a class or a record with a field, also inside of a field, that is one of the types above and not itself `T \| null` | the same type, with the first such field as the sign |
| number, boolean, `Unknown`, union, fixed array in place, `struct` of a library, every other value | `Nullable<T>` of .NET |
| a type that is a `ref struct` | a `ref struct` with a boolean and the value, because `Nullable` cannot hold it |

- **A field is a sign only with a proof**: every value of `T` that exists has a reference in exactly this field. `absence` answers with the path to the field, or with "none". A `struct` of a library never has one, because its default value exists and has only zeros: `DateTime | null` tells the first moment of the calendar apart from nothing.
- **Zeros are absence** in every form. An array of `T | null` that was set to zero has no value in any element.
- Widening `T | null` into a larger union tests the sign and writes the number of the arm or 0. The bits are never taken over.
- **`Nullable<T>` and not a type of our own**: 0.51 ns against 1.4 to 1.7 ns (V1), because the native compiler knows it. Libraries use it too.
- A loan of the value inside is a reference to its field.
- `Unknown | null` is `Nullable<Unknown>`. An `Unknown` without a value and no `Unknown` stay two things.
- `null` as a value that is written alone is the zero value of the type at its place.

### Unions with more arms

A value type with a number for the active arm and storage for the arms.

- The number belongs to the arm type in the whole program. It stays the same when a value goes into a wider union.
- Absence is the number 0. A storage that was never written has the number 0 as well.
- **Arms with their own fields** if all of them together take at most 32 bytes. The native compiler does not keep a value in registers if its fields overlap (V3, V4).
- **Arms that share bytes** if they take more (V5, V6). .NET does not allow that a reference and a number stand at the same offset (V11). So only arms with references at the same offsets share: they form one group, and each group has its own bytes.
- If all arms are texts, handles, lists or objects, the union still has a number. A test of the .NET type would be slower and would not tell two arms with the same .NET type apart, such as two closed library types that are one here.
- A loan of an arm is a reference to its bytes, which have the form that the arm type has alone. For an arm that is an interface or a function it has the code too, as for every owned value of this type. A loan of the whole union for reading is the number and this loan ([part 3](03-loans-and-releases.md), section 2).
- `Unknown` as an arm is one `object` with its own number. A text inside of it is not the arm `string`.
- A union with an arm that is a `ref struct` is one too, and has one field for each arm. If the union is stored, all its arms are, and it is an ordinary value type.
- `Widen` between two unions copies the number and the bytes of the arms that both have. The payload is written before the number.

**Tests.** `Test` has a list of arms. One arm is one comparison of the number, several are a `switch` or a comparison of a range. No arm gives `false`. If nobody uses the result, nothing is written (`spares`).

## 5. Fixed arrays

An array stands in place if it takes at most **4,096 bytes**. A larger one is a block of its own, `T[]` with one owner.

In place, the type is a value with `InlineArray`. Up to 4 elements it is a value with one field for each element if every index in the program is constant, because the native compiler then keeps the elements in registers.

- In place is faster than a block at every size that was measured if the result is written directly to its destination, and slower if .NET returns it (A1 to A7).
- **Why there is a limit.** A move of 4 KB takes 43 ns and one of 16 KB 190 ns (V9). A thread of the pool has a stack of 1.5 MB. And .NET refuses a value type of 64 KB as an element (V10).
- **The size** is computed from the inner type to the outer one, and every loan counts with the largest form that it can get: 32 bytes for an `Indexed<T>` and for a union with an arm that is an interface or a function, 24 for a slice, a function, an interface value or another union, 16 for every other one. So whether an array is a block follows from the types alone, before the forms of loans are chosen. An array of 300 views with one loan is 4,800 bytes and a block.
- An inner array that is a block counts as one reference in the outer one. An array type is in place or a block in the whole program.
- **A class or a record that is larger than 32 KB** with this rule: its array types over 64 bytes become blocks, everywhere in the program. This is repeated until none is larger. Marks are only added, so it ends. If one still has 64 KB or more, the program is refused with `CIL_LIMIT`.
- **Elements with a loan** can be in both forms. In place they can be a `ref struct`, if no slice of them exists. In a block they are stored values.
- `new uint8[4096]()` (`ArrayFill`) is set to zero once, by the instruction for the whole value or by the allocation. If the elements are arrays that are blocks, each gets its own.
- **An array without elements**, `T[0]`, is a value type without fields, for every `T`. .NET refuses `InlineArray(0)`. It has one byte, its `T` is not stored for its sake, and a slice of it has the length 0.
- `int32[2][3]` is 6 numbers in a row. An outer array that is a block contains the inner arrays that are in place.
- A block is copied by a new block, and moved as a pointer.

**Access.** The compiler has checked the index already, by a `Bound` or by a proof. The element is read through the address of the first one without a second check of .NET (L5).

**`exchange`** of an array, a list or a slice: both indexes are values, then the first one is compared with the count, then the second one, then the two elements change places through one temporary. A failure comes before any change. With equal indexes nothing changes. Nothing is copied in the sense of the language or released.

## 6. Lists and slices

    struct List<T> { T[] items; uint count; }

A generic type of the runtime with small methods that are always inlined. The larger ones (growing, inserting, removing) are called.

- It needs no object of its own, because a list has one owner (L1 to L4).
- Growing doubles the block. The first one has 4 places. `reserve` makes exactly the size that is asked for.
- **`insert`** moves the later elements up by one with one copy of the block, and stores the value. The compiler has checked the position before.
- **`append`**, from a spread `[...a, x, ...b]`, copies all elements of a slice behind the last one, by the copy of section 10. The operation says how many places will be needed after it, so the block is made once. For a list that is given away (`builtAppendOwned`) the elements move, and the old block is empty.
- `items` is never null, also for an empty list, so a null there says "no list".
- An index is compared with `count` only. The block is never shorter than that.
- `pop`, `remove`, `clear` and `resize` set the freed places to zero if the element has references, so that the collector can free what they refer to. This is no release; releases are in the plan of the compiler. `clear` and a smaller `resize` release from the last element down, after the operation.
- `pop` gives `T | null` in the form of section 4. The language refuses it for a `T` that can be `null`.
- `resize` that grows makes copies of its third input, each by the copy of section 10.
- `ArrayBuild` and a constant can have the type of a list. The block has exactly the size of the literal.
- `List<bool>` and small numbers take one byte or two for each element, as `T[]` does.
- A list has at most 2,147,483,591 elements, the limit of .NET for one block. Then the program ends, as with every lack of memory.

**Slices.** `slice(start, end)` compares the end with the count and the start with the end once, and makes a `Span` from the address of the first element. The errors are those of the specification, in this order. A slot with a loan of a `Slice<T>` holds the span itself. So a `Borrow` of a place whose type is a slice gives the same span again, and a `TargetStep` to a slice does nothing. `split(at)` compares once and gives two spans to two slots.

## 7. Text and positions

`string` of .NET, UTF-16. The culture of the computer has no influence: every function is the ordinal one, and the project has `InvariantGlobalization`, so that no library for cultures is loaded.

| Operation | Output |
| --- | --- |
| `===` | `String.Equals` |
| `Join`: `+`, templates | all parts are measured first, then one text is made. Numbers are written into a buffer in the frame (X4). |
| `join` | the sizes are added first (X2) |
| `find`, `findLast`, `contains`, `startsWith`, `endsWith` | the functions of .NET for ordinal comparison, which use vector instructions |
| `compare` | the common beginning is skipped with vector instructions, then one unit decides. Units from D800 on are ordered so that the result is that of characters (X5). |
| `replaceAll` with a text | the places are counted first, then one text is made. Without a place the text itself is given back. An empty text to look for fails. `String.Replace` is not used, because its exception has no place in the source. |
| `split` | the places are counted first, then one block is filled. An empty separator fails. |
| `isEmpty` | the length is 0 |
| `start`, `end` | the text with the offset 0; with its length |
| `slice` | first both positions are compared with the text, then the end with the start, each with its error of the specification; then `Substring`. The whole text is given back as it is. |
| `offset16`, `at16` | the offset of the position, after the test of its text; the position at an offset, or `null` behind the end and between the two units of a pair |
| `trim` | by a list of the 25 characters of the specification. `Trim()` of .NET has another one. |
| `upper`, `lower` | `runtime/Case`: .NET for the characters whose mapping in .NET is that of Unicode 17.0, and a table for all others: those that become several, those that .NET leaves alone, and the rule for `Σ` at the end of a word (K16) |
| `byteCount`, `characterCount` | one pass with vector instructions |
| `toBytes`, `fromBytes`, `fromCode` | UTF-8 of .NET. Wrong bytes and halves of pairs give `null`. |
| loop over characters: `units`, `code at`, `width` | the length; one unit, or two for a pair; 1 or 2 (X1) |

**Position** is the text and an offset in units. `next`, `previous`, `after` and `code` use the text of the position. An operation with a text and a position, or two positions, compares the texts first: as references, then by length, then by contents, and fails with the error of the specification if they differ. Nothing of this is left out until `Program` says that a position belongs to a text.

**Numbers as text.** The specification fixes the result ([part 18](https://github.com/tsoniclang/tsonic/blob/main/spec/current/lld/18-text-and-maps.md), section 1), also for constants that the compiler computes. .NET gives the shortest digits and has another notation: `1E+21` for `1e+21`, `1E-07` for `1e-7`, `1.2345678901234568E+20` for `123456789012345680000`. `NumberText` takes the digits of .NET in a buffer in the frame and writes them in the notation of the language. Whether .NET chooses the nearest digits, and the even one of two that are equally near, is compared with `test/cases/shortest.mjs` of the compiler; where it does not, `NumberText` corrects the last digit. `parse` accepts exactly the form of the specification and gives `null` for everything else.

## 8. Maps and sets

    struct Map<K, V> { int[] heads; Entry[] entries; uint used; uint count; }
    struct Entry { uint hash; int next; K key; V value; }

The entries stand in the order in which they were added, which is the order that the specification fixes. `heads` finds the first entry for a hash, `next` the following one. A removed entry leaves a gap. When `entries` is full, the entries move together in the same blocks if more than a quarter are gaps, else into blocks of twice the size. A set is the same without a value.

| Operation | Output |
| --- | --- |
| `Find` | the number of the entry, or −1. With `fails` a failure with the error for a key that is not there. With `misses` the loan is absent ([part 3](03-loans-and-releases.md), section 4). |
| `get` with a copy, `has`, `remove`, `replace` | one search |
| `set` | one search. For an entry that is there, the old value is released first, then the new one is stored, also if the release fails. |
| `include` | one search. The key is added if it is not there. The answer is whether it was added; a key that is not needed is released. |
| `exclude` | one search. The answer is whether the key was there. |
| `clear` | releases the values from the last to the first, after the map is empty. The blocks stay. |
| `reserve` | new blocks for at least this number of entries, if the present ones are smaller. The entries move together in them, in their order. |
| loop | the number in the block of entries, over the gaps. Key and value are two references into the entry. No object for the pair (M5). |

- **Hash and equality** are a type parameter of the runtime type, a value type without fields (`runtime/Key`). So the call is known and inlined. Keys are texts, whole numbers and `boolean`.
- **Hash of a text.** Two multiplications for each 16 bytes, with a number that is chosen when the program starts, so that nobody can prepare texts with the same hash. The order of a map does not depend on it.
- The place of a value is a reference into the block of entries, or this block and a distance. It stays valid as long as the loan lives, because the language lets nothing in the map change meanwhile.
- **Slower than .NET:** adding and removing in turn, 18.9 against 7.4 to 8.3 ns (M6). `Dictionary` puts a new entry into the gap at once, because it promises no order. The limit for it is 2 times `Dictionary` ([part 8](08-tests.md), section 6). It is open how that is reached.

## 9. Shared, Weak, Atomic and Mutex

**`Shared` and `Weak`** are an object with the value and two numbers: owners, and weak ones.

| `layout/counts` selects for each closed type | When | Copy and release (T10) |
| --- | --- | --- |
| no count | the release of the value does nothing, and the program has no `Weak` of this type | nothing. The same as an object in C#. |
| plain count | `SharedOwners.cross` is false for the type, so no owner can reach another thread | 1.50 ns |
| atomic count | in every other case | 3.12 ns |

- **The last owner.** The step of the count to 0 comes first, and from it on `upgrade` finds nothing. Only then the cleanup of the value starts, exactly once. No value comes back from 0.
- `upgrade` with an atomic count takes an owner only if the count is not 0, in one step: it reads the count and exchanges it for one more, again if another thread was faster.
- The object lives until the cleanup has ended, also if the cleanup releases the last `Weak`. The cleanup has a reference to it, and the collector frees it when nobody has one.

**`Atomic<T>`**: `Interlocked` for changes, `Volatile` with a full fence where the language asks for one order for all threads. A `boolean` and small numbers use the forms for 8 and 16 bits.

**`Mutex<T>`**: an object with `System.Threading.Lock` and the value. `Lock` can be taken twice by the same thread, which the language does not allow. So `IsHeldByCurrentThread` is asked first, and the operation fails with the error of the language (T9). The question is needed only for a lock that the compiler could not prove to be free. A guard is a loan of this object, and its release is `Exit`.

## 10. Copies

`program.copies(type)` says whether a copy is allowed, also for each member of a union. It is never worked out from the fields. `layout` says how:

| Type | Copy |
| --- | --- |
| number, text, handle, `RegExp` | the bits. For a handle that is a `struct` this says nothing about what the copies have in common. |
| class or record whose fields are all of these | the bits |
| class or record with a field that needs more | the function of `emit/helper` copies the owned fields in the order of the layout and keeps loans for reading |
| `Shared`, `Weak` | one owner or one observer more, with the count of section 9 |
| fixed array | the bits in place, a new block otherwise, by element if an element needs more |
| union, `T \| null` | by the active arm |

A small value can still own a counted handle. So the size alone never decides that the bits are copied.

**Copying after a test.** A core `Copy` can have the type of the whole union when `is` has excluded some members. The place keeps its whole form. The helper branches on the number of the arm. An arm without a copy has no branch and makes no helper necessary; a number that no branch has is an internal error before anything is copied. The new payload is complete before its number is written. A loan for reading stays the same loan, or the same object and distance.

`Copy.written` says whether the source has `copy(x)` or the copy is implicit. It changes nothing here.

## 11. Constants

- A number, a truth value, a text and `null` are written where they are used.
- A constant array of numbers, also one with a few values that are not zero (`FilledConstant`), is data in the assembly. A read of it takes the address of the data and copies nothing.
- Every other constant, and one whose address is needed, is a static field of its module. The initializer of the assembly (`<Module>..cctor`) fills all of them once, before anything else runs, in the order of `Program`. Their values are known, so no code of the program runs.
- **Why not a static constructor of each module**, as C# makes for a `static readonly` field: the native compiler computes it at build time only for some values (K13). For a list, an array of texts or a value with a text the constructor stays, and every use asks whether it has run (E14).
- **A pattern** is an object of the runtime in such a field, one for each different text with its flags. `Program` can have several equal rows, so they are compared first.
- **A function** as a constant is the object with its code ([part 4](04-functions.md), section 6).
- A constant that is lent for reading is lent as it stands. One that is lent in the stored form is made as a block or a cell and not as data of the assembly, because that data is in no object.
- The value of `comptime(…)` and a static parameter are constants like these. Nothing else of them is left in the output.

## 12. Sizes

.NET refuses a value type of 64 KB or more as an element of an array. `layout/size` finds it for each type before the tree is made.

    class Sizes {
        of(type: TypeId): uint32            // for a type that fits
        invalid(type: TypeId): boolean      // too large, or contains such a type
    }

1. `shape` says for each closed type which parts it has in place, which behind a reference, and which are not supported yet. A type is measured only if it is supported.
2. A row of the type table that nothing uses can be open or have no layout. `shape` goes through the whole table and gives such a row the answer "none". It gets no .NET type and no message, and it decides nothing about another type.
3. `size` computes from the inner types to the outer ones with a list of work and no recursion: each type once, when all types inside of it are ready. A field of the same type twice counts twice. The time is proportional to the types and their fields.
4. Each field is aligned first, then added, and the whole is rounded up to the largest alignment. An object, a block and a managed reference take 8 bytes. Every addition and multiplication is compared with the room that is left below 65,536 before it is made. A type that is too large is marked, and so is every type that refers to it, also through a loan.
5. `sizeDiagnostic` in `selection/diagnostic` looks for the first use of a marked type: instances and arrows in their order, with inputs, result and slots, then external functions, then constants of modules. It gives `CIL_LIMIT` at the declaration of the slot, or at that of the function or constant. A type that nothing uses is no error.
6. When all forms are chosen, the sizes are computed again and compared with those that decided about the arrays. A larger one is a defect of the backend and stops the build before anything is written.

`project/emission` asks for this after the links and before the tree.

## 13. Tests

The groups are in [part 8](08-tests.md). For this part:

- `layout`: for each kind of type the .NET type, size and offsets. A leaf of one byte and sixteen levels of pairs of the previous type: 65,535 bytes are valid, one level more is refused, as an input, as a local and as a field with padding. Level 33 does not wrap around. A type that is only declared is no error. 4,096 and 4,097 bytes of an array, and a class above 32 KB whose arrays become blocks.
- `programs/absence`: the default `DateTime` against no `DateTime`; zero; an empty list and an empty map that exist; a function without captures; `Unknown`; each of them widened, in an array, and through a call.
- `programs`: a union of a class with a list and a class with a loan for change, both excluded by `is`, and a copy of what is left. A `Copyable` class with a loan of a list and a counter that is increased on the copy: the counter of the first stays 0, and both see the same list.
- `programs`: a field that several members have, at the same and at different offsets, read and lent.
- `cases`: the shared cases for arrays, lists, slices, texts, maps, records and numbers as text.
- `cost`: each row of the measurements V, A, L, M and X that has a form of ours.
