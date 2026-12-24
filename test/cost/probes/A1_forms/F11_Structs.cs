using System.Runtime.CompilerServices; using System.Runtime.InteropServices;
struct S16 { public long a, b; } struct S24 { public long a, b, c; } struct S32 { public long a, b, c, d; } struct S64 { public long a, b, c, d, e, f, g, h; }
class S24Object { public long a, b, c; }
static class Structs {
  [MethodImpl(MethodImplOptions.NoInlining)] static long V16(S16 s) => s.a + s.b; [MethodImpl(MethodImplOptions.NoInlining)] static long R16(ref S16 s) => s.a + s.b;
  [MethodImpl(MethodImplOptions.NoInlining)] static long V24(S24 s) => s.a + s.c; [MethodImpl(MethodImplOptions.NoInlining)] static long R24(ref S24 s) => s.a + s.c;
  [MethodImpl(MethodImplOptions.NoInlining)] static long V64(S64 s) => s.a + s.h; [MethodImpl(MethodImplOptions.NoInlining)] static long R64(ref S64 s) => s.a + s.h;
  [MethodImpl(MethodImplOptions.NoInlining)] static S24 M24(long i) { S24 s; s.a = i; s.b = 1; s.c = 2; return s; } [MethodImpl(MethodImplOptions.NoInlining)] static void A24(long i, ref S24 s) { s.a = i; s.b = 1; s.c = 2; }
  [MethodImpl(MethodImplOptions.NoInlining)] static S24Object H24(long i) => new S24Object { a = i, b = 1, c = 2 };
  [MethodImpl(MethodImplOptions.NoInlining)] static S64 M64(long i) { S64 s = default; s.a = i; s.h = 2; return s; } [MethodImpl(MethodImplOptions.NoInlining)] static void A64(long i, ref S64 s) { s = default; s.a = i; s.h = 2; }
  static S24 Move(S24 s) => s; 
  public static void Run() { const int N = 40_000_000;
    var a = new S16 { a = 1, b = 2 }; var b = new S24 { a = 1, c = 2 }; var c = new S64 { a = 1, h = 2 }; var arr = new[] { b, b }; var a16 = new[] { a, a }; var a64 = new[] { c, c };
    Bench.Time("struct: 16 bytes read from memory, by value", N, () => { long r = 0; for (int i = 0; i < N; i++) r += V16(a16[i & 1]); return r; });
    Bench.Time("struct: 16 bytes, by reference", N, () => { long r = 0; for (int i = 0; i < N; i++) r += R16(ref a16[i & 1]); return r; });
    Bench.Time("struct: 24 bytes, by value", N, () => { long r = 0; for (int i = 0; i < N; i++) r += V24(arr[i & 1]); return r; });
    Bench.Time("struct: 24 bytes, by reference", N, () => { long r = 0; for (int i = 0; i < N; i++) r += R24(ref arr[i & 1]); return r; });
    Bench.Time("struct: 64 bytes, by value", N, () => { long r = 0; for (int i = 0; i < N; i++) r += V64(a64[i & 1]); return r; });
    Bench.Time("struct: 64 bytes, by reference", N, () => { long r = 0; for (int i = 0; i < N; i++) r += R64(ref a64[i & 1]); return r; });
    Bench.Time("struct: 24 bytes returned as .NET returns it", N, () => { long r = 0; for (int i = 0; i < N; i++) { var s = M24(i); r += s.a + s.c; } return r; });
    Bench.Time("struct: 24 bytes returned by address", N, () => { long r = 0; S24 s = default; for (int i = 0; i < N; i++) { A24(i, ref s); r += s.a + s.c; } return r; });
    Bench.Time("struct: 24 bytes as an object", N, () => { long r = 0; for (int i = 0; i < N; i++) { var s = H24(i); r += s.a + s.c; } return r; });
    Bench.Time("struct: 64 bytes returned as .NET returns it", N, () => { long r = 0; for (int i = 0; i < N; i++) { var s = M64(i); r += s.a + s.h; } return r; });
    Bench.Time("struct: 64 bytes returned by address", N, () => { long r = 0; S64 s = default; for (int i = 0; i < N; i++) { A64(i, ref s); r += s.a + s.h; } return r; });
  }
}
