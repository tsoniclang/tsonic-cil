using System.Diagnostics; using System.Runtime.CompilerServices; using System.Runtime.InteropServices;
static class B { public static void Run(string n, long ops, Func<long> f) { f(); double best=1e30; long bytes=0; for(int i=0;i<5;i++){ long a=GC.GetAllocatedBytesForCurrentThread(); var s=Stopwatch.StartNew(); f(); double t=s.Elapsed.TotalNanoseconds/ops; bytes=GC.GetAllocatedBytesForCurrentThread()-a; if(t<best)best=t;} Console.WriteLine($"{n,-44} {best,9:F2} ns {(double)bytes/ops,8:F1} B"); } }
struct Bag { public int[] items; public uint count; public int skip;
  [MethodImpl(MethodImplOptions.AggressiveInlining)] public uint Count() => count;
  public int At(uint p) { if (p >= count) Fail(); return Unsafe.Add(ref MemoryMarshal.GetArrayDataReference(items), p); }
  [MethodImpl(MethodImplOptions.NoInlining)] static void Fail() => throw new Exception("index"); }
abstract class Face { public abstract uint Count(ref byte v); public abstract int At(ref byte v, uint p); }
sealed class BagFace : Face { public override uint Count(ref byte v) => Unsafe.As<byte,Bag>(ref v).Count(); public override int At(ref byte v, uint p) => Unsafe.As<byte,Bag>(ref v).At(p); }
class CBag : IReadOnlyList<int> { public int[] items=[]; public int Count => items.Length; public int this[int i] => items[i]; public IEnumerator<int> GetEnumerator(){ foreach (var x in items) yield return x; } System.Collections.IEnumerator System.Collections.IEnumerable.GetEnumerator()=>GetEnumerator(); }
// generator that is stepped in place, closed at break
struct Gen { public uint count, i; public int state; public int closed;
  public int Next(ref int item) { if (state == 2) return 0; if (i >= count) { state = 2; return 0; } item = (int)i; i++; state = 1; return 1; }
  public void Close() { if (state != 2) { state = 2; closed++; } } }
abstract class Seq { public abstract int Next(ref int item); public abstract void Close(); }
sealed class SeqGen : Seq { public Gen g; public override int Next(ref int item) => g.Next(ref item); public override void Close() => g.Close(); }
static class Table { public static readonly Bag bag = new Bag { items = new[]{1,2,3}, count = 3 }; public static readonly int[] small = {4,5,6}; public static ReadOnlySpan<int> Data => [1,2,3,4,5,6,7,8]; }
static class P {
  static IEnumerable<int> It(int n) { try { for (int i=0;i<n;i++) yield return i; } finally { closed++; } } static int closed;
  [MethodImpl(MethodImplOptions.NoInlining)] static long Known(ref Bag b) { long s=0; uint n=b.Count(); for(uint i=0;i<n;i++) s+=b.At(i); return s; }
  [MethodImpl(MethodImplOptions.NoInlining)] static long Faced(ref byte v, Face f) { long s=0; uint n=f.Count(ref v); for(uint i=0;i<n;i++) s+=f.At(ref v,i); return s; }
  [MethodImpl(MethodImplOptions.NoInlining)] static long Net(IReadOnlyList<int> b) { long s=0; int n=b.Count; for(int i=0;i<n;i++) s+=b[i]; return s; }
  [MethodImpl(MethodImplOptions.NoInlining)] static long Each(IEnumerable<int> b) { long s=0; foreach (var x in b) s+=x; return s; }
  static void Main() {
    const int N=1_000_000; var b=new Bag{items=new int[N],count=N}; for(int i=0;i<N;i++) b.items[i]=i; var c=new CBag{items=b.items}; var li=new List<int>(b.items);
    B.Run("own Indexed class, known", N, ()=>Known(ref b));
    B.Run("own Indexed class, as interface value", N, ()=>Faced(ref Unsafe.As<Bag,byte>(ref b), new BagFace()));
    B.Run("C# IReadOnlyList, index", N, ()=>Net(c));
    B.Run("C# IEnumerable, foreach", N, ()=>Each(c));
    B.Run("C# List behind IEnumerable, foreach", N, ()=>Each(li));
    B.Run("generator in place, left at item 5", N, ()=>{ long s=0; for(int r=0;r<N;r++){ var g=new Gen{count=10}; int x=0; while(g.Next(ref x)==1){ s+=x; if(x==5) break; } g.Close(); s+=g.closed; } return s; });
    B.Run("generator as a value, left at item 5", N, ()=>{ long s=0; for(int r=0;r<N;r++){ Seq g=new SeqGen{g=new Gen{count=10}}; int x=0; while(g.Next(ref x)==1){ s+=x; if(x==5) break; } g.Close(); } return s; });
    B.Run("C# iterator, left at item 5", N, ()=>{ long s=0; for(int r=0;r<N;r++) foreach(var x in It(10)){ s+=x; if(x==5) break; } return s; });
    object[] boxed = new object[1000]; for(int i=0;i<1000;i++) boxed[i]= i%2==0 ? i : (object)"x";
    B.Run("Unknown: as text, else as int32", N, ()=>{ long s=0; for(int r=0;r<1000;r++) foreach(var o in boxed){ if(o is string t) s+=t.Length; else if(o is int k) s+=k; } return s; });
    Console.WriteLine(Table.bag.items[1]+Table.small[2]+Table.Data[3]);
  } }
