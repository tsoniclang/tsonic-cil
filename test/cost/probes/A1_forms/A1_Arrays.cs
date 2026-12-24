using System.Runtime.CompilerServices; using System.Runtime.InteropServices;
static class Arrays {
[InlineArray(2)] struct A2 { int e; }
[MethodImpl(MethodImplOptions.NoInlining)] static A2 Make2(int s) { Unsafe.SkipInit(out A2 a); ref int f = ref Unsafe.As<A2,int>(ref a); for (int i = 0; i < 2; i++) Unsafe.Add(ref f, i) = s + i; return a; }
[MethodImpl(MethodImplOptions.NoInlining)] static int Sum2(ref A2 a) { int s = 0; ref int f = ref Unsafe.As<A2,int>(ref a); for (int i = 0; i < 2; i++) s += Unsafe.Add(ref f, i); return s; }
[MethodImpl(MethodImplOptions.NoInlining)] static int[] HMake2(int s) { var a = new int[2]; for (int i = 0; i < a.Length; i++) a[i] = s + i; return a; }
[MethodImpl(MethodImplOptions.NoInlining)] static int HSum2(int[] a) { int s = 0; for (int i = 0; i < a.Length; i++) s += a[i]; return s; }
[InlineArray(4)] struct A4 { int e; }
[MethodImpl(MethodImplOptions.NoInlining)] static A4 Make4(int s) { Unsafe.SkipInit(out A4 a); ref int f = ref Unsafe.As<A4,int>(ref a); for (int i = 0; i < 4; i++) Unsafe.Add(ref f, i) = s + i; return a; }
[MethodImpl(MethodImplOptions.NoInlining)] static int Sum4(ref A4 a) { int s = 0; ref int f = ref Unsafe.As<A4,int>(ref a); for (int i = 0; i < 4; i++) s += Unsafe.Add(ref f, i); return s; }
[MethodImpl(MethodImplOptions.NoInlining)] static int[] HMake4(int s) { var a = new int[4]; for (int i = 0; i < a.Length; i++) a[i] = s + i; return a; }
[MethodImpl(MethodImplOptions.NoInlining)] static int HSum4(int[] a) { int s = 0; for (int i = 0; i < a.Length; i++) s += a[i]; return s; }
[InlineArray(16)] struct A16 { int e; }
[MethodImpl(MethodImplOptions.NoInlining)] static A16 Make16(int s) { Unsafe.SkipInit(out A16 a); ref int f = ref Unsafe.As<A16,int>(ref a); for (int i = 0; i < 16; i++) Unsafe.Add(ref f, i) = s + i; return a; }
[MethodImpl(MethodImplOptions.NoInlining)] static int Sum16(ref A16 a) { int s = 0; ref int f = ref Unsafe.As<A16,int>(ref a); for (int i = 0; i < 16; i++) s += Unsafe.Add(ref f, i); return s; }
[MethodImpl(MethodImplOptions.NoInlining)] static int[] HMake16(int s) { var a = new int[16]; for (int i = 0; i < a.Length; i++) a[i] = s + i; return a; }
[MethodImpl(MethodImplOptions.NoInlining)] static int HSum16(int[] a) { int s = 0; for (int i = 0; i < a.Length; i++) s += a[i]; return s; }
[InlineArray(64)] struct A64 { int e; }
[MethodImpl(MethodImplOptions.NoInlining)] static A64 Make64(int s) { Unsafe.SkipInit(out A64 a); ref int f = ref Unsafe.As<A64,int>(ref a); for (int i = 0; i < 64; i++) Unsafe.Add(ref f, i) = s + i; return a; }
[MethodImpl(MethodImplOptions.NoInlining)] static int Sum64(ref A64 a) { int s = 0; ref int f = ref Unsafe.As<A64,int>(ref a); for (int i = 0; i < 64; i++) s += Unsafe.Add(ref f, i); return s; }
[MethodImpl(MethodImplOptions.NoInlining)] static int[] HMake64(int s) { var a = new int[64]; for (int i = 0; i < a.Length; i++) a[i] = s + i; return a; }
[MethodImpl(MethodImplOptions.NoInlining)] static int HSum64(int[] a) { int s = 0; for (int i = 0; i < a.Length; i++) s += a[i]; return s; }
[InlineArray(256)] struct A256 { int e; }
[MethodImpl(MethodImplOptions.NoInlining)] static A256 Make256(int s) { Unsafe.SkipInit(out A256 a); ref int f = ref Unsafe.As<A256,int>(ref a); for (int i = 0; i < 256; i++) Unsafe.Add(ref f, i) = s + i; return a; }
[MethodImpl(MethodImplOptions.NoInlining)] static int Sum256(ref A256 a) { int s = 0; ref int f = ref Unsafe.As<A256,int>(ref a); for (int i = 0; i < 256; i++) s += Unsafe.Add(ref f, i); return s; }
[MethodImpl(MethodImplOptions.NoInlining)] static int[] HMake256(int s) { var a = new int[256]; for (int i = 0; i < a.Length; i++) a[i] = s + i; return a; }
[MethodImpl(MethodImplOptions.NoInlining)] static int HSum256(int[] a) { int s = 0; for (int i = 0; i < a.Length; i++) s += a[i]; return s; }
[InlineArray(1024)] struct A1024 { int e; }
[MethodImpl(MethodImplOptions.NoInlining)] static A1024 Make1024(int s) { Unsafe.SkipInit(out A1024 a); ref int f = ref Unsafe.As<A1024,int>(ref a); for (int i = 0; i < 1024; i++) Unsafe.Add(ref f, i) = s + i; return a; }
[MethodImpl(MethodImplOptions.NoInlining)] static int Sum1024(ref A1024 a) { int s = 0; ref int f = ref Unsafe.As<A1024,int>(ref a); for (int i = 0; i < 1024; i++) s += Unsafe.Add(ref f, i); return s; }
[MethodImpl(MethodImplOptions.NoInlining)] static int[] HMake1024(int s) { var a = new int[1024]; for (int i = 0; i < a.Length; i++) a[i] = s + i; return a; }
[MethodImpl(MethodImplOptions.NoInlining)] static int HSum1024(int[] a) { int s = 0; for (int i = 0; i < a.Length; i++) s += a[i]; return s; }
[InlineArray(4096)] struct A4096 { int e; }
[MethodImpl(MethodImplOptions.NoInlining)] static A4096 Make4096(int s) { Unsafe.SkipInit(out A4096 a); ref int f = ref Unsafe.As<A4096,int>(ref a); for (int i = 0; i < 4096; i++) Unsafe.Add(ref f, i) = s + i; return a; }
[MethodImpl(MethodImplOptions.NoInlining)] static int Sum4096(ref A4096 a) { int s = 0; ref int f = ref Unsafe.As<A4096,int>(ref a); for (int i = 0; i < 4096; i++) s += Unsafe.Add(ref f, i); return s; }
[MethodImpl(MethodImplOptions.NoInlining)] static int[] HMake4096(int s) { var a = new int[4096]; for (int i = 0; i < a.Length; i++) a[i] = s + i; return a; }
[MethodImpl(MethodImplOptions.NoInlining)] static int HSum4096(int[] a) { int s = 0; for (int i = 0; i < a.Length; i++) s += a[i]; return s; }
public static void Run() {
Bench.Time("array     2 int32: in place, made in a function and read", 5000000, () => { long r = 0; for (int i = 0; i < 5000000; i++) { var a = Make2(i); r += Sum2(ref a); } return r; });
Bench.Time("array     2 int32: heap", 5000000, () => { long r = 0; for (int i = 0; i < 5000000; i++) { var a = HMake2(i); r += HSum2(a); } return r; });
Bench.Time("array     4 int32: in place, made in a function and read", 2500000, () => { long r = 0; for (int i = 0; i < 2500000; i++) { var a = Make4(i); r += Sum4(ref a); } return r; });
Bench.Time("array     4 int32: heap", 2500000, () => { long r = 0; for (int i = 0; i < 2500000; i++) { var a = HMake4(i); r += HSum4(a); } return r; });
Bench.Time("array    16 int32: in place, made in a function and read", 625000, () => { long r = 0; for (int i = 0; i < 625000; i++) { var a = Make16(i); r += Sum16(ref a); } return r; });
Bench.Time("array    16 int32: heap", 625000, () => { long r = 0; for (int i = 0; i < 625000; i++) { var a = HMake16(i); r += HSum16(a); } return r; });
Bench.Time("array    64 int32: in place, made in a function and read", 156250, () => { long r = 0; for (int i = 0; i < 156250; i++) { var a = Make64(i); r += Sum64(ref a); } return r; });
Bench.Time("array    64 int32: heap", 156250, () => { long r = 0; for (int i = 0; i < 156250; i++) { var a = HMake64(i); r += HSum64(a); } return r; });
Bench.Time("array   256 int32: in place, made in a function and read", 39062, () => { long r = 0; for (int i = 0; i < 39062; i++) { var a = Make256(i); r += Sum256(ref a); } return r; });
Bench.Time("array   256 int32: heap", 39062, () => { long r = 0; for (int i = 0; i < 39062; i++) { var a = HMake256(i); r += HSum256(a); } return r; });
Bench.Time("array  1024 int32: in place, made in a function and read", 9765, () => { long r = 0; for (int i = 0; i < 9765; i++) { var a = Make1024(i); r += Sum1024(ref a); } return r; });
Bench.Time("array  1024 int32: heap", 9765, () => { long r = 0; for (int i = 0; i < 9765; i++) { var a = HMake1024(i); r += HSum1024(a); } return r; });
Bench.Time("array  4096 int32: in place, made in a function and read", 2441, () => { long r = 0; for (int i = 0; i < 2441; i++) { var a = Make4096(i); r += Sum4096(ref a); } return r; });
Bench.Time("array  4096 int32: heap", 2441, () => { long r = 0; for (int i = 0; i < 2441; i++) { var a = HMake4096(i); r += HSum4096(a); } return r; });
} }