using System.Diagnostics; using System.Reflection; using System.Reflection.Metadata; using System.Reflection.Metadata.Ecma335; using System.Reflection.PortableExecutable; using System.Text;
int count = int.Parse(args[0]); string dir = args[1]; var clock = Stopwatch.StartNew();
// the same functions once as text and once as an assembly with a debug file
if (args[2] == "il") {
  var w = new StringBuilder(); w.Append(".assembly extern System.Runtime { .publickeytoken = (B0 3F 5F 7F 11 D5 0A 3A) .ver 11:0:0:0 }\n.assembly extern System.Console { .publickeytoken = (B0 3F 5F 7F 11 D5 0A 3A) .ver 11:0:0:0 }\n.assembly many { }\n.module many.dll\n.class public abstract sealed P extends [System.Runtime]System.Object {\n");
  for (int i = 0; i < count; i++) { w.Append($".method static int32 f{i}(int32& a, int32 b) cil managed noinlining {{\n .maxstack 4\n .locals init (int32 t0, int32 t1, int32 t2)\n .line {i * 8 + 1},{i * 8 + 1} : 5,20 'main.ts'\n ldarg.0\n ldind.i4\n ldarg.1\n add\n stloc.0\n .line {i * 8 + 2},{i * 8 + 2} : 5,20 ''\n ldloc.0\n ldc.i4 {i + 1}\n mul\n stloc.1\n ldloc.1\n ldc.i4.0\n bge C\n ldarg.0\n ldloc.1\n stind.i4\n ldloc.0\n ret\nC: ldc.i4.0\n stloc.2\nL: ldloc.2\n ldc.i4.3\n bge E\n ldloc.2\n ldc.i4.1\n add\n stloc.2\n ldarg.0\n ldarg.0\n ldind.i4\n ldloc.2\n add\n stind.i4\n br L\nE: ldarg.0\n ldind.i4\n"); if (i > 0) w.Append($" ldarg.0\n ldloc.2\n call int32 P::f{i - 1}(int32&, int32)\n add\n"); w.Append(" ret\n}\n"); }
  w.Append($".method public static void Main() cil managed {{ .entrypoint .maxstack 4 .locals init (int32 x) ldloca.s x ldc.i4.7 call int32 P::f{Math.Min(count - 1, 2499)}(int32&, int32) call void [System.Console]System.Console::WriteLine(int32) ret }}\n}}\n");
  File.WriteAllText(dir + "/many.il", w.ToString()); Console.WriteLine($"text: {clock.ElapsedMilliseconds} ms, {w.Length / 1024} KB"); return;
}
var m = new MetadataBuilder(); var il = new BlobBuilder(); var bodies = new MethodBodyStreamEncoder(il); var pdb = new MetadataBuilder();
var token = m.GetOrAddBlob(new byte[] { 0xB0, 0x3F, 0x5F, 0x7F, 0x11, 0xD5, 0x0A, 0x3A }); var v = new Version(11, 0, 0, 0);
var core = m.AddAssemblyReference(m.GetOrAddString("System.Runtime"), v, default, token, default, default); var con = m.AddAssemblyReference(m.GetOrAddString("System.Console"), v, default, token, default, default);
m.AddModule(0, m.GetOrAddString("many.dll"), m.GetOrAddGuid(new Guid(1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11)), default, default); m.AddAssembly(m.GetOrAddString("many"), new Version(1, 0, 0, 0), default, default, default, AssemblyHashAlgorithm.None);
var obj = m.AddTypeReference(core, m.GetOrAddString("System"), m.GetOrAddString("Object")); var cons = m.AddTypeReference(con, m.GetOrAddString("System"), m.GetOrAddString("Console"));
BlobHandle Sig(Action<BlobEncoder> f) { var b = new BlobBuilder(); f(new BlobEncoder(b)); return m.GetOrAddBlob(b); }
var fsig = Sig(e => e.MethodSignature().Parameters(2, r => r.Type().Int32(), p => { p.AddParameter().Type(isByRef: true).Int32(); p.AddParameter().Type().Int32(); })); var msig = Sig(e => e.MethodSignature().Parameters(0, r => r.Void(), p => { })); var wsig = Sig(e => e.MethodSignature().Parameters(1, r => r.Void(), p => p.AddParameter().Type().Int32()));
var write = m.AddMemberReference(cons, m.GetOrAddString("WriteLine"), wsig); var locals = m.AddStandaloneSignature(Sig(e => { var l = e.LocalVariableSignature(3); l.AddVariable().Type().Int32(); l.AddVariable().Type().Int32(); l.AddVariable().Type().Int32(); })); var one = m.AddStandaloneSignature(Sig(e => e.LocalVariableSignature(1).AddVariable().Type().Int32()));
var doc = pdb.AddDocument(pdb.GetOrAddDocumentName("main.ts"), default, default, default); MethodDefinitionHandle first = default, last = default;
m.AddTypeDefinition(default, default, m.GetOrAddString("<Module>"), default, MetadataTokens.FieldDefinitionHandle(1), MetadataTokens.MethodDefinitionHandle(1));
for (int i = 0; i < count; i++) {
  var e = new InstructionEncoder(new BlobBuilder(96), new ControlFlowBuilder()); LabelHandle c = e.DefineLabel(), l = e.DefineLabel(), x = e.DefineLabel();
  e.LoadArgument(0); e.OpCode(ILOpCode.Ldind_i4); e.LoadArgument(1); e.OpCode(ILOpCode.Add); e.StoreLocal(0); int second = e.Offset;
  e.LoadLocal(0); e.LoadConstantI4(i + 1); e.OpCode(ILOpCode.Mul); e.StoreLocal(1); e.LoadLocal(1); e.LoadConstantI4(0); e.Branch(ILOpCode.Bge, c);
  e.LoadArgument(0); e.LoadLocal(1); e.OpCode(ILOpCode.Stind_i4); e.LoadLocal(0); e.OpCode(ILOpCode.Ret);
  e.MarkLabel(c); e.LoadConstantI4(0); e.StoreLocal(2); e.MarkLabel(l); e.LoadLocal(2); e.LoadConstantI4(3); e.Branch(ILOpCode.Bge, x); e.LoadLocal(2); e.LoadConstantI4(1); e.OpCode(ILOpCode.Add); e.StoreLocal(2);
  e.LoadArgument(0); e.LoadArgument(0); e.OpCode(ILOpCode.Ldind_i4); e.LoadLocal(2); e.OpCode(ILOpCode.Add); e.OpCode(ILOpCode.Stind_i4); e.Branch(ILOpCode.Br, l);
  e.MarkLabel(x); e.LoadArgument(0); e.OpCode(ILOpCode.Ldind_i4); if (i > 0) { e.LoadArgument(0); e.LoadLocal(2); e.Call(last); e.OpCode(ILOpCode.Add); } e.OpCode(ILOpCode.Ret);
  int at = bodies.AddMethodBody(e, 4, locals, MethodBodyAttributes.InitLocals); last = m.AddMethodDefinition(MethodAttributes.Static | MethodAttributes.Assembly, MethodImplAttributes.NoInlining, m.GetOrAddString("f" + i), fsig, at, MetadataTokens.ParameterHandle(1)); if (i == 0) first = last;
  var s = new BlobBuilder(); s.WriteCompressedInteger(MetadataTokens.GetRowNumber(locals)); s.WriteCompressedInteger(0); s.WriteCompressedInteger(0); s.WriteCompressedSignedInteger(15); s.WriteCompressedInteger(i * 8 + 1); s.WriteCompressedInteger(5); s.WriteCompressedInteger(second); s.WriteCompressedInteger(0); s.WriteCompressedInteger(15); s.WriteCompressedSignedInteger(1); s.WriteCompressedSignedInteger(0);
  pdb.AddMethodDebugInformation(doc, pdb.GetOrAddBlob(s));
}
{ var e = new InstructionEncoder(new BlobBuilder()); e.LoadLocalAddress(0); e.LoadConstantI4(7); e.Call(MetadataTokens.MethodDefinitionHandle(count)); e.Call(write); e.OpCode(ILOpCode.Ret); int at = bodies.AddMethodBody(e, 4, one, MethodBodyAttributes.InitLocals); last = m.AddMethodDefinition(MethodAttributes.Static | MethodAttributes.Public, MethodImplAttributes.IL, m.GetOrAddString("Main"), msig, at, MetadataTokens.ParameterHandle(1)); pdb.AddMethodDebugInformation(default, default); }
m.AddTypeDefinition(TypeAttributes.Public | TypeAttributes.Abstract | TypeAttributes.Sealed, default, m.GetOrAddString("P"), obj, MetadataTokens.FieldDefinitionHandle(1), first);
var rows = m.GetRowCounts(); var pb = new PortablePdbBuilder(pdb, rows, last); var pblob = new BlobBuilder(); var pid = pb.Serialize(pblob); using (var f = File.Create(dir + "/many.pdb")) pblob.WriteContentTo(f);
var dd = new DebugDirectoryBuilder(); dd.AddCodeViewEntry("many.pdb", pid, pb.FormatVersion);
var pe = new ManagedPEBuilder(new PEHeaderBuilder(imageCharacteristics: Characteristics.ExecutableImage), new MetadataRootBuilder(m), il, debugDirectoryBuilder: dd, entryPoint: last); var outb = new BlobBuilder(); pe.Serialize(outb); using (var f = File.Create(dir + "/many.dll")) outb.WriteContentTo(f);
Console.WriteLine($"assembly and debug file: {clock.ElapsedMilliseconds} ms, {outb.Count / 1024} KB");
