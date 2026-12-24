using System.Runtime.CompilerServices; using System.Runtime.InteropServices;
struct Opt { public int value; public bool there; }
[StructLayout(LayoutKind.Explicit)] struct Lap { [FieldOffset(0)] public int number; [FieldOffset(0)] public float real; [FieldOffset(4)] public byte tag; }
struct Side { public int number; public float real; public byte tag; }
[InlineArray(1024)] struct K1 { byte e; } [InlineArray(4096)] struct K4 { byte e; } [InlineArray(16384)] struct K16 { byte e; } [InlineArray(65536)] struct K64 { byte e; } [InlineArray(1100000)] struct M1 { byte e; }
static class P {
  static Opt Find(int i) => (i & 7) == 0 ? default : new Opt { value = i, there = true };
  static int? FindN(int i) => (i & 7) == 0 ? null : i;
  [MethodImpl(MethodImplOptions.NoInlining)] static Opt FindC(int i) => (i & 7) == 0 ? default : new Opt { value = i, there = true };
  static Lap L(int i) { Lap l = default; if ((i & 1) == 0) { l.tag = 1; l.number = i; } else { l.tag = 2; l.real = 2; } return l; } static Side S(int i) { Side l = default; if ((i & 1) == 0) { l.tag = 1; l.number = i; } else { l.tag = 2; l.real = 2; } return l; }
  [MethodImpl(MethodImplOptions.NoInlining)] static void Move<T>(ref T a, ref T b) where T : struct { b = a; }
  static void M<T>(string n, int k) where T : struct { var a = new T[2]; Bench.Time("move " + n, k, () => { for (int i = 0; i < k; i++) Move(ref a[i & 1], ref a[(i + 1) & 1]); return 0; }); }
  [MethodImpl(MethodImplOptions.NoInlining)] static int Big() { Unsafe.SkipInit(out M1 m); Unsafe.As<M1, byte>(ref m) = 3; return Unsafe.As<M1, byte>(ref m); }
  static void Main() { const int N = 100_000_000;
    Bench.Time("optional number, two fields, inlined", N, () => { long r = 0; for (int i = 0; i < N; i++) { var o = Find(i); if (o.there) r += o.value; } return r; });
    Bench.Time("optional number, Nullable of .NET, inlined", N, () => { long r = 0; for (int i = 0; i < N; i++) { var o = FindN(i); if (o.HasValue) r += o.Value; } return r; });
    Bench.Time("optional number, two fields, called", N, () => { long r = 0; for (int i = 0; i < N; i++) { var o = FindC(i); if (o.there) r += o.value; } return r; });
    Bench.Time("union of two numbers, shared bytes, inlined", N, () => { long r = 0; for (int i = 0; i < N; i++) { var o = L(i); r += o.tag == 1 ? o.number : (long)o.real; } return r; });
    Bench.Time("union of two numbers, own fields, inlined", N, () => { long r = 0; for (int i = 0; i < N; i++) { var o = S(i); r += o.tag == 1 ? o.number : (long)o.real; } return r; });
    M<K1>("1 KB", 2_000_000); M<K4>("4 KB", 1_000_000); M<K16>("16 KB", 200_000); M<K64>("64 KB", 50_000);
    Console.WriteLine("1,000,000 bytes in place: " + Big());
  }
}
