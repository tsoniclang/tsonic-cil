using System.Runtime.CompilerServices; using System.Runtime.InteropServices;
// one small parser of "1+(2*3)+..." where almost every function can fail, with a counter that has to be released
sealed class Fault : Exception { public Fault(string t) : base(t) {} }
sealed class Err { public string text; }
static class Errors {
  static long released;
  struct In { public string text; public int at; }
  // A: exceptions, release by finally
  static int PeekA(ref In s) { if ((uint)s.at >= (uint)s.text.Length) Out(); return s.text[s.at]; }
  static void Out() => throw new Fault("index"); static void Bad() => throw new Fault("syntax");
  static int NumberA(ref In s) { int c = PeekA(ref s); if (c < '0' || c > '9') Bad(); int v = 0; while (s.at < s.text.Length && (uint)((c = PeekA(ref s)) - '0') < 10) { v = v * 10 + c - '0'; s.at++; } return v; }
  static int AtomA(ref In s) { if (PeekA(ref s) == '(') { s.at++; bool held = true; int v; try { v = SumA(ref s); if (PeekA(ref s) != ')') Bad(); s.at++; } finally { if (held) released++; } return v; } return NumberA(ref s); }
  static int TermA(ref In s) { int v = AtomA(ref s); while (s.at < s.text.Length && PeekA(ref s) == '*') { s.at++; v *= AtomA(ref s); } return v; }
  [MethodImpl(MethodImplOptions.NoInlining)] static int SumA(ref In s) { int v = TermA(ref s); while (s.at < s.text.Length && PeekA(ref s) == '+') { s.at++; v += TermA(ref s); } return v; }
  // B: the error is a result, tested after each call
  static int PeekB(ref In s, ref Err e) { if ((uint)s.at >= (uint)s.text.Length) { e = Make("index"); return 0; } return s.text[s.at]; }
  [MethodImpl(MethodImplOptions.NoInlining)] static Err Make(string t) => new Err { text = t };
  static int NumberB(ref In s, ref Err e) { int c = PeekB(ref s, ref e); if (e != null) return 0; if (c < '0' || c > '9') { e = Make("syntax"); return 0; } int v = 0; while (s.at < s.text.Length) { c = PeekB(ref s, ref e); if (e != null) return 0; if ((uint)(c - '0') >= 10) break; v = v * 10 + c - '0'; s.at++; } return v; }
  static int AtomB(ref In s, ref Err e) { int c = PeekB(ref s, ref e); if (e != null) return 0; if (c == '(') { s.at++; int v = SumB(ref s, ref e); if (e != null) { released++; return 0; } c = PeekB(ref s, ref e); if (e != null) { released++; return 0; } if (c != ')') { e = Make("syntax"); released++; return 0; } s.at++; released++; return v; } return NumberB(ref s, ref e); }
  static int TermB(ref In s, ref Err e) { int v = AtomB(ref s, ref e); if (e != null) return 0; while (s.at < s.text.Length) { int c = PeekB(ref s, ref e); if (e != null) return 0; if (c != '*') break; s.at++; v *= AtomB(ref s, ref e); if (e != null) return 0; } return v; }
  [MethodImpl(MethodImplOptions.NoInlining)] static int SumB(ref In s, ref Err e) { int v = TermB(ref s, ref e); if (e != null) return 0; while (s.at < s.text.Length) { int c = PeekB(ref s, ref e); if (e != null) return 0; if (c != '+') break; s.at++; v += TermB(ref s, ref e); if (e != null) return 0; } return v; }
  static int RunA(string t) { In s = new In { text = t }; try { return SumA(ref s); } catch (Fault) { return -1; } }
  static int RunB(string t) { In s = new In { text = t }; Err e = null; int v = SumB(ref s, ref e); return e != null ? -1 : v; }
  // a leaf that can fail in a loop
  static int DivA(int a, int b) { if (b == 0) Bad(); return a / b; }
  static int DivB(int a, int b, ref Err e) { if (b == 0) { e = Make("zero"); return 0; } return a / b; }
  [MethodImpl(MethodImplOptions.NoInlining)] static int DivNA(int a, int b) { if (b == 0) Bad(); return a / b; }
  [MethodImpl(MethodImplOptions.NoInlining)] static int DivNB(int a, int b, ref Err e) { if (b == 0) { e = Make("zero"); return 0; } return a / b; }
  [MethodImpl(MethodImplOptions.NoInlining)] static int Deep(int n) { if (n == 0) Bad(); return Deep(n - 1) + 1; }
  public static void Run() {
    var good = string.Concat(Enumerable.Repeat("12+(3*4)+(5+(6*7))+", 50)) + "1"; var bad = "1+(2*(3+(4*(5+x))))"; int g = good.Length;
    Bench.Time("error: parser, no failure, exceptions, per character", (long)g * 2000, () => { long r = 0; for (int i = 0; i < 2000; i++) r += RunA(good); return r; });
    Bench.Time("error: parser, no failure, error as a result", (long)g * 2000, () => { long r = 0; for (int i = 0; i < 2000; i++) r += RunB(good); return r; });
    Bench.Time("error: parser, failure 9 calls deep, exceptions", 10000, () => { long r = 0; for (int i = 0; i < 10000; i++) r += RunA(bad); return r; });
    Bench.Time("error: parser, failure 9 calls deep, error as a result", 10000, () => { long r = 0; for (int i = 0; i < 10000; i++) r += RunB(bad); return r; });
    const int N = 50_000_000;
    Bench.Time("error: leaf inlined, exceptions", N, () => { long r = 0; for (int i = 1; i <= N; i++) r += DivA(N, i); return r; });
    Bench.Time("error: leaf inlined, result", N, () => { long r = 0; Err e = null; for (int i = 1; i <= N; i++) { r += DivB(N, i, ref e); if (e != null) break; } return r; });
    Bench.Time("error: leaf called, exceptions", N, () => { long r = 0; for (int i = 1; i <= N; i++) r += DivNA(N, i); return r; });
    Bench.Time("error: leaf called, result", N, () => { long r = 0; Err e = null; for (int i = 1; i <= N; i++) { r += DivNB(N, i, ref e); if (e != null) break; } return r; });
    Bench.Time("error: throw through 1 call", 5000, () => { long r = 0; for (int i = 0; i < 5000; i++) try { Deep(0); } catch (Fault) { r++; } return r; });
    Bench.Time("error: throw through 50 calls", 5000, () => { long r = 0; for (int i = 0; i < 5000; i++) try { Deep(50); } catch (Fault) { r++; } return r; });
  }
}
