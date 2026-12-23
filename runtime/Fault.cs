using System;
using System.Diagnostics.CodeAnalysis;

namespace Tsonic.Runtime;

/// <summary>An error of the language. An error that the language itself makes has a fixed text, and a place.</summary>
public sealed class Fault : Exception
{
    public readonly string Text;
    /// <summary>The source file, or null for an error that the program made with its own text.</summary>
    public readonly string? Path;
    /// <summary>Line and column, both counted from 1.</summary>
    public readonly uint Line, Column;

    public Fault(string text) { Text = text; }

    private Fault(string text, string path, uint line, uint column)
    {
        Text = text;
        Path = path;
        Line = line;
        Column = column;
    }

    public override string Message => Text;

    [DoesNotReturn] public static void Overflow(string path, uint line, uint column) => throw new Fault("The result does not fit the type", path, line, column);
    [DoesNotReturn] public static void ZeroDivisor(string path, uint line, uint column) => throw new Fault("Division by zero", path, line, column);
    [DoesNotReturn] public static void ShiftRange(string path, uint line, uint column) => throw new Fault("The shift count is out of range", path, line, column);
    [DoesNotReturn] public static void ConversionRange(string path, uint line, uint column) => throw new Fault("The value does not fit the type", path, line, column);
    [DoesNotReturn] public static void Bounds(string path, uint line, uint column) => throw new Fault("The index is out of range", path, line, column);
}
