using System.Reflection.Metadata; using System.Reflection.Metadata.Ecma335; using System.Reflection.PortableExecutable;
using var pe = new PEReader(File.OpenRead(args[0])); var m = pe.GetMetadataReader();
var ok = pe.TryOpenAssociatedPortablePdb(args[0], File.OpenRead, out var provider, out var path); Console.WriteLine(ok + " " + path); var p = provider!.GetMetadataReader();
foreach (var h in m.MethodDefinitions) { var d = p.GetMethodDebugInformation(h); Console.WriteLine(m.GetString(m.GetMethodDefinition(h).Name) + " " + (d.Document.IsNil ? "-" : p.GetString(p.GetDocument(d.Document).Name)));
 if (!d.SequencePointsBlob.IsNil) foreach (var s in d.GetSequencePoints()) Console.WriteLine($"   {s.Offset:x4} {s.StartLine}:{s.StartColumn}-{s.EndLine}:{s.EndColumn}");
 foreach (var sh in p.GetLocalScopes(h)) foreach (var v in p.GetLocalScope(sh).GetLocalVariables()) { var l = p.GetLocalVariable(v); Console.WriteLine($"   local {l.Index} {p.GetString(l.Name)}"); } }
