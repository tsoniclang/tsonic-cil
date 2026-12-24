.assembly extern System.Runtime { .publickeytoken = (B0 3F 5F 7F 11 D5 0A 3A) .ver 11:0:0:0 }
.assembly extern System.Console { .publickeytoken = (B0 3F 5F 7F 11 D5 0A 3A) .ver 11:0:0:0 }
.assembly missing { }
.module missing.dll
.class public abstract sealed P extends [System.Runtime]System.Object {
.method static void Main() cil managed { .entrypoint .maxstack 4 ldstr "started" call void [System.Console]System.Console::WriteLine(string) ldstr "x" ldc.i4.3 call void [System.Console]System.Console::WriteLineNot(string, int32) ret } }
