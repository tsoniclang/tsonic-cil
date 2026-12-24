using System.Collections.Concurrent; using System.Diagnostics; using System.Runtime.CompilerServices;
abstract class Job { public Job next; public abstract void Run(); }
sealed class Loop { [ThreadStatic] public static Loop Here; readonly int thread = Environment.CurrentManagedThreadId; Job first, last; Job remote; readonly SemaphoreSlim bell = new(0); int asleep;
  public void Post(Job j) { if (Environment.CurrentManagedThreadId == thread) { if (last == null) first = j; else last.next = j; last = j; return; } Job h; do { h = Volatile.Read(ref remote); j.next = h; } while (Interlocked.CompareExchange(ref remote, j, h) != h); if (Interlocked.Exchange(ref asleep, 0) == 1) bell.Release(); }
  void Take() { var r = Interlocked.Exchange(ref remote, null); Job rev = null; while (r != null) { var n = r.next; r.next = rev; rev = r; r = n; } while (rev != null) { var n = rev.next; rev.next = null; if (last == null) first = rev; else last.next = rev; last = rev; rev = n; } }
  public void Until(Func<bool> done) { while (!done()) { if (first == null) { if (remote != null) Take(); if (first == null) { Volatile.Write(ref asleep, 1); Interlocked.MemoryBarrier(); if (remote == null) bell.Wait(); else Volatile.Write(ref asleep, 0); continue; } } var j = first; first = j.next; if (first == null) last = null; j.next = null; j.Run(); } } }
sealed class Count : Job { public static int n; public static Loop loop; public override void Run() { if (++n < 20_000_000) loop.Post(this); } }
sealed class Echo : Job { public static int n; public static Loop loop; public override void Run() { if (++n < 100_000) ThreadPool.UnsafeQueueUserWorkItem(static e => loop.Post((Echo)e), this); } }
sealed class PoolCount : IThreadPoolWorkItem { public static int n; public static ManualResetEventSlim end = new(); public void Execute() { if (++n < 5_000_000) ThreadPool.UnsafeQueueUserWorkItem(this, true); else end.Set(); } }
static class P { [MethodImpl(MethodImplOptions.NoInlining)] static bool Good(string s) { int i = s.AsSpan().IndexOfAnyInRange('\uD800', '\uDFFF'); return i < 0; }
  static void Main() { var l = new Loop(); Count.loop = Echo.loop = l;
    Bench.Time("loop: go on through the own queue", 20_000_000, () => { Count.n = 0; l.Post(new Count()); l.Until(() => Count.n >= 20_000_000); return Count.n; });
    Bench.Time("loop: go on through the thread pool", 5_000_000, () => { PoolCount.n = 0; PoolCount.end.Reset(); ThreadPool.UnsafeQueueUserWorkItem(new PoolCount(), true); PoolCount.end.Wait(); return PoolCount.n; });
    Bench.Time("loop: pool thread and back to a sleeping loop", 100_000, () => { Echo.n = 0; l.Post(new Echo()); l.Until(() => Echo.n >= 100_000); return Echo.n; });
    var s = new string('a', 1_000_000); var u = new string('é', 20); Bench.Time("text of a library: look for half pairs, per unit", 1_000_000 * 100L, () => { long r = 0; for (int i = 0; i < 100; i++) r += Good(s) ? 1 : 0; return r; });
    Bench.Time("text of 20 units, whole check", 50_000_000, () => { long r = 0; for (int i = 0; i < 50_000_000; i++) r += Good(u) ? 1 : 0; return r; });
    var k = new Lock(); long c = 0;
    Bench.Time("lock and unlock, Lock of .NET", 50_000_000, () => { for (int i = 0; i < 50_000_000; i++) { k.Enter(); c++; k.Exit(); } return c > 0 ? 1 : 0; });
    Bench.Time("lock and unlock, with the test for the same thread", 50_000_000, () => { for (int i = 0; i < 50_000_000; i++) { if (k.IsHeldByCurrentThread) throw new Exception(); k.Enter(); c++; k.Exit(); } return c > 0 ? 1 : 0; });
  } }
