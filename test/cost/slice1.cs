using System;
using System.Diagnostics;

for (int round = 0; round < 7; round++)
{
    long t0 = Stopwatch.GetTimestamp();
    Console.WriteLine((long)Work.CountPrimes(2_000_000));
    long t1 = Stopwatch.GetTimestamp();
    Console.WriteLine(Work.Power(20_000_000));
    long t2 = Stopwatch.GetTimestamp();
    Console.WriteLine((long)Work.Change(200_000_000));
    long t3 = Stopwatch.GetTimestamp();
    Console.WriteLine(Work.Points(200_000_000));
    long t4 = Stopwatch.GetTimestamp();
    Console.WriteLine(Work.Collatz(1_000_000));
    long t5 = Stopwatch.GetTimestamp();
    Console.WriteLine((long)Work.Objects(100_000_000));
    long t6 = Stopwatch.GetTimestamp();
    Console.WriteLine((long)Work.Fibonacci(40));
    long t7 = Stopwatch.GetTimestamp();
    foreach (long time in (ReadOnlySpan<long>)[t1 - t0, t2 - t1, t3 - t2, t4 - t3, t5 - t4, t6 - t5, t7 - t6]) Console.WriteLine(time);
}

struct Matrix(double a, double b, double c, double d, double e, double f, double g, double h, double i)
{
    public double A = a, B = b, C = c, D = d, E = e, F = f, G = g, H = h, I = i;

    public readonly Matrix Times(in Matrix o) => new(
        A * o.A + B * o.D + C * o.G, A * o.B + B * o.E + C * o.H, A * o.C + B * o.F + C * o.I,
        D * o.A + E * o.D + F * o.G, D * o.B + E * o.E + F * o.H, D * o.C + E * o.F + F * o.I,
        G * o.A + H * o.D + I * o.G, G * o.B + H * o.E + I * o.H, G * o.C + H * o.F + I * o.I);
}

struct Pixel(int red) { public int Red = red; }

readonly struct Point(double x, double y)
{
    public readonly double X = x, Y = y;
    public Point Plus(Point other) => new(X + other.X, Y + other.Y);
    public Point Times(double factor) => new(X * factor, Y * factor);
}

sealed class Counter(int count) { public int Count = count; }

static class Work
{
    public static int CountPrimes(int limit)
    {
        int found = 0;
        for (int value = 2; value <= limit; value++)
        {
            bool prime = true;
            for (int divisor = 2; divisor * divisor <= value; divisor++) if (value % divisor == 0) { prime = false; break; }
            if (prime) found++;
        }
        return found;
    }

    public static double Power(int rounds)
    {
        var start = new Matrix(0.5, 0.25, 0.25, 0.25, 0.5, 0.25, 0.25, 0.25, 0.5);
        var result = new Matrix(1, 0, 0, 0, 1, 0, 0, 0, 1);
        for (int step = 0; step < rounds; step++) result = result.Times(start);
        return result.A + result.E + result.I;
    }

    static void Advance(ref int target, int step) => target = (target ^ step) * 31;

    public static int Change(int rounds)
    {
        var pixel = new Pixel(41);
        for (int step = 0; step < rounds; step++) Advance(ref pixel.Red, step);
        return pixel.Red;
    }

    public static double Points(int rounds)
    {
        var place = new Point(0, 1);
        var step = new Point(0.25, 0.5);
        for (int round = 0; round < rounds; round++) place = place.Plus(step).Times(0.5);
        return place.X + place.Y;
    }

    public static long Collatz(long limit)
    {
        long longest = 0;
        for (long start = 1; start < limit; start++)
        {
            long value = start, steps = 0;
            while (value != 1) { value = value % 2 == 0 ? value / 2 : value * 3 + 1; steps++; }
            if (steps > longest) longest = steps;
        }
        return longest;
    }

    public static int Objects(int rounds)
    {
        int sum = 0;
        for (int round = 0; round < rounds; round++) { var counter = new Counter(round); sum += counter.Count & 7; }
        return sum;
    }

    public static int Fibonacci(int value) => value < 2 ? value : Fibonacci(value - 1) + Fibonacci(value - 2);
}
