using System.Runtime.CompilerServices;
struct Num { public int a; public double b; } struct Txt { public string s; public int n; } struct Lst { public int[] items; public uint count; }
sealed class Obj { public int a; public string s; public Obj(int a, string s) { this.a=a; this.s=s; } }
[InlineArray(3)] struct Three { int e; }
static class CNum { public static readonly Num v = new Num { a=1, b=2 }; }
static class CTxt { public static readonly Txt v = new Txt { s="x", n=3 }; }
static class CArr { public static readonly int[] v = new int[]{4,5,6}; }
static class CTexts { public static readonly string[] v = new string[]{"a","b","c"}; }
static class CLst { public static readonly Lst v = new Lst { items=new int[]{1,2,3}, count=3 }; }
static class CObj { public static readonly Obj v = new Obj(1,"x"); }
static class CBox { public static readonly Obj[] v = new Obj[]{ new Obj(1,"x"), new Obj(2,"y") }; }
static class CThree { public static readonly Three v = Make(); static Three Make() { var t = new Three(); t[0]=1; t[1]=2; t[2]=3; return t; } }
sealed class Cell<T> { public T value; public Cell(T v) { value = v; } }
static class CLstCell { public static readonly Cell<Lst> v = new Cell<Lst>(new Lst { items=new int[]{1,2,3}, count=3 }); }
static class CSplit { public static readonly int[] items = new int[]{1,2,3}; public const uint count = 3; }
sealed class Pt { public int a, b; public Pt(int a, int b) { this.a=a; this.b=b; } }
static class DStr { public static readonly string v = "abc"; }
static class DPt { public static readonly Pt v = new Pt(1,2); }
static class DTwo { public static readonly int[] v = new int[]{4,5,6}; public static readonly string s = "q"; }
static class Late { public static Lst v; public static string[] t; }
static class P { [MethodImpl(MethodImplOptions.NoInlining)] static void Fill() { Late.v = new Lst { items=new int[]{1,2,3}, count=3 }; Late.t = new[]{"a","b"}; }
 [MethodImpl(MethodImplOptions.NoInlining)] static int A(int i) => CLst.v.items[i]; [MethodImpl(MethodImplOptions.NoInlining)] static int B(int i) => Late.v.items[i];
 static void Time(string n, Func<int> f) { double b=1e30; for(int r=0;r<6;r++){ var s=System.Diagnostics.Stopwatch.StartNew(); f(); b=Math.Min(b,s.Elapsed.TotalNanoseconds/1e7); } Console.WriteLine($"{n} {b:F2} ns"); }
 static void Main() { var t = CThree.v; Fill(); Console.WriteLine(DStr.v.Length+DPt.v.a+DTwo.v[0]+DTwo.s.Length+Late.t.Length); Time("static constructor", ()=>{int x=0; for(int i=0;i<10_000_000;i++) x+=A(i%3); return x;}); Time("filled before main", ()=>{int x=0; for(int i=0;i<10_000_000;i++) x+=B(i%3); return x;}); Console.WriteLine(CNum.v.a+CTxt.v.n+CArr.v[1]+CTexts.v.Length+CLst.v.items[1]+CObj.v.a+CBox.v[1].a+t[1]+CLstCell.v.value.items[0]+CSplit.items[1]); } }
