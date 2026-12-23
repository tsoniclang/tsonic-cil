using System;
using System.Diagnostics.CodeAnalysis;

namespace Tsonic.Runtime;

/// <summary>An error of the language. An error that the language itself makes has the text of its category, and a place.</summary>
public sealed class Fault : Exception
{
    public readonly string Text;
    /// <summary>The source file, or null for an error that the program made with its own text.</summary>
    public readonly string? Path;
    /// <summary>Line and column, both counted from 1.</summary>
    public readonly uint Line, Column;

    public Fault(string text) { Text = text; }

    private Fault(string category, string path, uint line, uint column)
    {
        Text = category;
        Path = path;
        Line = line;
        Column = column;
    }

    public override string Message => Text;

    [DoesNotReturn] public static void Overflow(string path, uint line, uint column) => throw new Fault("Overflow", path, line, column);
    [DoesNotReturn] public static void ZeroDivisor(string path, uint line, uint column) => throw new Fault("ZeroDivisor", path, line, column);
    [DoesNotReturn] public static void ShiftRange(string path, uint line, uint column) => throw new Fault("ShiftRange", path, line, column);
    [DoesNotReturn] public static void ConversionRange(string path, uint line, uint column) => throw new Fault("ConversionRange", path, line, column);
    [DoesNotReturn] public static void Bounds(string path, uint line, uint column) => throw new Fault("Bounds", path, line, column);
}
