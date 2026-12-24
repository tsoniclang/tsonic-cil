using System.Runtime.CompilerServices; using System.Runtime.InteropServices;
class Raw { public byte data; }
// a loan that can be stored in an object: the object and the distance of the place in it
struct Kept { public object owner; public nint at; }
class Cell<T> { public T value; }
unsafe static class Functions {
  ref struct FnLoan { public ref byte env; public delegate*<ref byte, int, int> code; }
  struct FnOwned { public object env; public delegate*<ref byte, int, int> code; }
  abstract class FnObject { public abstract int Call(int x); }
  sealed class AddObject : FnObject { public int k; public override int Call(int x) => x + k; }
  sealed class MulObject : FnObject { public int k; public override int Call(int x) => x * k; }
  struct AddEnv { public int k; } sealed class EnvBox { public AddEnv env; }
  static int AddCode(ref byte env, int x) => x + Unsafe.As<byte, AddEnv>(ref env).k;
  static int MulCode(ref byte env, int x) => x * Unsafe.As<byte, AddEnv>(ref env).k;
  [MethodImpl(MethodImplOptions.NoInlining)] static long Each(FnLoan f, int n) { long s = 0; for (int i = 0; i < n; i++) s += f.code(ref f.env, i); return s; }
  [MethodImpl(MethodImplOptions.NoInlining)] static long EachD(Func<int, int> f, int n) { long s = 0; for (int i = 0; i < n; i++) s += f(i); return s; }
  [MethodImpl(MethodImplOptions.NoInlining)] static long EachO(FnObject f, int n) { long s = 0; for (int i = 0; i < n; i++) s += f.Call(i); return s; }
  [MethodImpl(MethodImplOptions.NoInlining)] static long EachKnown(ref AddEnv e, int n) { long s = 0; for (int i = 0; i < n; i++) s += i + e.k; return s; }
  [MethodImpl(MethodImplOptions.AggressiveInlining)] static ref T Open<T>(Kept k) => ref Unsafe.As<byte, T>(ref Unsafe.AddByteOffset(ref Unsafe.As<Raw>(k.owner).data, k.at));
  [MethodImpl(MethodImplOptions.AggressiveInlining)] static Kept Keep<T>(object o, ref T place) => new Kept { owner = o, at = Unsafe.ByteOffset(ref Unsafe.As<Raw>(o).data, ref Unsafe.As<T, byte>(ref place)) };
  struct Pixel { public int red, green; } sealed class ReadRed { public Kept pixel; } sealed class Display { public Pixel pixel; public int Red() => pixel.red; }
  static int ReadRedCode(ref byte env, int x) => Open<Pixel>(Unsafe.As<byte, ReadRedEnv>(ref env).pixel).red + x; struct ReadRedEnv { public Kept pixel; } sealed class ReadRedBox { public ReadRedEnv env; }
  [MethodImpl(MethodImplOptions.NoInlining)] static FnOwned Reader(Kept pixel) { var b = new ReadRedBox(); b.env.pixel = pixel; return new FnOwned { env = b, code = &ReadRedCode }; }
  [MethodImpl(MethodImplOptions.NoInlining)] static Func<int, int> ReaderD(Display d) => x => d.pixel.red + x;
  static FnLoan Lend(ref FnOwned f) { FnLoan l = default; l.env = ref Unsafe.As<Raw>(f.env).data; l.code = f.code; return l; }
  public static void Run() {
    const int N = 50_000_000;
    Bench.Time("function: lent, environment in the frame, code pointer", N, () => { var e = new AddEnv { k = 3 }; FnLoan f = default; f.env = ref Unsafe.As<AddEnv, byte>(ref e); f.code = &AddCode; return Each(f, N); });
    Bench.Time("function: delegate", N, () => { int k = 3; return EachD(x => x + k, N); });
    Bench.Time("function: object with a virtual method", N, () => EachO(new AddObject { k = 3 }, N) + EachO(new MulObject { k = 3 }, 1));
    Bench.Time("function: body known, no call", N, () => { var e = new AddEnv { k = 3 }; return EachKnown(ref e, N); });
    Bench.Time("function: make and call once, frame", N, () => { long r = 0; for (int i = 0; i < N; i++) { var e = new AddEnv { k = i }; FnLoan f = default; f.env = ref Unsafe.As<AddEnv, byte>(ref e); f.code = &AddCode; r += Each(f, 1); } return r; });
    Bench.Time("function: make and call once, delegate", N / 5, () => { long r = 0; for (int i = 0; i < N / 5; i++) { int k = i; r += EachD(x => x + k, 1); } return r; });
    Bench.Time("function: owned: make and call once, ours", N / 5, () => { long r = 0; for (int i = 0; i < N / 5; i++) { var b = new EnvBox(); b.env.k = i; var f = new FnOwned { env = b, code = &AddCode }; r += Each(Lend(ref f), 1); } return r; });
    Bench.Time("kept: closure with a loan leaves its function, ours", N / 5, () => { var c = new Cell<Pixel>(); c.value.red = 2; long r = 0; for (int i = 0; i < N / 5; i++) { var f = Reader(Keep(c, ref c.value)); r += Each(Lend(ref f), 1); } return r; });
    Bench.Time("kept: closure that leaves its function, C#", N / 5, () => { var c = new Display(); c.pixel.red = 2; long r = 0; for (int i = 0; i < N / 5; i++) { var f = ReaderD(c); r += EachD(f, 1); } return r; });
    // the collector moves objects while kept loans exist
    var cells = new Cell<Pixel>[1000]; var kept = new Kept[1000]; for (int i = 0; i < 1000; i++) { cells[i] = new Cell<Pixel>(); kept[i] = Keep(cells[i], ref cells[i].value.green); for (int j = 0; j < 20; j++) GC.KeepAlive(new byte[100]); }
    for (int g = 0; g < 20; g++) { GC.Collect(g % 3, GCCollectionMode.Forced, true, true); for (int i = 0; i < 1000; i++) Open<int>(kept[i]) += i; } bool ok = true; for (int i = 0; i < 1000; i++) ok &= cells[i].value.green == 20 * i && cells[i].value.red == 0; Console.WriteLine("kept: right after 20 compacting collections: " + ok);
  }
}
