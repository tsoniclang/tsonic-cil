using System.Runtime.CompilerServices; using System.Runtime.InteropServices;
struct Node { public int id; public Node[] kids; public uint count; }   // hook first, then the elements, the last one first
struct Todo { public Node[] block; public uint left; }
static class P {
  static long trace; static int hooks; static int failAt = -1; [MethodImpl(MethodImplOptions.NoInlining)] static void Hook(ref Node n) { hooks++; trace = trace * 31 + n.id; }
  static void Recursive(ref Node n) { Hook(ref n); for (uint i = n.count; i > 0; i--) Recursive(ref n.kids[i - 1]); }
  [InlineArray(8)] struct Few { Todo e; }
  static void Loop(ref Node first) {
    Few few = default; Todo[] more = null; int depth = 0; ref Node n = ref first;
    while (true) {
      Hook(ref n);
      if (n.count > 0) { var t = new Todo { block = n.kids, left = n.count }; Push(ref few, ref more, depth++, t); }
      while (true) { if (depth == 0) return; ref Todo top = ref At(ref few, more, depth - 1); uint i = --top.left; var b = top.block; if (i == 0) { top = default; depth--; } n = ref b[i]; break; }
    } }
  [MethodImpl(MethodImplOptions.AggressiveInlining)] static ref Todo At(ref Few few, Todo[] more, int d) { if (d < 8) return ref few[d]; return ref more[d - 8]; }
  [MethodImpl(MethodImplOptions.AggressiveInlining)] static void Push(ref Few few, ref Todo[] more, int d, Todo t) { if (d < 8) few[d] = t; else { if (more == null) more = new Todo[16]; else if (d - 8 == more.Length) Array.Resize(ref more, more.Length * 2); more[d - 8] = t; } }
  static Node Chain(int n) { var x = new Node { id = n }; for (int i = n - 1; i >= 0; i--) x = new Node { id = i, kids = new[] { x }, count = 1 }; return x; }
  static int next; static Node Tree(int d) { var x = new Node { id = next++ }; if (d > 0) { x.kids = new[] { Tree(d - 1), Tree(d - 1) }; x.count = 2; } return x; }
  // a chain with a second child, so that work is left after each deep child
  static Node Comb(int n) { var x = new Node { id = n }; for (int i = n - 1; i >= 0; i--) x = new Node { id = i, kids = new[] { new Node { id = -i }, x }, count = 2 }; return x; }
  static void Main(string[] a) {
    long T(Action f) { trace = 7; hooks = 0; f(); return trace; }
    var t = Tree(19); var c = Chain(2000); var k = Comb(2000); Console.WriteLine("same order: " + (T(() => Recursive(ref t)) == T(() => Loop(ref t)) && T(() => Recursive(ref c)) == T(() => Loop(ref c)) && T(() => Recursive(ref k)) == T(() => Loop(ref k))));
    int nodes = 1 << 20; Bench.Time("tree of 1,048,575: recursive", nodes, () => { Recursive(ref t); return hooks; }); Bench.Time("tree of 1,048,575: loop", nodes, () => { Loop(ref t); return hooks; });
    var small = new Node { id = 1, kids = new[] { new Node { id = 2 }, new Node { id = 3 } }, count = 2 }; Bench.Time("3 nodes, for each node: recursive", 30_000_000, () => { for (int i = 0; i < 10_000_000; i++) Recursive(ref small); return hooks; }); Bench.Time("3 nodes, for each node: loop", 30_000_000, () => { for (int i = 0; i < 10_000_000; i++) Loop(ref small); return hooks; });
    var big = Chain(1_000_000); var comb = Comb(1_000_000); Bench.Time("chain of 1,000,000: loop", 1_000_000, () => { Loop(ref big); return hooks; }); Bench.Time("comb of 1,000,000: loop", 2_000_000, () => { Loop(ref comb); return hooks; });
    if (a.Length > 0) { Console.WriteLine("chain of 1,000,000, recursive:"); Recursive(ref big); Console.WriteLine("ended"); } } }
