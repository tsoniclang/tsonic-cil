using System.Runtime.CompilerServices; using System.Runtime.InteropServices;
struct OptB { public int value; public bool there; } struct OptF { public bool there; public int value; } struct OptI { public int there; public int value; }
struct Bits { public int tag; public int bits; } struct Side { public int tag; public int number; public float real; } [StructLayout(LayoutKind.Explicit)] struct Lap { [FieldOffset(0)] public int tag; [FieldOffset(4)] public int number; [FieldOffset(4)] public float real; }
struct P2 { public long a, b; } struct Q2 { public double x, y; }
struct SideS { public int tag; public P2 p; public Q2 q; } [StructLayout(LayoutKind.Explicit)] struct LapS { [FieldOffset(0)] public int tag; [FieldOffset(8)] public P2 p; [FieldOffset(8)] public Q2 q; }
static class U {
  static OptB FB(int i) { OptB o; if ((i & 7) == 0) { o.there = false; o.value = 0; } else { o.there = true; o.value = i; } return o; }
  static OptF FF(int i) { OptF o; if ((i & 7) == 0) { o.there = false; o.value = 0; } else { o.there = true; o.value = i; } return o; }
  static OptI FI(int i) { OptI o; if ((i & 7) == 0) { o.there = 0; o.value = 0; } else { o.there = 1; o.value = i; } return o; }
  static int? FN(int i) => (i & 7) == 0 ? null : i;
  [MethodImpl(MethodImplOptions.NoInlining)] static OptF CF(int i) => FF(i); [MethodImpl(MethodImplOptions.NoInlining)] static OptI CI(int i) => FI(i); [MethodImpl(MethodImplOptions.NoInlining)] static int? CN(int i) => FN(i);
  static Bits B(int i) { Bits b; if ((i & 1) == 0) { b.tag = 1; b.bits = i; } else { b.tag = 2; b.bits = BitConverter.SingleToInt32Bits(2); } return b; }
  static Side S(int i) { Side b; if ((i & 1) == 0) { b.tag = 1; b.number = i; b.real = 0; } else { b.tag = 2; b.real = 2; b.number = 0; } return b; }
  static Lap L(int i) { Lap b; Unsafe.SkipInit(out b); if ((i & 1) == 0) { b.tag = 1; b.number = i; } else { b.tag = 2; b.real = 2; } return b; }
  static long Use(Bits b) => b.tag == 1 ? b.bits : (long)BitConverter.Int32BitsToSingle(b.bits); static long Use(Side b) => b.tag == 1 ? b.number : (long)b.real; static long Use(Lap b) => b.tag == 1 ? b.number : (long)b.real;
  [MethodImpl(MethodImplOptions.NoInlining)] static Bits BC(int i) => B(i); [MethodImpl(MethodImplOptions.NoInlining)] static Side SC(int i) => S(i); [MethodImpl(MethodImplOptions.NoInlining)] static Lap LC(int i) => L(i);
  static void SS(int i, ref SideS s) { if ((i & 1) == 0) { s.tag = 1; s.p.a = i; s.p.b = 1; } else { s.tag = 2; s.q.x = i; s.q.y = 1; } } static void LS(int i, ref LapS s) { if ((i & 1) == 0) { s.tag = 1; s.p.a = i; s.p.b = 1; } else { s.tag = 2; s.q.x = i; s.q.y = 1; } }
  static void Main() { const int N = 100_000_000;
    Bench.Time("optional: value, bool; inlined", N, () => { long r = 0; for (int i = 0; i < N; i++) { var o = FB(i); if (o.there) r += o.value; } return r; });
    Bench.Time("optional: bool, value; inlined", N, () => { long r = 0; for (int i = 0; i < N; i++) { var o = FF(i); if (o.there) r += o.value; } return r; });
    Bench.Time("optional: int32, value; inlined", N, () => { long r = 0; for (int i = 0; i < N; i++) { var o = FI(i); if (o.there != 0) r += o.value; } return r; });
    Bench.Time("optional: Nullable; inlined", N, () => { long r = 0; for (int i = 0; i < N; i++) { var o = FN(i); if (o.HasValue) r += o.GetValueOrDefault(); } return r; });
    Bench.Time("optional: bool, value; called", N, () => { long r = 0; for (int i = 0; i < N; i++) { var o = CF(i); if (o.there) r += o.value; } return r; });
    Bench.Time("optional: int32, value; called", N, () => { long r = 0; for (int i = 0; i < N; i++) { var o = CI(i); if (o.there != 0) r += o.value; } return r; });
    Bench.Time("optional: Nullable; called", N, () => { long r = 0; for (int i = 0; i < N; i++) { var o = CN(i); if (o.HasValue) r += o.GetValueOrDefault(); } return r; });
    Bench.Time("int32 | float32: one field of bits, inlined", N, () => { long r = 0; for (int i = 0; i < N; i++) r += Use(B(i)); return r; });
    Bench.Time("int32 | float32: own fields, inlined", N, () => { long r = 0; for (int i = 0; i < N; i++) r += Use(S(i)); return r; });
    Bench.Time("int32 | float32: shared bytes, inlined", N, () => { long r = 0; for (int i = 0; i < N; i++) r += Use(L(i)); return r; });
    Bench.Time("int32 | float32: one field of bits, called", N, () => { long r = 0; for (int i = 0; i < N; i++) r += Use(BC(i)); return r; });
    Bench.Time("int32 | float32: own fields, called", N, () => { long r = 0; for (int i = 0; i < N; i++) r += Use(SC(i)); return r; });
    Bench.Time("int32 | float32: shared bytes, called", N, () => { long r = 0; for (int i = 0; i < N; i++) r += Use(LC(i)); return r; });
    var ls = new LapS[4096]; var ss = new SideS[4096];
    Bench.Time("two classes of 16 bytes: shared bytes, array", 4096 * 5000L, () => { double r = 0; for (int k = 0; k < 5000; k++) for (int i = 0; i < 4096; i++) { ref var s = ref ls[i]; LS(i + k, ref s); r += s.tag == 1 ? s.p.a : s.q.x; } return (long)r; });
    Bench.Time("two classes of 16 bytes: own fields, array", 4096 * 5000L, () => { double r = 0; for (int k = 0; k < 5000; k++) for (int i = 0; i < 4096; i++) { ref var s = ref ss[i]; SS(i + k, ref s); r += s.tag == 1 ? s.p.a : s.q.x; } return (long)r; });
  }
}
