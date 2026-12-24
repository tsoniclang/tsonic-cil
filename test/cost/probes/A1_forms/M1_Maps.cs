using System.Numerics; using System.Runtime.CompilerServices; using System.Runtime.InteropServices;
interface IKey<K> { static abstract uint Hash(K k); static abstract bool Same(K a, K b); }
struct IntKey : IKey<int> { public static uint Hash(int k) { uint h = (uint)k * 0x9E3779B1u; return h ^ (h >> 15); } public static bool Same(int a, int b) => a == b; }
struct TextMarvin : IKey<string> { public static uint Hash(string k) => (uint)k.GetHashCode(); public static bool Same(string a, string b) => a == b; }
struct TextFast : IKey<string> {
  // two multiplications for 16 bytes, with a seed
  static readonly ulong seed = (ulong)Random.Shared.NextInt64() | 1;
  [MethodImpl(MethodImplOptions.AggressiveInlining)] static ulong Mix(ulong a, ulong b) { ulong hi = Math.BigMul(a, b, out ulong lo); return hi ^ lo; }
  public static uint Hash(string k) {
    ref byte p = ref Unsafe.As<char, byte>(ref MemoryMarshal.GetReference(k.AsSpan())); nuint n = (nuint)k.Length * 2; ulong h = seed ^ n; nuint i = 0;
    while (i + 16 <= n) { h = Mix(Unsafe.ReadUnaligned<ulong>(ref Unsafe.Add(ref p, i)) ^ 0xa0761d6478bd642ful, Unsafe.ReadUnaligned<ulong>(ref Unsafe.Add(ref p, i + 8)) ^ h); i += 16; }
    ulong a = 0, b = 0; nuint r = n - i;
    if (r >= 8) { a = Unsafe.ReadUnaligned<ulong>(ref Unsafe.Add(ref p, i)); b = Unsafe.ReadUnaligned<ulong>(ref Unsafe.Add(ref p, n - 8)); }
    else if (r >= 4) { a = Unsafe.ReadUnaligned<uint>(ref Unsafe.Add(ref p, i)); b = Unsafe.ReadUnaligned<uint>(ref Unsafe.Add(ref p, n - 4)); }
    else if (r > 0) a = Unsafe.ReadUnaligned<ushort>(ref Unsafe.Add(ref p, i));
    h = Mix(a ^ 0xe7037ed1a0b428dbul, b ^ h); return (uint)(h ^ (h >> 32));
  }
  public static bool Same(string a, string b) => a == b;
}
struct MapEntry<K, V> { public uint hash; public int next; public K key; public V value; }   // next: -1 end, -2 - x: gap
struct Map<K, V> { public int[] heads; public MapEntry<K, V>[] entries; public int used, count; }
static class MapOps<K, V, H> where H : struct, IKey<K> {
  [MethodImpl(MethodImplOptions.AggressiveInlining)] public static ref V Find(ref Map<K, V> m, K k) {
    var heads = m.heads; if (heads == null) return ref Unsafe.NullRef<V>();
    uint h = H.Hash(k); var es = m.entries; int i = heads[h & (uint)(heads.Length - 1)] - 1;
    while ((uint)i < (uint)es.Length) { ref var e = ref es[i]; if (e.hash == h && H.Same(e.key, k)) return ref e.value; i = e.next; }
    return ref Unsafe.NullRef<V>();
  }
  public static ref V Place(ref Map<K, V> m, K k, out bool there) {
    if (m.heads == null) { m.heads = new int[8]; m.entries = new MapEntry<K, V>[8]; }
    uint h = H.Hash(k); var es = m.entries; int i = m.heads[h & (uint)(m.heads.Length - 1)] - 1;
    while ((uint)i < (uint)es.Length) { ref var e = ref es[i]; if (e.hash == h && H.Same(e.key, k)) { there = true; return ref e.value; } i = e.next; }
    if (m.used == es.Length) { Rebuild(ref m); es = m.entries; }
    there = false; int at = m.used++; m.count++; ref int head = ref m.heads[h & (uint)(m.heads.Length - 1)]; ref var n = ref es[at]; n.hash = h; n.key = k; n.next = head - 1; head = at + 1; return ref n.value;
  }
  static void Rebuild(ref Map<K, V> m) {
    if (m.count * 4 <= m.used * 3) { var a = m.entries; var hs = m.heads; Array.Clear(hs); int to = 0; for (int i = 0; i < m.used; i++) { if (a[i].next < -1) continue; if (to != i) a[to] = a[i]; ref int head = ref hs[a[to].hash & (uint)(hs.Length - 1)]; a[to].next = head - 1; head = ++to; } Array.Clear(a, to, m.used - to); m.used = to; return; }
    int size = m.count * 4 > m.used * 3 ? m.entries.Length * 2 : m.entries.Length; var es = new MapEntry<K, V>[size]; var heads = new int[size]; int j = 0;
    for (int i = 0; i < m.used; i++) { ref var e = ref m.entries[i]; if (e.next < -1) continue; es[j] = e; ref int head = ref heads[e.hash & (uint)(size - 1)]; es[j].next = head - 1; head = ++j; }
    m.heads = heads; m.entries = es; m.used = j;
  }
  public static bool Remove(ref Map<K, V> m, K k) {
    if (m.heads == null) return false; uint h = H.Hash(k); ref int head = ref m.heads[h & (uint)(m.heads.Length - 1)]; int i = head - 1, last = -1; var es = m.entries;
    while (i >= 0) { ref var e = ref es[i]; if (e.hash == h && H.Same(e.key, k)) { if (last < 0) head = e.next + 1; else es[last].next = e.next; e.next = -2; e.key = default; e.value = default; m.count--; return true; } last = i; i = e.next; }
    return false;
  }
}
static class Maps {
  public static void Run() {
    const int W = 200000; var words = new string[W]; var r = new Random(3); for (int i = 0; i < W; i++) words[i] = "word" + r.Next(20000); foreach (ref var w in words.AsSpan()) w = new string(w.AsSpan());
    Bench.Time("map: count 200,000 words, Dictionary get and set", W, () => { var d = new Dictionary<string, int>(); foreach (var w in words) { d.TryGetValue(w, out int c); d[w] = c + 1; } return d.Count; });
    Bench.Time("map: count words, Dictionary, one lookup", W, () => { var d = new Dictionary<string, int>(); foreach (var w in words) CollectionsMarshal.GetValueRefOrAddDefault(d, w, out _)++; return d.Count; });
    Bench.Time("map: count words, ours, hash of .NET", W, () => { Map<string, int> m = default; foreach (var w in words) MapOps<string, int, TextMarvin>.Place(ref m, w, out _)++; return m.count; });
    Bench.Time("map: count words, ours, own hash", W, () => { Map<string, int> m = default; foreach (var w in words) MapOps<string, int, TextFast>.Place(ref m, w, out _)++; return m.count; });
    var dw = new Dictionary<string, int>(); Map<string, int> mw = default; foreach (var w in words) { dw[w] = 1; MapOps<string, int, TextFast>.Place(ref mw, w, out _) = 1; } var bw = new[] { mw };
    Bench.Time("map: find words, Dictionary", W, () => { long s = 0; foreach (var w in words) { dw.TryGetValue(w, out int c); s += c; } return s; });
    Bench.Time("map: find words, ours, own hash", W, () => { long s = 0; foreach (var w in words) s += MapOps<string, int, TextFast>.Find(ref bw[0], w); return s; });
    const int M = 1_000_000;
    Bench.Time("map: add 1,000,000 int32, Dictionary", M, () => { var d = new Dictionary<int, int>(); for (int i = 0; i < M; i++) d[i * 7] = i; return d.Count; });
    Bench.Time("map: add 1,000,000 int32, ours", M, () => { Map<int, int> m = default; for (int i = 0; i < M; i++) MapOps<int, int, IntKey>.Place(ref m, i * 7, out _) = i; return m.count; });
    var di = new Dictionary<int, int>(); Map<int, int> mi = default; for (int i = 0; i < M; i++) { di[i * 7] = i; MapOps<int, int, IntKey>.Place(ref mi, i * 7, out _) = i; } var bi = new[] { mi }; var keys = new int[M]; for (int i = 0; i < M; i++) keys[i] = r.Next(M) * 7;
    Bench.Time("map: find 1,000,000 random int32, Dictionary", M, () => { long s = 0; foreach (var k in keys) s += di[k]; return s; });
    Bench.Time("map: find 1,000,000 random int32, ours", M, () => { long s = 0; foreach (var k in keys) s += MapOps<int, int, IntKey>.Find(ref bi[0], k); return s; });
    Bench.Time("map: walk 1,000,000, Dictionary", M, () => { long s = 0; foreach (var e in di) s += e.Value; return s; });
    Bench.Time("map: walk 1,000,000, ours", M, () => { long s = 0; ref var m = ref bi[0]; for (int i = 0; i < m.used; i++) { ref var e = ref m.entries[i]; if (e.next >= -1) s += e.value; } return s; });
    Bench.Time("map: add and remove 1,000,000 in a map of 100, Dictionary", M, () => { var d = new Dictionary<int, int>(); for (int i = 0; i < M; i++) { d[i] = i; if (i >= 100) d.Remove(i - 100); } return d.Count; });
    Bench.Time("map: add and remove 1,000,000 in a map of 100, ours", M, () => { Map<int, int> m = default; for (int i = 0; i < M; i++) { MapOps<int, int, IntKey>.Place(ref m, i, out _) = i; if (i >= 100) MapOps<int, int, IntKey>.Remove(ref m, i - 100); } return m.count; });
  }
}
