using System.Diagnostics; using System.Runtime.CompilerServices; using System.Runtime.InteropServices; using System.Threading;
unsafe static class P {
  static void Time(string name, long n, Func<long> f) {
    f(); long best = long.MaxValue, r = 0, a0 = 0;
    for (int i = 0; i < 5; i++) { long a = GC.GetAllocatedBytesForCurrentThread(); var t = Stopwatch.GetTimestamp(); r = f(); var e = Stopwatch.GetTimestamp() - t; a0 = GC.GetAllocatedBytesForCurrentThread() - a; best = Math.Min(best, e); }
    Console.WriteLine($"{name,-46} {best * 1e9 / Stopwatch.Frequency / n,7:F2} ns/op {a0 * 1.0 / n,6:F1} B/op  ({r})");
  }
  const int N = 20_000_000;

  // --- a function value that borrows: { reference to the captured data, code pointer }
  ref struct Call1 { public ref byte env; public delegate*<ref byte, int, void> code; }
  struct SumEnv { public int pad; }
  ref struct Env { public ref int sum; }
  static void AddCode(ref byte env, int n) => Unsafe.As<byte, int>(ref env) += n;
  [MethodImpl(MethodImplOptions.NoInlining)] static void EachPtr(int limit, Call1 visit) { for (int i = 0; i < limit; i++) visit.code(ref visit.env, i); }
  [MethodImpl(MethodImplOptions.NoInlining)] static void EachDel(int limit, Action<int> visit) { for (int i = 0; i < limit; i++) visit(i); }
  interface IVisit { void Go(int n); }
  ref struct SumVisit : IVisit { public ref int sum; public void Go(int n) => sum += n; }
  [MethodImpl(MethodImplOptions.NoInlining)] static void EachGen<T>(int limit, ref T visit) where T : IVisit, allows ref struct { for (int i = 0; i < limit; i++) visit.Go(i); }

  // --- unions: number arms share their bytes, references share one field
  [StructLayout(LayoutKind.Explicit)] struct Bits { [FieldOffset(0)] public double f; [FieldOffset(0)] public long i; [FieldOffset(0)] public int a; [FieldOffset(4)] public int b; }
  struct U1 { public byte tag; public Bits bits; public object obj; }
  struct U2 { public byte tag; public double f; public long i; public int a, b; public object obj; public object obj2; }
  abstract class UB {} sealed class UF : UB { public double f; } sealed class UI : UB { public long i; } sealed class UP : UB { public int a, b; }
  static double SumU1(U1[] v) { double s = 0; for (int i = 0; i < v.Length; i++) { ref U1 u = ref v[i]; s += u.tag == 0 ? u.bits.f : u.tag == 1 ? u.bits.i : u.bits.a + u.bits.b; } return s; }
  static double SumU2(U2[] v) { double s = 0; for (int i = 0; i < v.Length; i++) { ref U2 u = ref v[i]; s += u.tag == 0 ? u.f : u.tag == 1 ? u.i : u.a + u.b; } return s; }
  static double SumUB(UB[] v) { double s = 0; for (int i = 0; i < v.Length; i++) { var u = v[i]; s += u is UF x ? x.f : u is UI y ? y.i : ((UP)u).a + ((UP)u).b; } return s; }

  // --- release on every way out
  struct Stats { public int open; }
  ref struct Session { public ref Stats stats; }
  static void Close(ref Session s) => s.stats.open--;
  [MethodImpl(MethodImplOptions.NoInlining)] static int Work(int x) { if (x == -5) throw new Exception(); return x + 1; }
  [MethodImpl(MethodImplOptions.NoInlining)] static int WithFinally(ref Stats st, int x) { Session s = default; s.stats = ref st; st.open++; try { return Work(x); } finally { Close(ref s); } }
  [MethodImpl(MethodImplOptions.NoInlining)] static int WithFault(ref Stats st, int x) { Session s = default; s.stats = ref st; st.open++; int r; try { r = Work(x); } catch { Close(ref s); throw; } Close(ref s); return r; }
  [MethodImpl(MethodImplOptions.NoInlining)] static int WithNothing(ref Stats st, int x) { st.open++; int r = Work(x); st.open--; return r; }

  // --- Shared<T>
  sealed class SharedBox { public int value; public long strong; }
  static void Retain(SharedBox b) => b.strong++;
  static void Release(SharedBox b) { if (--b.strong == 0) b.value = 0; }
  static void RetainA(SharedBox b) => Interlocked.Increment(ref b.strong);
  static void ReleaseA(SharedBox b) { if (Interlocked.Decrement(ref b.strong) == 0) b.value = 0; }

  // --- FixedArray<int32, N>
  [InlineArray(128)] struct Inline128 { int first; }
  [MethodImpl(MethodImplOptions.NoInlining)] static int SumInline(ref Inline128 a) { int s = 0; for (uint i = 0; i < 128; i++) s += Unsafe.Add(ref Unsafe.As<Inline128, int>(ref a), i); return s; }
  [MethodImpl(MethodImplOptions.NoInlining)] static int SumHeap(int[] a) { int s = 0; for (uint i = 0; i < 128; i++) s += Unsafe.Add(ref MemoryMarshal.GetArrayDataReference(a), i); return s; }
  [MethodImpl(MethodImplOptions.NoInlining)] static Inline128 MakeInline(int x) { Inline128 a = default; Unsafe.As<Inline128, int>(ref a) = x; return a; }
  [MethodImpl(MethodImplOptions.NoInlining)] static int[] MakeHeap(int x) { var a = new int[128]; a[0] = x; return a; }

  static void Main() {
    Console.WriteLine($"native aot: {!RuntimeFeature.IsDynamicCodeSupported}");
    Time("closure: code pointer + borrowed data", N, () => { int sum = 0; Call1 c = default; c.env = ref Unsafe.As<int, byte>(ref sum); c.code = &AddCode; EachPtr(N, c); return sum; });
    Time("closure: generic over the closure", N, () => { int sum = 0; SumVisit v = default; v.sum = ref sum; EachGen(N, ref v); return sum; });
    Time("closure: delegate", N, () => { int sum = 0; EachDel(N, n => sum += n); return sum; });
    const int M = 1_000_000; var u1 = new U1[M]; var u2 = new U2[M]; var ub = new UB[M];
    for (int i = 0; i < M; i++) { int t = (int)((uint)i * 2654435761u >> 8) % 3; u1[i].tag = u2[i].tag = (byte)t; if (t == 0) { u1[i].bits.f = u2[i].f = i; ub[i] = new UF { f = i }; } else if (t == 1) { u1[i].bits.i = u2[i].i = i; ub[i] = new UI { i = i }; } else { u1[i].bits.a = u2[i].a = i; u1[i].bits.b = u2[i].b = 1; ub[i] = new UP { a = i, b = 1 }; } }
    Console.WriteLine($"union sizes: shared bytes {Unsafe.SizeOf<U1>()}, separate fields {Unsafe.SizeOf<U2>()}, class 24 + 8");
    Time("union: shared bytes", M, () => (long)SumU1(u1)); Time("union: separate fields", M, () => (long)SumU2(u2)); Time("union: classes", M, () => (long)SumUB(ub));
    Time("release: none needed", N, () => { Stats s = default; long r = 0; for (int i = 0; i < N; i++) r += WithNothing(ref s, i); return r + s.open; });
    Time("release: try/finally", N, () => { Stats s = default; long r = 0; for (int i = 0; i < N; i++) r += WithFinally(ref s, i); return r + s.open; });
    Time("release: on the path + on failure", N, () => { Stats s = default; long r = 0; for (int i = 0; i < N; i++) r += WithFault(ref s, i); return r + s.open; });
    var box = new SharedBox { value = 1, strong = 1 };
    Time("Shared copy+drop: plain count", N, () => { for (int i = 0; i < N; i++) { Retain(box); Release(box); } return box.strong; });
    Time("Shared copy+drop: atomic count", N, () => { for (int i = 0; i < N; i++) { RetainA(box); ReleaseA(box); } return box.strong; });
    const int K = 1_000_000;
    Time("FixedArray 128: inline, make and sum", K, () => { long r = 0; for (int i = 0; i < K; i++) { var a = MakeInline(i); r += SumInline(ref a); } return r; });
    Time("FixedArray 128: heap, make and sum", K, () => { long r = 0; for (int i = 0; i < K; i++) { var a = MakeHeap(i); r += SumHeap(a); } return r; });
  }
}
