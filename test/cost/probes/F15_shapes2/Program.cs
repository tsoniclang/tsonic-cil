using System.Diagnostics; using System.Runtime.CompilerServices; using System.Runtime.InteropServices;
unsafe static class P {
  static void Time(string name, long n, Func<long> f) {
    f(); long best = long.MaxValue, r = 0, a0 = 0;
    for (int i = 0; i < 5; i++) { long a = GC.GetAllocatedBytesForCurrentThread(); var t = Stopwatch.GetTimestamp(); r = f(); var e = Stopwatch.GetTimestamp() - t; a0 = GC.GetAllocatedBytesForCurrentThread() - a; best = Math.Min(best, e); }
    Console.WriteLine($"{name,-52} {best * 1e9 / Stopwatch.Frequency / n,7:F2} ns/op {a0 * 1.0 / n,6:F1} B/op  ({r})");
  }
  const int N = 20_000_000;
  // interface values
  interface IShape { long Area(int k); }
  sealed class SquareC : IShape { public long a; public long Area(int k) => a * k; }
  sealed class RoundC : IShape { public long a; public long Area(int k) => a + k; }
  struct Square : IShape { public long a; public long Area(int k) => a * k; }
  struct Round : IShape { public long a; public long Area(int k) => a + k; }
  static long SquareSlot(ref byte self, int k) => Unsafe.As<byte, Square>(ref self).Area(k);
  static long RoundSlot(ref byte self, int k) => Unsafe.As<byte, Round>(ref self).Area(k);
  struct Slots { public delegate*<ref byte, int, long> area; }
  static readonly Slots* squareSlots, roundSlots;
  static P() { squareSlots = (Slots*)NativeMemory.Alloc((nuint)sizeof(Slots)); squareSlots->area = &SquareSlot; roundSlots = (Slots*)NativeMemory.Alloc((nuint)sizeof(Slots)); roundSlots->area = &RoundSlot; }
  ref struct Shape { public ref byte self; public Slots* slots; }
  [MethodImpl(MethodImplOptions.NoInlining)] static long UseFat(Shape s, int k) => s.slots->area(ref s.self, k);
  [MethodImpl(MethodImplOptions.NoInlining)] static long UseObj(IShape s, int k) => s.Area(k);
  // state machine as a value inside one heap object against the runtime's async
  sealed class Task1 { public int state, n, result; public void Step() { switch (state) { case 0: result = n / 2; state = 1; return; case 1: result += 1; state = 2; return; } } }
  // generator: a value with a state, stepped in place
  struct Count { public uint i, limit; public int state; public uint current; public bool Next() { if (state == 0) { i = 0; state = 1; } else i++; if (i < limit) { current = i; return true; } state = 2; return false; } }
  static IEnumerable<uint> CountIt(uint limit) { for (uint i = 0; i < limit; i++) yield return i; }
  // checked access with a proven index
  [MethodImpl(MethodImplOptions.NoInlining)] static int SumChecked(int[] a, int rounds) { int s = 0; for (int r = 0; r < rounds; r++) for (int i = 0; i < 128; i++) s += a[i]; return s; }
  [MethodImpl(MethodImplOptions.NoInlining)] static int SumProven(int[] a, int rounds) { int s = 0; ref int first = ref MemoryMarshal.GetArrayDataReference(a); for (int r = 0; r < rounds; r++) for (uint i = 0; i < 128; i++) s += Unsafe.Add(ref first, i); return s; }
  // errors: throw and catch
  [MethodImpl(MethodImplOptions.NoInlining)] static int Fails(int x) => throw new Exception("no");
  // conversion that must fail when out of range; checked arithmetic
  static int ToInt(double d) => d >= -2147483648.0 && d < 2147483648.0 ? (int)d : throw new Exception("range");
  // growable list: value elements, by reference
  struct Rec { public long a, b, c; }
  static void Main() {
    var sq = new Square { a = 3 }; var ro = new Round { a = 3 }; var sqc = new SquareC { a = 3 }; var roc = new RoundC { a = 3 };
    Time("interface: reference + slot table", N, () => { var q = new Square { a = 3 }; var o = new Round { a = 3 }; Shape s = default, t = default; s.self = ref Unsafe.As<Square, byte>(ref q); s.slots = squareSlots; t.self = ref Unsafe.As<Round, byte>(ref o); t.slots = roundSlots; long r = 0; for (int i = 0; i < N; i++) r += UseFat((i & 1) == 0 ? s : t, i); return r; });
    Time("interface: .NET objects", N, () => { long r = 0; for (int i = 0; i < N; i++) r += UseObj((i & 1) == 0 ? sqc : roc, i); return r; });
    Time("interface: boxing at each call", N, () => { long r = 0; for (int i = 0; i < N; i++) r += UseObj((i & 1) == 0 ? sq : ro, i); return r; });
    Time("task: own state machine", 2_000_000, () => { long r = 0; for (int i = 0; i < 2_000_000; i++) { var t = new Task1 { n = i }; t.Step(); t.Step(); r += t.result; } return r; });
    Time("sequence: own state machine", N, () => { long r = 0; var c = new Count { limit = N }; while (c.Next()) r += c.current; return r; });
    Time("sequence: .NET iterator", N, () => { long r = 0; foreach (var x in CountIt(N)) r += x; return r; });
    var arr = new int[128];
    Time("array 128: checked", 128 * 100000, () => SumChecked(arr, 100000)); Time("array 128: proven index", 128 * 100000, () => SumProven(arr, 100000));
    Time("throw and catch", 20000, () => { long r = 0; for (int i = 0; i < 20000; i++) try { Fails(i); } catch { r++; } return r; });
    Time("float to int with range test", N, () => { long r = 0; for (int i = 0; i < N; i++) r += ToInt(i * 0.5); return r; });
    Time("checked int add", N, () => { int r = 0; for (int i = 0; i < N; i++) r = checked((r & 0xffff) + i); return r; });
    Time("list of 24-byte values: append", 4_000_000, () => { var l = new List<Rec>(); for (int i = 0; i < 4_000_000; i++) l.Add(new Rec { a = i }); return l.Count; });
  }
}
