using System;
using System.Collections.Generic;
using System.Collections.Immutable;
using System.IO;
using System.Linq;
using System.Reflection.Emit;
using System.Reflection.Metadata;
using System.Reflection.Metadata.Ecma335;
using System.Reflection.PortableExecutable;
using System.Text;

// An assembly as text, read with the metadata library of .NET.
sealed class Listing : ISignatureTypeProvider<string, object?>
{
    static readonly Dictionary<int, OpCode> codes = typeof(OpCodes).GetFields().Select(field => (OpCode)field.GetValue(null)!).ToDictionary(code => (int)(ushort)code.Value);
    readonly StringBuilder text = new();
    readonly PEReader image;
    readonly MetadataReader data;
    readonly MetadataReader? lines;

    Listing(PEReader image, string file)
    {
        this.image = image;
        data = image.GetMetadataReader();
        // It is found only if its identity is the one that the assembly names.
        if (image.TryOpenAssociatedPortablePdb(file, path => File.Exists(path) ? File.OpenRead(path) : null, out var found, out _)) lines = found!.GetMetadataReader();
    }

    public static string Of(string file)
    {
        using var image = new PEReader(new MemoryStream(File.ReadAllBytes(file)));
        var listing = new Listing(image, file);
        foreach (var type in listing.data.TypeDefinitions) listing.Type(listing.data.GetTypeDefinition(type));
        return listing.text.ToString();
    }

    void Line(string line) => text.Append(line).Append('\n');
    string Name(StringHandle name) => data.GetString(name);

    void Type(TypeDefinition type)
    {
        Line("type " + Whole(type.Namespace, type.Name) + (type.BaseType.IsNil ? "" : " : " + Token(MetadataTokens.GetToken(type.BaseType))));
        foreach (var row in type.GetFields().Select(data.GetFieldDefinition)) Line("  field " + Name(row.Name) + ": " + row.DecodeSignature(this, null));
        foreach (var row in type.GetMethods()) Method(row);
    }

    void Method(MethodDefinitionHandle handle)
    {
        var method = data.GetMethodDefinition(handle);
        var signature = method.DecodeSignature(this, null);
        Line("  method " + Name(method.Name) + "(" + string.Join(", ", signature.ParameterTypes) + "): " + signature.ReturnType);
        if (method.RelativeVirtualAddress == 0) return;
        var body = image.GetMethodBody(method.RelativeVirtualAddress);
        Line("    stack " + body.MaxStack);
        if (!body.LocalSignature.IsNil) Line("    locals " + string.Join(", ", data.GetStandaloneSignature(body.LocalSignature).DecodeLocalSignature(this, null)));
        Code(body.GetILReader());
        foreach (var region in body.ExceptionRegions)
        {
            var caught = region.CatchType.IsNil ? "" : " " + Token(MetadataTokens.GetToken(region.CatchType));
            Line($"    {region.Kind.ToString().ToLowerInvariant()}{caught} {region.TryOffset:x4}-{region.TryOffset + region.TryLength:x4} {region.HandlerOffset:x4}-{region.HandlerOffset + region.HandlerLength:x4}");
        }
        if (lines is not null) Source(handle);
    }

    void Source(MethodDefinitionHandle handle)
    {
        var row = lines!.GetMethodDebugInformation(handle);
        if (row.Document.IsNil) return;
        Line("    source " + lines.GetString(lines.GetDocument(row.Document).Name));
        foreach (var point in row.GetSequencePoints()) Line($"    {point.Offset:x4} {point.StartLine}:{point.StartColumn}-{point.EndLine}:{point.EndColumn}");
        foreach (var scope in lines.GetLocalScopes(handle).Select(lines.GetLocalScope))
            foreach (var local in scope.GetLocalVariables().Select(lines.GetLocalVariable)) Line("    local " + local.Index + " " + lines.GetString(local.Name));
    }

    void Code(BlobReader code)
    {
        while (code.RemainingBytes > 0)
        {
            int start = code.Offset, value = code.ReadByte();
            var row = codes[value == 0xfe ? 0xfe00 | code.ReadByte() : value];
            var operand = Operand(ref code, row.OperandType);
            Line($"    {start:x4} {row.Name}{(operand.Length == 0 ? "" : " " + operand)}");
        }
    }

    string Operand(ref BlobReader code, OperandType type)
    {
        switch (type)
        {
            case OperandType.InlineNone: return "";
            case OperandType.ShortInlineBrTarget: { int step = code.ReadSByte(); return (code.Offset + step).ToString("x4"); }
            case OperandType.InlineBrTarget: { int step = code.ReadInt32(); return (code.Offset + step).ToString("x4"); }
            case OperandType.ShortInlineI: return code.ReadSByte().ToString();
            case OperandType.ShortInlineVar: return code.ReadByte().ToString();
            case OperandType.InlineVar: return code.ReadUInt16().ToString();
            case OperandType.InlineI: return code.ReadInt32().ToString();
            case OperandType.InlineI8: return code.ReadInt64().ToString();
            case OperandType.ShortInlineR: return "0x" + code.ReadUInt32().ToString("x8");
            case OperandType.InlineR: return "0x" + code.ReadUInt64().ToString("x16");
            case OperandType.InlineString: return "\"" + data.GetUserString(MetadataTokens.UserStringHandle(code.ReadInt32() & 0xffffff)) + "\"";
            case OperandType.InlineSwitch:
            {
                var steps = Enumerable.Range(0, code.ReadInt32()).ToArray();
                for (int i = 0; i < steps.Length; i++) steps[i] = code.ReadInt32();
                int end = code.Offset;
                return string.Join(" ", steps.Select(step => (end + step).ToString("x4")));
            }
            default: return Token(code.ReadInt32());
        }
    }

    string Token(int token)
    {
        var handle = MetadataTokens.EntityHandle(token);
        switch (handle.Kind)
        {
            case HandleKind.TypeDefinition: return GetTypeFromDefinition(data, (TypeDefinitionHandle)handle, 0);
            case HandleKind.TypeReference: return GetTypeFromReference(data, (TypeReferenceHandle)handle, 0);
            case HandleKind.TypeSpecification: return data.GetTypeSpecification((TypeSpecificationHandle)handle).DecodeSignature(this, null);
            case HandleKind.FieldDefinition:
                var field = data.GetFieldDefinition((FieldDefinitionHandle)handle);
                return Token(MetadataTokens.GetToken(field.GetDeclaringType())) + "::" + Name(field.Name);
            case HandleKind.MethodDefinition:
                var method = data.GetMethodDefinition((MethodDefinitionHandle)handle);
                return Token(MetadataTokens.GetToken(method.GetDeclaringType())) + "::" + Name(method.Name);
            case HandleKind.MemberReference:
                var member = data.GetMemberReference((MemberReferenceHandle)handle);
                return Token(MetadataTokens.GetToken(member.Parent)) + "::" + Name(member.Name);
            default: throw new NotSupportedException("A token of the table " + handle.Kind);
        }
    }

    string Whole(StringHandle space, StringHandle name) => space.IsNil ? Name(name) : Name(space) + "." + Name(name);
    public string GetTypeFromDefinition(MetadataReader reader, TypeDefinitionHandle handle, byte kind) { var row = data.GetTypeDefinition(handle); return Whole(row.Namespace, row.Name); }
    public string GetTypeFromReference(MetadataReader reader, TypeReferenceHandle handle, byte kind) { var row = data.GetTypeReference(handle); return Whole(row.Namespace, row.Name); }
    public string GetTypeFromSpecification(MetadataReader reader, object? context, TypeSpecificationHandle handle, byte kind) => Token(MetadataTokens.GetToken(handle));
    public string GetPrimitiveType(PrimitiveTypeCode code) => code.ToString().ToLowerInvariant();
    public string GetSZArrayType(string element) => element + "[]";
    public string GetByReferenceType(string element) => "ref " + element;
    public string GetGenericInstantiation(string type, ImmutableArray<string> inputs) => type + "<" + string.Join(", ", inputs) + ">";
    public string GetArrayType(string element, ArrayShape shape) => throw new NotSupportedException();
    public string GetFunctionPointerType(MethodSignature<string> signature) => throw new NotSupportedException();
    public string GetGenericMethodParameter(object? context, int index) => "!!" + index;
    public string GetGenericTypeParameter(object? context, int index) => "!" + index;
    public string GetModifiedType(string modifier, string type, bool required) => type + " mod " + modifier;
    public string GetPinnedType(string element) => throw new NotSupportedException();
    public string GetPointerType(string element) => element + "*";
}
