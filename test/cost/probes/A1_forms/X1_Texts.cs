using System.Runtime.CompilerServices; using System.Text;
struct Position { public string text; public int at; }
static class Texts {
  static uint At(string t, int i, out int next) { char c = t[i]; if (!char.IsSurrogate(c)) { next = i + 1; return c; } next = i + 2; return (uint)char.ConvertToUtf32(c, t[i + 1]); }
  [MethodImpl(MethodImplOptions.NoInlining)] static int CompareScalar(string a, string b) { int n = Math.Min(a.Length, b.Length); int i = a.AsSpan(0, n).CommonPrefixLength(b.AsSpan(0, n)); if (i == n) return a.Length - b.Length; uint x = a[i], y = b[i]; if (x >= 0xD800 && y >= 0xD800) { x = x >= 0xE000 ? x - 0x800 : x + 0x2000; y = y >= 0xE000 ? y - 0x800 : y + 0x2000; } return (int)x - (int)y; }
  static Position Next(Position p) { At(p.text, p.at, out int n); return new Position { text = p.text, at = n }; }
  static bool Belongs(string t, Position p) { if (ReferenceEquals(t, p.text)) return true; return t.Equals(p.text); }
  [MethodImpl(MethodImplOptions.NoInlining)] static long Walk(string t) { long s = 0; var p = new Position { text = t }; while (p.at < t.Length) { s += At(p.text, p.at, out _); p = Next(p); } return s; }
  public static void Run() {
    var text = string.Concat(Enumerable.Repeat("some words é and 😀 more ", 4000)); int L = text.Length;
    Bench.Time("text: for of, own decoding", L, () => { long s = 0; for (int i = 0; i < text.Length;) s += At(text, i, out i); return s; });
    Bench.Time("text: for of, EnumerateRunes", L, () => { long s = 0; foreach (var r in text.EnumerateRunes()) s += r.Value; return s; });
    Bench.Time("text: walk with positions", L, () => Walk(text));
    var parts = new string[100000]; for (int i = 0; i < parts.Length; i++) parts[i] = "part" + i;
    Bench.Time("text: join 100,000 parts, sizes first", parts.Length, () => string.Concat(parts).Length);
    Bench.Time("text: join 100,000 parts, StringBuilder", parts.Length, () => { var b = new StringBuilder(); foreach (var p in parts) b.Append(p); return b.ToString().Length; });
    Bench.Time("text: 10,000 times +=", 10000, () => { string s = ""; for (int i = 0; i < 10000; i++) s += parts[i]; return s.Length; });
    Bench.Time("text: three pieces and a number, Concat", 1_000_000, () => { long r = 0; for (int i = 0; i < 1_000_000; i++) r += string.Concat("page ", i.ToString(), " of ", "9").Length; return r; });
    Bench.Time("text: three pieces and a number, C# $\"\"", 1_000_000, () => { long r = 0; for (int i = 0; i < 1_000_000; i++) r += $"page {i} of {"9"}".Length; return r; });
    Bench.Time("text: three pieces and a number, buffer in the frame", 1_000_000, () => { long r = 0; for (int i = 0; i < 1_000_000; i++) r += Buffered(i, "9").Length; return r; });
    Bench.Time("text: compare by characters", 100000, () => { long r = 0; for (int i = 1; i < parts.Length; i++) r += CompareScalar(parts[i - 1], parts[i]) < 0 ? 1 : 0; return r; });
    Bench.Time("text: CompareOrdinal", 100000, () => { long r = 0; for (int i = 1; i < parts.Length; i++) r += string.CompareOrdinal(parts[i - 1], parts[i]) < 0 ? 1 : 0; return r; });
    Console.WriteLine("upper of ß in .NET: " + "ß".ToUpperInvariant() + ", 1e21: " + 1e21.ToString("R") + ", 0.1f: " + 0.1f.ToString("R") + ", -0: " + (-0.0).ToString("R") + ", 1e-7: " + 1e-7.ToString("R") + ", 123456789012345680000: " + 123456789012345680000.0.ToString("R"));
  }
  static string Buffered(int i, string b) { Span<char> d = stackalloc char[11]; i.TryFormat(d, out int n); return string.Concat("page ", d.Slice(0, n), " of ", b); }
}
