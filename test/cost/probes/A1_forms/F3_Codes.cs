using System.Runtime.CompilerServices; using System.Runtime.InteropServices;
struct Env { public int k; } sealed class EnvObject { public Env env; }
abstract class Code1 { public abstract int Call(ref byte env, int x); }
sealed class Code1_0 : Code1 { public static readonly Code1_0 It = new(); public override int Call(ref byte env, int x) { ref Env e = ref Unsafe.As<byte, Env>(ref env); return x + e.k; } }
ref struct Fn1 { public ref byte env; public Code1 code; } struct Own1 { public object env; public Code1 code; }
abstract class Code2 { public abstract int Call(ref byte env, int x); }
sealed class Code2_0 : Code2 { public static readonly Code2_0 It = new(); public override int Call(ref byte env, int x) { ref Env e = ref Unsafe.As<byte, Env>(ref env); return x + e.k; } }
sealed class Code2_1 : Code2 { public static readonly Code2_1 It = new(); public override int Call(ref byte env, int x) { ref Env e = ref Unsafe.As<byte, Env>(ref env); return x * e.k; } }
ref struct Fn2 { public ref byte env; public Code2 code; } struct Own2 { public object env; public Code2 code; }
abstract class Code3 { public abstract int Call(ref byte env, int x); }
sealed class Code3_0 : Code3 { public static readonly Code3_0 It = new(); public override int Call(ref byte env, int x) { ref Env e = ref Unsafe.As<byte, Env>(ref env); return x + e.k; } }
sealed class Code3_1 : Code3 { public static readonly Code3_1 It = new(); public override int Call(ref byte env, int x) { ref Env e = ref Unsafe.As<byte, Env>(ref env); return x * e.k; } }
sealed class Code3_2 : Code3 { public static readonly Code3_2 It = new(); public override int Call(ref byte env, int x) { ref Env e = ref Unsafe.As<byte, Env>(ref env); return x ^ e.k; } }
ref struct Fn3 { public ref byte env; public Code3 code; } struct Own3 { public object env; public Code3 code; }
abstract class Code8 { public abstract int Call(ref byte env, int x); }
sealed class Code8_0 : Code8 { public static readonly Code8_0 It = new(); public override int Call(ref byte env, int x) { ref Env e = ref Unsafe.As<byte, Env>(ref env); return x + e.k; } }
sealed class Code8_1 : Code8 { public static readonly Code8_1 It = new(); public override int Call(ref byte env, int x) { ref Env e = ref Unsafe.As<byte, Env>(ref env); return x * e.k; } }
sealed class Code8_2 : Code8 { public static readonly Code8_2 It = new(); public override int Call(ref byte env, int x) { ref Env e = ref Unsafe.As<byte, Env>(ref env); return x ^ e.k; } }
sealed class Code8_3 : Code8 { public static readonly Code8_3 It = new(); public override int Call(ref byte env, int x) { ref Env e = ref Unsafe.As<byte, Env>(ref env); return x - e.k; } }
sealed class Code8_4 : Code8 { public static readonly Code8_4 It = new(); public override int Call(ref byte env, int x) { ref Env e = ref Unsafe.As<byte, Env>(ref env); return x | e.k; } }
sealed class Code8_5 : Code8 { public static readonly Code8_5 It = new(); public override int Call(ref byte env, int x) { ref Env e = ref Unsafe.As<byte, Env>(ref env); return x & e.k; } }
sealed class Code8_6 : Code8 { public static readonly Code8_6 It = new(); public override int Call(ref byte env, int x) { ref Env e = ref Unsafe.As<byte, Env>(ref env); return (x << 1) + e.k; } }
sealed class Code8_7 : Code8 { public static readonly Code8_7 It = new(); public override int Call(ref byte env, int x) { ref Env e = ref Unsafe.As<byte, Env>(ref env); return (x >> 1) + e.k; } }
ref struct Fn8 { public ref byte env; public Code8 code; } struct Own8 { public object env; public Code8 code; }
unsafe static class Codes {
static int P0(ref byte env, int x) => x + Unsafe.As<byte, Env>(ref env).k; static int P1(ref byte env, int x) => x * Unsafe.As<byte, Env>(ref env).k; ref struct FnP { public ref byte env; public delegate*<ref byte, int, int> code; }
[MethodImpl(MethodImplOptions.NoInlining)] static long EachP(FnP f, int n) { long s = 0; for (int i = 0; i < n; i++) s += f.code(ref f.env, i); return s; }
[MethodImpl(MethodImplOptions.NoInlining)] static long EachD(Func<int, int> f, int n) { long s = 0; for (int i = 0; i < n; i++) s += f(i); return s; }
[MethodImpl(MethodImplOptions.NoInlining)] static long Each1(Fn1 f, int n) { long s = 0; for (int i = 0; i < n; i++) s += f.code.Call(ref f.env, i); return s; }
static Code1[] all1 = [Code1_0.It];
[MethodImpl(MethodImplOptions.NoInlining)] static long Each2(Fn2 f, int n) { long s = 0; for (int i = 0; i < n; i++) s += f.code.Call(ref f.env, i); return s; }
static Code2[] all2 = [Code2_0.It, Code2_1.It];
[MethodImpl(MethodImplOptions.NoInlining)] static long Each3(Fn3 f, int n) { long s = 0; for (int i = 0; i < n; i++) s += f.code.Call(ref f.env, i); return s; }
static Code3[] all3 = [Code3_0.It, Code3_1.It, Code3_2.It];
[MethodImpl(MethodImplOptions.NoInlining)] static long Each8(Fn8 f, int n) { long s = 0; for (int i = 0; i < n; i++) s += f.code.Call(ref f.env, i); return s; }
static Code8[] all8 = [Code8_0.It, Code8_1.It, Code8_2.It, Code8_3.It, Code8_4.It, Code8_5.It, Code8_6.It, Code8_7.It];
public static void Run() { const int N = 40_000_000;
Bench.Time("code: pointer, one long run", N, () => { var e = new Env { k = 3 }; FnP f = default; f.env = ref Unsafe.As<Env, byte>(ref e); f.code = &P0; return EachP(f, N); });
Bench.Time("code: pointer, called once each, two bodies in turn", N, () => { var e = new Env { k = 3 }; FnP f = default, g = default; f.env = ref Unsafe.As<Env, byte>(ref e); f.code = &P0; g.env = ref f.env; g.code = &P1; long r = 0; for (int i = 0; i < N; i++) r += EachP((i & 1) == 0 ? f : g, 1); return r; });
Bench.Time("code: delegate, called once each, two bodies in turn", N, () => { int k = 3; Func<int, int> f = x => x + k, g = x => x * k; long r = 0; for (int i = 0; i < N; i++) r += EachD((i & 1) == 0 ? f : g, 1); return r; });
Bench.Time("code: object, 1 bodies of this type, one long run", N, () => { var e = new Env { k = 3 }; Fn1 f = default; f.env = ref Unsafe.As<Env, byte>(ref e); f.code = all1[0]; return Each1(f, N); });
Bench.Time("code: object, 1 bodies, called once each, in turn", N, () => { var e = new Env { k = 3 }; Fn1 f = default; f.env = ref Unsafe.As<Env, byte>(ref e); long r = 0; var a = all1; for (int i = 0; i < N; i++) { f.code = a[(uint)i % 1]; r += Each1(f, 1); } return r; });
Bench.Time("code: object, 2 bodies of this type, one long run", N, () => { var e = new Env { k = 3 }; Fn2 f = default; f.env = ref Unsafe.As<Env, byte>(ref e); f.code = all2[0]; return Each2(f, N); });
Bench.Time("code: object, 2 bodies, called once each, in turn", N, () => { var e = new Env { k = 3 }; Fn2 f = default; f.env = ref Unsafe.As<Env, byte>(ref e); long r = 0; var a = all2; for (int i = 0; i < N; i++) { f.code = a[(uint)i % 2]; r += Each2(f, 1); } return r; });
Bench.Time("code: object, 3 bodies of this type, one long run", N, () => { var e = new Env { k = 3 }; Fn3 f = default; f.env = ref Unsafe.As<Env, byte>(ref e); f.code = all3[0]; return Each3(f, N); });
Bench.Time("code: object, 3 bodies, called once each, in turn", N, () => { var e = new Env { k = 3 }; Fn3 f = default; f.env = ref Unsafe.As<Env, byte>(ref e); long r = 0; var a = all3; for (int i = 0; i < N; i++) { f.code = a[(uint)i % 3]; r += Each3(f, 1); } return r; });
Bench.Time("code: object, 8 bodies of this type, one long run", N, () => { var e = new Env { k = 3 }; Fn8 f = default; f.env = ref Unsafe.As<Env, byte>(ref e); f.code = all8[0]; return Each8(f, N); });
Bench.Time("code: object, 8 bodies, called once each, in turn", N, () => { var e = new Env { k = 3 }; Fn8 f = default; f.env = ref Unsafe.As<Env, byte>(ref e); long r = 0; var a = all8; for (int i = 0; i < N; i++) { f.code = a[(uint)i % 8]; r += Each8(f, 1); } return r; });
} }