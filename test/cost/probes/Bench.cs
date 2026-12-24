using System.Diagnostics;
static class Bench {
  public static string Only = "";
  public static void Time(string name, long n, Func<long> f) {
    if (Only != "" && !name.StartsWith(Only)) return;
    f(); long best = long.MaxValue, r = 0, bytes = 0;
    for (int i = 0; i < 5; i++) { long a = GC.GetAllocatedBytesForCurrentThread(); var t = Stopwatch.GetTimestamp(); r = f(); var e = Stopwatch.GetTimestamp() - t; bytes = GC.GetAllocatedBytesForCurrentThread() - a; best = Math.Min(best, e); }
    Console.WriteLine($"{name,-58} {best * 1e9 / Stopwatch.Frequency / n,9:F2} ns {bytes * 1.0 / n,8:F1} B  ({r})");
  }
}
