using System.Runtime.CompilerServices;
// the body runs in the frame. An object is made only when it has to wait. Then it gets the places that live on.
abstract class Wait { public Wait waiter; public Exception error; public int state; public bool done; public abstract void Resume(); public void Settle() { done = true; var w = waiter; if (w != null) { waiter = null; w.Resume(); } } }
abstract class Wait<T> : Wait { public T result; }
sealed class Hand : Wait<int> { public static Hand last; public override void Resume() {} public void Open(int v) { result = v; Settle(); } }
sealed class LeafWait : Wait<int> { public int n; public Hand gate; public override void Resume() { Wait<int> none = null; if (Late.Leaf(this, 0, false, out int r, ref none)) { result = r; Settle(); } } }
sealed class MidWait : Wait<int> { public Wait<int> child; public override void Resume() { Wait<int> none = null; if (Late.Mid(this, 0, false, out int r, ref none)) { result = r; Settle(); } } }
static class Late {
  // true: ended, the result is there. false: waits, `self` is the object
  public static bool Leaf(LeafWait f, int n, bool wait, out int result, ref Wait<int> self) {
    Hand g;
    if (f != null) { n = f.n; g = f.gate; f.gate = null; goto ready; }
    if (!wait) { result = n; return true; }
    g = new Hand(); Hand.last = g;
    if (!g.done) { f = new LeafWait { n = n, gate = g }; g.waiter = f; self = f; result = 0; return false; }
    ready: result = n + g.result; return true;
  }
  public static bool Mid(MidWait f, int n, bool wait, out int result, ref Wait<int> self) {
    int v; Wait<int> c = null;
    if (f != null) { v = f.child.result; f.child = null; goto ready; }
    if (!Leaf(null, n, wait, out v, ref c)) { f = new MidWait { child = c }; c.waiter = f; self = f; result = 0; return false; }
    ready: result = v + 1; return true;
  }
  public static void Run() { const int N = 2_000_000;
    Bench.Time("task: ready at once, object only at a wait", N, () => { long r = 0; for (int i = 0; i < N; i++) { Wait<int> t = null; if (!Mid(null, i, false, out int v, ref t)) throw new Exception(); r += v; } return r; });
    Bench.Time("task: one wait, object only at a wait", N, () => { long r = 0; for (int i = 0; i < N; i++) { Wait<int> t = null; if (Mid(null, i, true, out int v, ref t)) throw new Exception(); Hand.last.Open(1); r += t.result; } return r; });
  }
}
