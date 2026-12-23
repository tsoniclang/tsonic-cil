using System;
using System.Runtime.CompilerServices;

namespace Tsonic.Runtime;

/// <summary>
/// Operations on numbers that need a check. Each is inlined, and the call that fails is the only one that stays.
/// Smaller integers are computed as <c>int</c> and checked with one of the conversions.
/// </summary>
public static class Number
{
    private const MethodImplOptions Inline = MethodImplOptions.AggressiveInlining;

    /// <summary>The count of a shift, if it is below the number of bits.</summary>
    [MethodImpl(Inline)] public static uint Count(uint count, uint width, string path, uint line, uint column) { if (count >= width) Fault.ShiftRange(path, line, column); return count; }

    // Checked arithmetic.
    [MethodImpl(Inline)] public static int Add(int a, int b, string path, uint line, uint column) { int r = unchecked(a + b); if (((a ^ r) & (b ^ r)) < 0) Fault.Overflow(path, line, column); return r; }
    [MethodImpl(Inline)] public static int Subtract(int a, int b, string path, uint line, uint column) { int r = unchecked(a - b); if (((a ^ b) & (a ^ r)) < 0) Fault.Overflow(path, line, column); return r; }
    [MethodImpl(Inline)] public static int Negate(int a, string path, uint line, uint column) { if (a == int.MinValue) Fault.Overflow(path, line, column); return unchecked(-a); }
    [MethodImpl(Inline)] public static long Add(long a, long b, string path, uint line, uint column) { long r = unchecked(a + b); if (((a ^ r) & (b ^ r)) < 0) Fault.Overflow(path, line, column); return r; }
    [MethodImpl(Inline)] public static long Subtract(long a, long b, string path, uint line, uint column) { long r = unchecked(a - b); if (((a ^ b) & (a ^ r)) < 0) Fault.Overflow(path, line, column); return r; }
    [MethodImpl(Inline)] public static long Negate(long a, string path, uint line, uint column) { if (a == long.MinValue) Fault.Overflow(path, line, column); return unchecked(-a); }
    [MethodImpl(Inline)] public static uint Add(uint a, uint b, string path, uint line, uint column) { uint r = unchecked(a + b); if (r < a) Fault.Overflow(path, line, column); return r; }
    [MethodImpl(Inline)] public static uint Subtract(uint a, uint b, string path, uint line, uint column) { if (a < b) Fault.Overflow(path, line, column); return unchecked(a - b); }
    [MethodImpl(Inline)] public static uint Negate(uint a, string path, uint line, uint column) { if (a != 0) Fault.Overflow(path, line, column); return 0; }
    [MethodImpl(Inline)] public static ulong Add(ulong a, ulong b, string path, uint line, uint column) { ulong r = unchecked(a + b); if (r < a) Fault.Overflow(path, line, column); return r; }
    [MethodImpl(Inline)] public static ulong Subtract(ulong a, ulong b, string path, uint line, uint column) { if (a < b) Fault.Overflow(path, line, column); return unchecked(a - b); }
    [MethodImpl(Inline)] public static ulong Negate(ulong a, string path, uint line, uint column) { if (a != 0) Fault.Overflow(path, line, column); return 0; }
    [MethodImpl(Inline)] public static int Multiply(int a, int b, string path, uint line, uint column) { long r = (long)a * b; if (r != (int)r) Fault.Overflow(path, line, column); return (int)r; }
    [MethodImpl(Inline)] public static uint Multiply(uint a, uint b, string path, uint line, uint column) { ulong r = (ulong)a * b; if (r > uint.MaxValue) Fault.Overflow(path, line, column); return (uint)r; }
    [MethodImpl(Inline)] public static long Multiply(long a, long b, string path, uint line, uint column) { long high = Math.BigMul(a, b, out long low); if (high != low >> 63) Fault.Overflow(path, line, column); return low; }
    [MethodImpl(Inline)] public static ulong Multiply(ulong a, ulong b, string path, uint line, uint column) { if (Math.BigMul(a, b, out ulong low) != 0) Fault.Overflow(path, line, column); return low; }
    [MethodImpl(Inline)] public static int ShiftLeft(int a, uint count, string path, uint line, uint column) { int r = unchecked(a << (int)count); if (r >> (int)count != a) Fault.Overflow(path, line, column); return r; }
    [MethodImpl(Inline)] public static uint ShiftLeft(uint a, uint count, string path, uint line, uint column) { uint r = unchecked(a << (int)count); if (r >> (int)count != a) Fault.Overflow(path, line, column); return r; }
    [MethodImpl(Inline)] public static long ShiftLeft(long a, uint count, string path, uint line, uint column) { long r = unchecked(a << (int)count); if (r >> (int)count != a) Fault.Overflow(path, line, column); return r; }
    [MethodImpl(Inline)] public static ulong ShiftLeft(ulong a, uint count, string path, uint line, uint column) { ulong r = unchecked(a << (int)count); if (r >> (int)count != a) Fault.Overflow(path, line, column); return r; }

    // Division. .NET fails for the smallest value divided by -1, and the language gives the smallest value.
    [MethodImpl(Inline)] public static int Divide(int a, int b, string path, uint line, uint column) { if (b == 0) Fault.ZeroDivisor(path, line, column); return b == -1 ? unchecked(-a) : a / b; }
    [MethodImpl(Inline)] public static int DivideChecked(int a, int b, string path, uint line, uint column) { if (b == 0) Fault.ZeroDivisor(path, line, column); if (b == -1) return Negate(a, path, line, column); return a / b; }
    [MethodImpl(Inline)] public static int Remainder(int a, int b, string path, uint line, uint column) { if (b == 0) Fault.ZeroDivisor(path, line, column); return b == -1 ? 0 : a % b; }
    [MethodImpl(Inline)] public static long Divide(long a, long b, string path, uint line, uint column) { if (b == 0) Fault.ZeroDivisor(path, line, column); return b == -1 ? unchecked(-a) : a / b; }
    [MethodImpl(Inline)] public static long DivideChecked(long a, long b, string path, uint line, uint column) { if (b == 0) Fault.ZeroDivisor(path, line, column); if (b == -1) return Negate(a, path, line, column); return a / b; }
    [MethodImpl(Inline)] public static long Remainder(long a, long b, string path, uint line, uint column) { if (b == 0) Fault.ZeroDivisor(path, line, column); return b == -1 ? 0 : a % b; }
    [MethodImpl(Inline)] public static uint Divide(uint a, uint b, string path, uint line, uint column) { if (b == 0) Fault.ZeroDivisor(path, line, column); return a / b; }
    [MethodImpl(Inline)] public static uint Remainder(uint a, uint b, string path, uint line, uint column) { if (b == 0) Fault.ZeroDivisor(path, line, column); return a % b; }
    [MethodImpl(Inline)] public static ulong Divide(ulong a, ulong b, string path, uint line, uint column) { if (b == 0) Fault.ZeroDivisor(path, line, column); return a / b; }
    [MethodImpl(Inline)] public static ulong Remainder(ulong a, ulong b, string path, uint line, uint column) { if (b == 0) Fault.ZeroDivisor(path, line, column); return a % b; }

    // Conversions between integers that do not lose anything.
    [MethodImpl(Inline)] public static sbyte ToInt8(int a, string path, uint line, uint column) { if (a != (sbyte)a) Fault.Overflow(path, line, column); return unchecked((sbyte)a); }
    [MethodImpl(Inline)] public static short ToInt16(int a, string path, uint line, uint column) { if (a != (short)a) Fault.Overflow(path, line, column); return unchecked((short)a); }
    [MethodImpl(Inline)] public static byte ToUInt8(int a, string path, uint line, uint column) { if ((uint)a > byte.MaxValue) Fault.Overflow(path, line, column); return unchecked((byte)a); }
    [MethodImpl(Inline)] public static ushort ToUInt16(int a, string path, uint line, uint column) { if ((uint)a > ushort.MaxValue) Fault.Overflow(path, line, column); return unchecked((ushort)a); }
    [MethodImpl(Inline)] public static uint ToUInt32(int a, string path, uint line, uint column) { if (a < 0) Fault.Overflow(path, line, column); return unchecked((uint)a); }
    [MethodImpl(Inline)] public static ulong ToUInt64(int a, string path, uint line, uint column) { if (a < 0) Fault.Overflow(path, line, column); return unchecked((ulong)a); }
    [MethodImpl(Inline)] public static sbyte ToInt8(uint a, string path, uint line, uint column) { if (a > (uint)sbyte.MaxValue) Fault.Overflow(path, line, column); return unchecked((sbyte)a); }
    [MethodImpl(Inline)] public static short ToInt16(uint a, string path, uint line, uint column) { if (a > (uint)short.MaxValue) Fault.Overflow(path, line, column); return unchecked((short)a); }
    [MethodImpl(Inline)] public static int ToInt32(uint a, string path, uint line, uint column) { if (a > (uint)int.MaxValue) Fault.Overflow(path, line, column); return unchecked((int)a); }
    [MethodImpl(Inline)] public static byte ToUInt8(uint a, string path, uint line, uint column) { if (a != (byte)a) Fault.Overflow(path, line, column); return unchecked((byte)a); }
    [MethodImpl(Inline)] public static ushort ToUInt16(uint a, string path, uint line, uint column) { if (a != (ushort)a) Fault.Overflow(path, line, column); return unchecked((ushort)a); }
    [MethodImpl(Inline)] public static sbyte ToInt8(long a, string path, uint line, uint column) { if (a != (sbyte)a) Fault.Overflow(path, line, column); return unchecked((sbyte)a); }
    [MethodImpl(Inline)] public static short ToInt16(long a, string path, uint line, uint column) { if (a != (short)a) Fault.Overflow(path, line, column); return unchecked((short)a); }
    [MethodImpl(Inline)] public static int ToInt32(long a, string path, uint line, uint column) { if (a != (int)a) Fault.Overflow(path, line, column); return unchecked((int)a); }
    [MethodImpl(Inline)] public static byte ToUInt8(long a, string path, uint line, uint column) { if ((ulong)a > byte.MaxValue) Fault.Overflow(path, line, column); return unchecked((byte)a); }
    [MethodImpl(Inline)] public static ushort ToUInt16(long a, string path, uint line, uint column) { if ((ulong)a > ushort.MaxValue) Fault.Overflow(path, line, column); return unchecked((ushort)a); }
    [MethodImpl(Inline)] public static uint ToUInt32(long a, string path, uint line, uint column) { if ((ulong)a > uint.MaxValue) Fault.Overflow(path, line, column); return unchecked((uint)a); }
    [MethodImpl(Inline)] public static ulong ToUInt64(long a, string path, uint line, uint column) { if (a < 0) Fault.Overflow(path, line, column); return unchecked((ulong)a); }
    [MethodImpl(Inline)] public static sbyte ToInt8(ulong a, string path, uint line, uint column) { if (a > (ulong)sbyte.MaxValue) Fault.Overflow(path, line, column); return unchecked((sbyte)a); }
    [MethodImpl(Inline)] public static short ToInt16(ulong a, string path, uint line, uint column) { if (a > (ulong)short.MaxValue) Fault.Overflow(path, line, column); return unchecked((short)a); }
    [MethodImpl(Inline)] public static int ToInt32(ulong a, string path, uint line, uint column) { if (a > (ulong)int.MaxValue) Fault.Overflow(path, line, column); return unchecked((int)a); }
    [MethodImpl(Inline)] public static long ToInt64(ulong a, string path, uint line, uint column) { if (a > (ulong)long.MaxValue) Fault.Overflow(path, line, column); return unchecked((long)a); }
    [MethodImpl(Inline)] public static byte ToUInt8(ulong a, string path, uint line, uint column) { if (a != (byte)a) Fault.Overflow(path, line, column); return unchecked((byte)a); }
    [MethodImpl(Inline)] public static ushort ToUInt16(ulong a, string path, uint line, uint column) { if (a != (ushort)a) Fault.Overflow(path, line, column); return unchecked((ushort)a); }
    [MethodImpl(Inline)] public static uint ToUInt32(ulong a, string path, uint line, uint column) { if (a != (uint)a) Fault.Overflow(path, line, column); return unchecked((uint)a); }

    // From a float. The fraction is dropped. Every comparison with NaN is false.
    [MethodImpl(Inline)] public static sbyte ToInt8(double a, string path, uint line, uint column) { if (!(a > -129.0 && a < 128.0)) Fault.ConversionRange(path, line, column); return (sbyte)a; }
    [MethodImpl(Inline)] public static short ToInt16(double a, string path, uint line, uint column) { if (!(a > -32769.0 && a < 32768.0)) Fault.ConversionRange(path, line, column); return (short)a; }
    [MethodImpl(Inline)] public static int ToInt32(double a, string path, uint line, uint column) { if (!(a > -2147483649.0 && a < 2147483648.0)) Fault.ConversionRange(path, line, column); return (int)a; }
    [MethodImpl(Inline)] public static long ToInt64(double a, string path, uint line, uint column) { if (!(a >= -9223372036854775808.0 && a < 9223372036854775808.0)) Fault.ConversionRange(path, line, column); return (long)a; }
    [MethodImpl(Inline)] public static byte ToUInt8(double a, string path, uint line, uint column) { if (!(a > -1.0 && a < 256.0)) Fault.ConversionRange(path, line, column); return (byte)a; }
    [MethodImpl(Inline)] public static ushort ToUInt16(double a, string path, uint line, uint column) { if (!(a > -1.0 && a < 65536.0)) Fault.ConversionRange(path, line, column); return (ushort)a; }
    [MethodImpl(Inline)] public static uint ToUInt32(double a, string path, uint line, uint column) { if (!(a > -1.0 && a < 4294967296.0)) Fault.ConversionRange(path, line, column); return (uint)a; }
    [MethodImpl(Inline)] public static ulong ToUInt64(double a, string path, uint line, uint column) { if (!(a > -1.0 && a < 18446744073709551616.0)) Fault.ConversionRange(path, line, column); return (ulong)a; }
}
