using System;
using System.Globalization;
using System.Reflection;
using System.Runtime.Loader;
using System.Text.Json.Nodes;

// Calls functions of an assembly that a test compiled. Reflection belongs to this program of the tests only.
static class Calls
{
    public static JsonArray Run(string file, JsonArray calls)
    {
        var context = new AssemblyLoadContext(null, isCollectible: true);
        var results = new JsonArray();
        try
        {
            var assembly = context.LoadFromAssemblyPath(file);
            foreach (var call in calls) results.Add(Call(assembly, call!));
        }
        catch (Exception error) { results.Add(new JsonObject { ["broken"] = error.ToString() }); }
        context.Unload();
        return results;
    }

    static JsonNode Call(Assembly assembly, JsonNode call)
    {
        try
        {
            var method = assembly.GetType((string)call["type"]!, throwOnError: true)!.GetMethod((string)call["method"]!)!;
            var given = call["with"]!.AsArray();
            var inputs = method.GetParameters();
            var values = new object?[inputs.Length];
            for (int i = 0; i < given.Count; i++) values[i] = Argument(given[i], Plain(inputs[i].ParameterType));
            // A large result has an address of its own, as the last input.
            bool late = inputs.Length == given.Count + 1;
            object? result = method.Invoke(null, BindingFlags.DoNotWrapExceptions, null, values, null);
            if (late) result = values[^1];
            return method.ReturnType == typeof(void) && !late ? new JsonObject() : new JsonObject { ["gives"] = Result(result) };
        }
        catch (Tsonic.Runtime.Fault fault) { return new JsonObject { ["throws"] = fault.Text }; }
        catch (Exception error) { return new JsonObject { ["broken"] = error.ToString() }; }
    }

    static Type Plain(Type type) => type.IsByRef ? type.GetElementType()! : type;

    static object? Argument(JsonNode? value, Type type)
    {
        if (value is null) return null;
        if (value is JsonObject wide) return Number((string)(wide["integer"] ?? wide["float"])!, type);
        if (type == typeof(bool)) return (bool)value;
        return type == typeof(string) ? (string)value! : Number(value.ToJsonString(), type);
    }

    static object Number(string text, Type type) =>
        type == typeof(double) || type == typeof(float) ? Convert.ChangeType(double.Parse(text, CultureInfo.InvariantCulture), type) : Convert.ChangeType(decimal.Parse(text, NumberStyles.Float, CultureInfo.InvariantCulture), type);

    // 64 bits and special floats have a text, as in the cases.
    static JsonNode? Result(object? value) => value switch
    {
        null => null,
        bool truth => JsonValue.Create(truth),
        string text => JsonValue.Create(text),
        long or ulong => new JsonObject { ["integer"] = Convert.ToString(value, CultureInfo.InvariantCulture) },
        float single => Float(single),
        double wide => Float(wide),
        sbyte or short or int or byte or ushort or uint => JsonValue.Create(Convert.ToInt64(value)),
        _ => throw new NotSupportedException("A result of the type " + value.GetType()),
    };

    static JsonNode Float(double value) =>
        double.IsNaN(value) || double.IsInfinity(value) || (value == 0 && double.IsNegative(value))
            ? new JsonObject { ["float"] = double.IsNaN(value) ? "NaN" : value == 0 ? "-0" : value > 0 ? "Infinity" : "-Infinity" }
            : JsonValue.Create(value);
}
