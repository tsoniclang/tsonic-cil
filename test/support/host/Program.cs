using System;
using System.Text.Json.Nodes;

// Each line of the input is one assembly as JSON: { file, calls } to call its functions, or { file } to print it as text.
// Each line of the output is the answer.
while (Console.ReadLine() is string line)
{
    var row = JsonNode.Parse(line)!;
    var file = (string)row["file"]!;
    JsonNode answer = row["calls"] is JsonArray calls ? Calls.Run(file, calls) : JsonValue.Create(Listing.Of(file));
    Console.WriteLine(answer.ToJsonString());
}
