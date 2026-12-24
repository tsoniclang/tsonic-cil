using System.Runtime.CompilerServices;
[MethodImpl(MethodImplOptions.NoInlining)] static float L(long x) => (float)x; [MethodImpl(MethodImplOptions.NoInlining)] static float U(ulong x) => (float)x; [MethodImpl(MethodImplOptions.NoInlining)] static double R(double a, double b) => a % b;
[MethodImpl(MethodImplOptions.NoInlining)] static double UD(ulong x) => (double)x;
Console.WriteLine($"int64 to float32: {(decimal)L(9223372586610589697 > long.MaxValue ? 0 : 4611686293305294849):F0} wanted 4611686568183201792");
Console.WriteLine($"uint64 to float32: {(System.Numerics.BigInteger)U(9223372586610589697)} wanted 9223373136366403584");
Console.WriteLine($"uint64 to float64: {(System.Numerics.BigInteger)UD(9007199254740993)} {(System.Numerics.BigInteger)UD(18446744073709550593)}");
Console.WriteLine($"5.5 % inf = {R(5.5, double.PositiveInfinity)}, -0.0 % 3 = {(double.IsNegative(R(-0.0, 3)) ? "-0" : "0")}, inf % 2 = {R(double.PositiveInfinity, 2)}, -7 % 2 = {R(-7, 2)}");
Console.WriteLine("ß ŉ İ ǆ".ToUpperInvariant() + " | " + "İ Σ ΑΣ".ToLowerInvariant());
Console.WriteLine("[" + "\uFEFFa\u200B\u0085\u180E".Trim().Length + "]");
