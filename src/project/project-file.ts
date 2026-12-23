import { appendText, createText, finishText, type TextPieces } from "@platform/unicode";
import type { mut } from "@platform/core";

function line(output: mut<TextPieces>, text: string): void {
    appendText(output, text);
    appendText(output, "\n");
}

// What every program has. The settings of a user stand in `Directory.Build.props`, which .NET reads before these.
function properties(output: mut<TextPieces>): void {
    line(output, "  <PropertyGroup>");
    line(output, "    <OutputType>Exe</OutputType>");
    line(output, "    <TargetFramework>net11.0</TargetFramework>");
    line(output, "    <PublishAot>true</PublishAot>");
    line(output, "    <InvariantGlobalization Condition=\"'$(InvariantGlobalization)' == ''\">true</InvariantGlobalization>");
    line(output, "    <EnableDefaultItems>false</EnableDefaultItems>");
    line(output, "    <ProduceReferenceAssembly>false</ProduceReferenceAssembly>");
    line(output, "    <GenerateAssemblyInfo>false</GenerateAssemblyInfo>");
    line(output, "    <GenerateTargetFrameworkAttribute>false</GenerateTargetFrameworkAttribute>");
    line(output, "  </PropertyGroup>");
}

// `name` is the name of the assembly, which is there already with its debug file. So the step that would run a compiler copies it.
export function projectFile(name: string): string {
    let output = createText();
    line(output, "<Project>");
    line(output, "  <Import Project=\"Sdk.props\" Sdk=\"Microsoft.NET.Sdk\" />");
    properties(output);
    line(output, "  <ItemGroup>");
    line(output, "    <Reference Include=\"Tsonic.Runtime\" HintPath=\"Tsonic.Runtime.dll\" />");
    line(output, "  </ItemGroup>");
    line(output, "  <Import Project=\"Sdk.targets\" Sdk=\"Microsoft.NET.Sdk\" />");
    appendText(output, "  <Target Name=\"CoreCompile\" Inputs=\"");
    appendText(output, name);
    appendText(output, ".dll;");
    appendText(output, name);
    line(output, ".pdb\" Outputs=\"@(IntermediateAssembly)\">");
    appendText(output, "    <Copy SourceFiles=\"");
    appendText(output, name);
    line(output, ".dll\" DestinationFiles=\"@(IntermediateAssembly)\" />");
    appendText(output, "    <Copy SourceFiles=\"");
    appendText(output, name);
    line(output, ".pdb\" DestinationFiles=\"@(_DebugSymbolsIntermediatePath)\" />");
    line(output, "  </Target>");
    line(output, "</Project>");
    return finishText(output);
}
