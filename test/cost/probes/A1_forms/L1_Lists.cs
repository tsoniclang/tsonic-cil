using System.Runtime.CompilerServices; using System.Runtime.InteropServices;
struct Rec { public long a, b, c; }
// closed instance, as the compiler would write it
struct IntList { public int[] items; public uint count; }
struct TextList { public string[] items; public uint count; }
// the same code once in a generic runtime
struct L<T> { public T[] items; public uint count; }
static class ListOps {
  [MethodImpl(MethodImplOptions.NoInlining)] static void Grow<T>(ref L<T> l) { Array.Resize(ref l.items, l.items == null ? 4 : l.items.Length * 2); }
  [MethodImpl(MethodImplOptions.AggressiveInlining)] public static void Add<T>(ref L<T> l, T v) { var a = l.items; uint n = l.count; if (a != null && n < (uint)a.Length) { a[n] = v; l.count = n + 1; } else Slow(ref l, v); }
  [MethodImpl(MethodImplOptions.NoInlining)] static void Slow<T>(ref L<T> l, T v) { Grow(ref l); l.items[l.count++] = v; }
  [MethodImpl(MethodImplOptions.AggressiveInlining)] public static ref T At<T>(ref L<T> l, uint i) { if (i >= l.count) Bad(); return ref Unsafe.Add(ref MemoryMarshal.GetArrayDataReference(l.items), i); }
  static void Bad() => throw new Exception("index");
}
static class Lists {
  [MethodImpl(MethodImplOptions.NoInlining)] static void GrowInt(ref IntList l) { Array.Resize(ref l.items, l.items == null ? 4 : l.items.Length * 2); }
  static void AddInt(ref IntList l, int v) { if (l.items == null || l.count == (uint)l.items.Length) GrowInt(ref l); l.items[l.count++] = v; }
  [MethodImpl(MethodImplOptions.NoInlining)] static void GrowText(ref TextList l) { Array.Resize(ref l.items, l.items == null ? 4 : l.items.Length * 2); }
  static void AddText(ref TextList l, string v) { if (l.items == null || l.count == (uint)l.items.Length) GrowText(ref l); l.items[l.count++] = v; }
  static void Bad() => throw new Exception("index");
  [MethodImpl(MethodImplOptions.NoInlining)] static long SumClosed(ref IntList l) { long s = 0; uint n = l.count; ref int f = ref MemoryMarshal.GetArrayDataReference(l.items); for (uint i = 0; i < n; i++) s += Unsafe.Add(ref f, i); return s; }
  [MethodImpl(MethodImplOptions.NoInlining)] static long SumIndexed(ref IntList l) { long s = 0; for (uint i = 0; i < l.count; i++) { if (i >= l.count) Bad(); s += Unsafe.Add(ref MemoryMarshal.GetArrayDataReference(l.items), i); } return s; }
  [MethodImpl(MethodImplOptions.NoInlining)] static long SumRandom(ref IntList l, ref IntList at) { long s = 0; for (uint i = 0; i < at.count; i++) { uint k = (uint)at.items[i]; if (k >= l.count) Bad(); s += Unsafe.Add(ref MemoryMarshal.GetArrayDataReference(l.items), k); } return s; }
  [MethodImpl(MethodImplOptions.NoInlining)] static long SumRandomTwice(ref IntList l, ref IntList at) { long s = 0; for (uint i = 0; i < at.count; i++) { uint k = (uint)at.items[i]; if (k >= l.count) Bad(); s += l.items[k]; } return s; }
  [MethodImpl(MethodImplOptions.NoInlining)] static long SumRandomList(List<int> l, List<int> at) { long s = 0; for (int i = 0; i < at.Count; i++) s += l[at[i]]; return s; }
  [MethodImpl(MethodImplOptions.NoInlining)] static long SumList(List<int> l) { long s = 0; for (int i = 0; i < l.Count; i++) s += l[i]; return s; }
  [MethodImpl(MethodImplOptions.NoInlining)] static long SumSpan(Span<int> l) { long s = 0; for (int i = 0; i < l.Length; i++) s += l[i]; return s; }
  [MethodImpl(MethodImplOptions.NoInlining)] static long ReadText(ref TextList l) { long s = 0; for (uint i = 0; i < l.count; i++) s += Unsafe.Add(ref MemoryMarshal.GetArrayDataReference(l.items), i).Length; return s; }
  [MethodImpl(MethodImplOptions.NoInlining)] static long ReadShared(ref L<string> l) { long s = 0; for (uint i = 0; i < l.count; i++) s += ListOps.At(ref l, i).Length; return s; }
  // a function of the program over T, once with sharing for references and once closed
  [MethodImpl(MethodImplOptions.NoInlining)] static uint CountSame<T>(ref L<T> l, T v) where T : IEquatable<T> { uint c = 0; for (uint i = 0; i < l.count; i++) if (ListOps.At(ref l, i).Equals(v)) c++; return c; }
  [MethodImpl(MethodImplOptions.NoInlining)] static uint CountSameText(ref TextList l, string v) { uint c = 0; for (uint i = 0; i < l.count; i++) if (Unsafe.Add(ref MemoryMarshal.GetArrayDataReference(l.items), i).Equals(v)) c++; return c; }
  public static void Run() {
    const int M = 1_000_000;
    Bench.Time("list: add 1,000,000 int32, List<int>", M, () => { var l = new List<int>(); for (int i = 0; i < M; i++) l.Add(i); return l.Count; });
    Bench.Time("list: add, array and count in place, closed", M, () => { IntList l = default; for (int i = 0; i < M; i++) AddInt(ref l, i); return l.count; });
    Bench.Time("list: add, array and count in place, generic", M, () => { L<int> l = default; for (int i = 0; i < M; i++) ListOps.Add(ref l, i); return l.count; });
    Bench.Time("list: add string, List<string>", M, () => { var l = new List<string>(); for (int i = 0; i < M; i++) l.Add("a"); return l.Count; });
    Bench.Time("list: add string, closed", M, () => { TextList l = default; for (int i = 0; i < M; i++) AddText(ref l, "a"); return l.count; });
    Bench.Time("list: add string, generic", M, () => { L<string> l = default; for (int i = 0; i < M; i++) ListOps.Add(ref l, "a"); return l.count; });
    Bench.Time("list: 24 bytes each, List<Rec>", M, () => { var l = new List<Rec>(); for (int i = 0; i < M; i++) l.Add(new Rec { a = i }); return l.Count; });
    Bench.Time("list: 24 bytes each, generic in place", M, () => { L<Rec> l = default; for (int i = 0; i < M; i++) ListOps.Add(ref l, new Rec { a = i }); return l.count; });
    Bench.Time("list: 200,000 small lists of 3, List<int>", 200000, () => { long r = 0; for (int i = 0; i < 200000; i++) { var l = new List<int>(3); l.Add(1); l.Add(i); l.Add(3); r += SumList(l); } return r; });
    Bench.Time("list: 200,000 small lists of 3, in place", 200000, () => { long r = 0; for (int i = 0; i < 200000; i++) { IntList l = default; l.items = new int[3]; AddInt(ref l, 1); AddInt(ref l, i); AddInt(ref l, 3); r += SumClosed(ref l); } return r; });
    var big = new List<int>(); IntList bc = default; for (int i = 0; i < M; i++) { big.Add(i); AddInt(ref bc, i); } var box = new IntList[] { bc };
    var rnd = new Random(1); var idx = new List<int>(); IntList ic = default; for (int i = 0; i < 4096; i++) { int k = rnd.Next(4096); idx.Add(k); AddInt(ref ic, k); } var ibox = new[] { ic };
    Bench.Time("list: sum, List<int> by index", M, () => SumList(big));
    Bench.Time("list: sum, for of (no check)", M, () => SumClosed(ref box[0]));
    Bench.Time("list: sum, index with one check", M, () => SumIndexed(ref box[0]));
    Bench.Time("list: sum, Span", M, () => SumSpan(CollectionsMarshal.AsSpan(big)));
    Bench.Time("list: random index, List<int>", 4096 * 200, () => { long r = 0; for (int i = 0; i < 200; i++) r += SumRandomList(big, idx); return r; });
    Bench.Time("list: random index, check of count only", 4096 * 200, () => { long r = 0; for (int i = 0; i < 200; i++) r += SumRandom(ref box[0], ref ibox[0]); return r; });
    Bench.Time("list: random index, check of count and of array", 4096 * 200, () => { long r = 0; for (int i = 0; i < 200; i++) r += SumRandomTwice(ref box[0], ref ibox[0]); return r; });
    TextList tl = default; L<string> gl = default; for (int i = 0; i < 100000; i++) { var s = (i % 1000).ToString(); AddText(ref tl, s); ListOps.Add(ref gl, s); } var tb = new[] { tl }; var gb = new[] { gl };
    Bench.Time("generic: read strings, closed", 100000, () => ReadText(ref tb[0]));
    Bench.Time("generic: read strings, generic runtime", 100000, () => ReadShared(ref gb[0]));
    Bench.Time("generic: count equal strings, closed", 100000, () => CountSameText(ref tb[0], "77"));
    Bench.Time("generic: count equal strings, .NET generic (shared code)", 100000, () => CountSame(ref gb[0], "77"));
  }
}
