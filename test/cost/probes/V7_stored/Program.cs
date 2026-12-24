using System.Runtime.CompilerServices; using System.Runtime.InteropServices;
class Raw { public byte data; } sealed class Cell<T> { public T value; }
struct Loan { public object owner; public nint at; }
struct Part { public object owner; public nint at; public int length; }
struct TList<T> { public T[] items; public uint count; }
[InlineArray(8)] struct Eight { int e; } struct Row { public string name; public Eight cells; public int tail; } struct View { public Part part; public Loan one; }
struct Entry<K, V> { public uint hash; public int next; public K key; public V value; }
// arms: a number, and a view; the references of the view stand at their own offsets
[StructLayout(LayoutKind.Explicit)] struct Arm { [FieldOffset(0)] public View view; [FieldOffset(0)] public Loan loan; [FieldOffset(40)] public int tag; }
sealed class Ref { public long pad; public Row row; }
static class S {
  [MethodImpl(MethodImplOptions.AggressiveInlining)] public static ref byte First(object o) => ref Unsafe.As<Raw>(o).data;
  [MethodImpl(MethodImplOptions.AggressiveInlining)] public static Loan Lend<T>(object o, ref T p) => new Loan { owner = o, at = Unsafe.ByteOffset(ref First(o), ref Unsafe.As<T, byte>(ref p)) };
  [MethodImpl(MethodImplOptions.AggressiveInlining)] public static ref T Open<T>(in Loan k) => ref Unsafe.As<byte, T>(ref Unsafe.AddByteOffset(ref First(k.owner), k.at));
  [MethodImpl(MethodImplOptions.AggressiveInlining)] public static Part Whole<T>(T[] block, uint count) => new Part { owner = block, at = Unsafe.ByteOffset(ref First(block), ref Unsafe.As<T, byte>(ref MemoryMarshal.GetArrayDataReference(block))), length = (int)count };
  [MethodImpl(MethodImplOptions.AggressiveInlining)] public static Part Cut<T>(Part p, uint start, uint end) => new Part { owner = p.owner, at = p.at + (nint)start * Unsafe.SizeOf<T>(), length = (int)(end - start) };
  [MethodImpl(MethodImplOptions.AggressiveInlining)] public static Span<T> Open<T>(in Part p) => MemoryMarshal.CreateSpan(ref Unsafe.As<byte, T>(ref Unsafe.AddByteOffset(ref First(p.owner), p.at)), p.length);
}
static class P {
  static int closes; static List<string> notes = new();
  static void DropFails(ref Cell<int> old, bool fail) { notes.Add("old " + old.value); if (fail) throw new Exception("close"); }
  static void Replace(ref Cell<int> place, Cell<int> next, bool fail) { try { DropFails(ref place, fail); } finally { place = next; } }
  [MethodImpl(MethodImplOptions.NoInlining)] static long SumPart(Part p) { long s = 0; foreach (var x in S.Open<int>(p)) s += x; return s; }
  [MethodImpl(MethodImplOptions.NoInlining)] static long SumMem(Memory<int> p) { long s = 0; foreach (var x in p.Span) s += x; return s; }
  [MethodImpl(MethodImplOptions.NoInlining)] static long SumSpan(Span<int> p) { long s = 0; foreach (var x in p) s += x; return s; }
  [MethodImpl(MethodImplOptions.NoInlining)] static void PlainWrite(ref Cell<int> place, Cell<int> next) { Touch(place); place = next; }
  [MethodImpl(MethodImplOptions.NoInlining)] static void FinallyWrite(ref Cell<int> place, Cell<int> next) { try { Touch(place); } finally { place = next; } }
  [MethodImpl(MethodImplOptions.NoInlining)] static void Touch(Cell<int> c) { closes += c.value; }
  static ref Row Pick(int i, TList<Row>[] rows, Cell<Row>[] cells, Ref[] refs, Entry<string, Row>[][] maps) { if (i % 4 == 0) return ref rows[i].items[1]; if (i % 4 == 1) return ref cells[i].value; if (i % 4 == 2) return ref refs[i].row; return ref maps[i][1].value; }
  // a small array lent as a copy of its bits, and a part of it that leaves the function
  [InlineArray(3)] struct Three { int e; }
  [MethodImpl(MethodImplOptions.NoInlining)] static Span<int> FirstTwoWrong(Three a) => MemoryMarshal.CreateSpan(ref Unsafe.As<Three, int>(ref Unsafe.AsRef(in a)), 2);
  [MethodImpl(MethodImplOptions.NoInlining)] static Span<int> FirstTwo(ref Three a) => MemoryMarshal.CreateSpan(ref Unsafe.As<Three, int>(ref a), 2);
  [MethodImpl(MethodImplOptions.NoInlining)] static int Other(int n) { Span<int> x = stackalloc int[64]; x.Fill(n); return x[n % 64]; }
  static void Small() { var a = new Three(); a[0] = 1; a[1] = 2; var w = FirstTwoWrong(a); int q = Other(77); Console.Write($"part of a small array lent by value: {w[0]} {w[1]}, "); var r = FirstTwo(ref a); q += Other(77); Console.WriteLine($"by reference: {r[0]} {r[1]} ({q})"); }
  static void Junk() { for (int j = 0; j < 20; j++) GC.KeepAlive(new byte[100 + j]); }
  static bool Moves(int rounds) {
    const int N = 1000; var rows = new TList<Row>[N]; var cells = new Cell<Row>[N]; var refs = new Ref[N]; var maps = new Entry<string, Row>[N][]; var views = new TList<View> { items = new View[N], count = N }; var arms = new Cell<Arm>[N];
    for (int i = 0; i < N; i++) { rows[i] = new TList<Row> { items = new Row[3], count = 3 }; Junk(); cells[i] = new Cell<Row>(); Junk(); refs[i] = new Ref(); Junk(); maps[i] = new Entry<string, Row>[2]; Junk(); arms[i] = new Cell<Arm>();
      // list -> element -> inline array -> part 2..5; one element of a map entry in an object
      ref Row r = ref Pick(i, rows, cells, refs, maps);
      object owner = (i % 4) switch { 0 => rows[i].items, 1 => cells[i], 2 => refs[i], _ => maps[i] };
      var l = S.Lend(owner, ref r.cells); var all = new Part { owner = l.owner, at = l.at, length = 8 };
      views.items[i].part = S.Cut<int>(all, 2, 5); views.items[i].one = S.Lend(owner, ref r.tail); arms[i].value.view = views.items[i]; arms[i].value.tag = 2; }
    for (int g = 0; g < rounds; g++) { GC.Collect(g % 3, GCCollectionMode.Forced, true, true); Junk();
      for (int i = 0; i < N; i++) { foreach (ref int x in S.Open<int>(views.items[i].part)) x += i; S.Open<int>(arms[i].value.view.one) += 1; } }
    for (int i = 0; i < N; i++) { ref Row r = ref Pick(i, rows, cells, refs, maps);
      for (int k = 0; k < 8; k++) if (r.cells[k] != (k >= 2 && k < 5 ? rounds * i : 0)) return false; if (r.tail != rounds || r.name != null) return false; }
    // empty parts: at the start, in the middle, behind the last element, of an empty block; both halves of a split
    var block = new int[] { 1, 2, 3, 4 }; var w = S.Whole(block, 4); var end = S.Cut<int>(w, 4, 4); var again = S.Cut<int>(end, 0, 0); var none = S.Whole(new int[0], 0); var left = S.Cut<int>(w, 0, 4); var right = S.Cut<int>(w, 4, 4);
    Junk(); GC.Collect(2, GCCollectionMode.Forced, true, true); if (SumPart(end) + SumPart(again) + SumPart(none) + SumPart(right) != 0 || SumPart(left) != 10 || S.Open<int>(end).Length != 0) return false;
    var a = S.Cut<int>(w, 0, 1); var b = S.Cut<int>(w, 1, 4); S.Open<int>(a)[0] = 9; S.Open<int>(b)[2] = 7; return block[0] == 9 && block[3] == 7;
  }
  static volatile bool stop;
  static void Main(string[] args) {
    if (args.Length > 0 && args[0] == "beside") { var c = new Thread(() => { while (!stop) GC.Collect(1, GCCollectionMode.Forced, true, true); }); c.Start(); int b0 = GC.CollectionCount(0); bool good = true; for (int i = 0; i < 10; i++) good &= Moves(20); stop = true; c.Join(); Console.WriteLine($"a second thread collects: {(good ? "right" : "WRONG")}, {GC.CollectionCount(0) - b0} collections"); return; }
    int before = GC.CollectionCount(0); for (int i = 0; i < 1000; i++) GC.KeepAlive(new byte[100]); Console.WriteLine("collections during 1000 small allocations: " + (GC.CollectionCount(0) - before));
    Console.WriteLine("stored loans while objects move: " + (Moves(20) ? "right" : "WRONG")); if (args.Length > 0) return; Small();
    var place = new Cell<int> { value = 1 }; try { Replace(ref place, new Cell<int> { value = 2 }, true); } catch (Exception e) { notes.Add(e.Message + ", place has " + place.value); } Replace(ref place, new Cell<int> { value = 3 }, false); notes.Add("place has " + place.value); Console.WriteLine(string.Join("; ", notes));
    var d = new int[1000]; const int M = 10_000_000;
    Bench.Time("part of 8: stored part opened and summed", M, () => { var p = S.Cut<int>(S.Whole(d, 1000), 10, 18); long s = 0; for (int i = 0; i < M; i++) s += SumPart(p); return s; });
    Bench.Time("part of 8: Memory<int>", M, () => { var p = d.AsMemory(10, 8); long s = 0; for (int i = 0; i < M; i++) s += SumMem(p); return s; });
    Bench.Time("part of 8: Span<int>", M, () => { long s = 0; var p = d.AsSpan(10, 8); for (int i = 0; i < M; i++) s += SumSpan(p); return s; });
    var x1 = new Cell<int>(); var x2 = new Cell<int>();
    Bench.Time("replace: release, store", M, () => { var pl = x1; for (int i = 0; i < M; i++) PlainWrite(ref pl, x2); return pl.value; });
    Bench.Time("replace: release, store in finally", M, () => { var pl = x1; for (int i = 0; i < M; i++) FinallyWrite(ref pl, x2); return pl.value; });
  }
}
