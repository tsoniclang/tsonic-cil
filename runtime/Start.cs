using System;

namespace Tsonic.Runtime;

/// <summary>What stands around <c>main</c>.</summary>
public static class Start
{
    /// <summary>Writes an error that nobody caught. The result is the exit code.</summary>
    public static int Uncaught(Exception error)
    {
        Console.Out.Flush();
        string text = error is Fault fault ? fault.Text : error.Message;
        Console.Error.WriteLine("Error: " + text);
        if (error is Fault { Path: string path } known) Console.Error.WriteLine("    at " + path + ":" + known.Line + ":" + known.Column);
        return 1;
    }
}
