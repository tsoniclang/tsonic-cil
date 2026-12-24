using System.Runtime.CompilerServices;
// own tasks: one object for the state and the task
abstract class Job { public Job waiter; public bool done; public Exception error; public abstract void Step(); public void End() { done = true; var w = waiter; if (w != null) { waiter = null; w.Step(); } } }
abstract class Job<T> : Job { public T result; }
sealed class Gate : Job<int> { public static Gate last; public override void Step() {} public void Open(int v) { result = v; End(); } }
sealed class LeafJob : Job<int> { public int n, state; public bool wait; Gate g;
  public override void Step() { switch (state) { case 0: if (!wait) { result = n; End(); return; } g = new Gate(); Gate.last = g; state = 1; g.waiter = this; return; case 1: result = n + g.result; g = null; End(); return; } } }
sealed class MidJob : Job<int> { public int n, state; public bool wait; LeafJob c;
  public override void Step() { switch (state) { case 0: c = new LeafJob { n = n, wait = wait }; c.Step(); if (!c.done) { state = 1; c.waiter = this; return; } goto case 1; case 1: result = c.result + 1; c = null; End(); return; } } }
static class Tasks {
  static TaskCompletionSource<int> gate;
  static async Task<int> LeafT(int n, bool wait) { if (wait) { gate = new TaskCompletionSource<int>(); return n + await gate.Task.ConfigureAwait(false); } return n; }
  static async Task<int> MidT(int n, bool wait) => await LeafT(n, wait).ConfigureAwait(false) + 1;
  static async ValueTask<int> LeafV(int n, bool wait) { if (wait) { gate = new TaskCompletionSource<int>(); return n + await gate.Task.ConfigureAwait(false); } return n; }
  static async ValueTask<int> MidV(int n, bool wait) => await LeafV(n, wait).ConfigureAwait(false) + 1;
  public static void Run() {
    const int N = 2_000_000;
    Bench.Time("task: two levels, ready at once, ours", N, () => { long r = 0; for (int i = 0; i < N; i++) { var t = new MidJob { n = i }; t.Step(); r += t.result; } return r; });
    Bench.Time("task: two levels, ready at once, async Task", N, () => { long r = 0; for (int i = 0; i < N; i++) r += MidT(i, false).Result; return r; });
    Bench.Time("task: two levels, ready at once, async ValueTask", N, () => { long r = 0; for (int i = 0; i < N; i++) r += MidV(i, false).Result; return r; });
    Bench.Time("task: two levels, one wait, ours", N, () => { long r = 0; for (int i = 0; i < N; i++) { var t = new MidJob { n = i, wait = true }; t.Step(); Gate.last.Open(1); r += t.result; } return r; });
    Bench.Time("task: two levels, one wait, async Task", N, () => { long r = 0; for (int i = 0; i < N; i++) { var t = MidT(i, true); gate.SetResult(1); r += t.Result; } return r; });
    Bench.Time("task: two levels, one wait, async ValueTask", N, () => { long r = 0; for (int i = 0; i < N; i++) { var t = MidV(i, true); gate.SetResult(1); r += t.Result; } return r; });
  }
}
