# the same small function with a release: none, finally, fault and path, called and inlined
H=""".assembly extern System.Runtime { .publickeytoken = (B0 3F 5F 7F 11 D5 0A 3A) .ver 11:0:0:0 }
.assembly extern System.Console { .publickeytoken = (B0 3F 5F 7F 11 D5 0A 3A) .ver 11:0:0:0 }
.assembly rel { }
.module rel.dll
.class public sequential ansi sealed Lease extends [System.Runtime]System.ValueType { .field public int32 slot }
.class public abstract sealed P extends [System.Runtime]System.Object {
.field static int64 released
.method static void bad() cil managed noinlining { .maxstack 2 newobj instance void [System.Runtime]System.Exception::.ctor() throw }
.method static void drop(valuetype Lease& l) cil managed { .maxstack 4 ldsfld int64 P::released ldarg.0 ldfld int32 Lease::slot conv.i8 add stsfld int64 P::released ret }
.method static int32 work(valuetype Lease& l, int32 x) cil managed { .maxstack 4 ldarg.1 ldc.i4 0x7fffffff bne.un OK call void P::bad() OK: ldarg.1 ldarg.0 ldfld int32 Lease::slot add ret }
"""
kinds={
"none":"ldloca.s l ldarg.0 call int32 P::work(valuetype Lease&, int32) stloc r ldloca.s l call void P::drop(valuetype Lease&) ldloc r ret",
"finally":".try { ldloca.s l ldarg.0 call int32 P::work(valuetype Lease&, int32) stloc r leave.s X } finally { ldloca.s l call void P::drop(valuetype Lease&) endfinally } X: ldloc r ret",
"fault":".try { ldloca.s l ldarg.0 call int32 P::work(valuetype Lease&, int32) stloc r leave.s X } fault { ldloca.s l call void P::drop(valuetype Lease&) endfault } X: ldloca.s l call void P::drop(valuetype Lease&) ldloc r ret",
"catch":".try { ldloca.s l ldarg.0 call int32 P::work(valuetype Lease&, int32) stloc r leave.s X } catch [System.Runtime]System.Object { pop ldloca.s l call void P::drop(valuetype Lease&) rethrow } X: ldloca.s l call void P::drop(valuetype Lease&) ldloc r ret"}
o=[H]
for k,b in kinds.items():
    for how in ("called","open"):
        o.append(f".method static int32 use_{k}_{how}(int32 x) cil managed {'noinlining' if how=='called' else 'aggressiveinlining'} {{ .maxstack 4 .locals init (valuetype Lease l, int32 r) ldloca.s l ldc.i4.1 stfld int32 Lease::slot {b} }}")
        o.append(f".method static int64 loop_{k}_{how}(int32 n) cil managed noinlining {{ .maxstack 4 .locals init (int32 i, int64 s) L: ldloc i ldarg.0 bge E ldloc s ldloc i call int32 P::use_{k}_{how}(int32) conv.i8 add stloc s ldloc i ldc.i4.1 add stloc i br L E: ldloc s ret }}")
# read only data: a slot table as one object
o.append(".method static void Main() cil managed { .entrypoint .maxstack 8 .locals init (int64 t, int32 round)")
n=100000000
for k in kinds:
    for how in ("called","open"):
        lab=f"{k}_{how}"
        o.append(f" ldc.i4.0 stloc round R{lab}: call int64 [System.Runtime]System.Environment::get_TickCount64() stloc t ldc.i4 {n} call int64 P::loop_{lab}(int32) pop ldloc round ldc.i4.2 bne.un N{lab} ldstr \"{lab}: picoseconds per call \" call void [System.Console]System.Console::Write(string) call int64 [System.Runtime]System.Environment::get_TickCount64() ldloc t sub ldc.i8 10 mul call void [System.Console]System.Console::WriteLine(int64) N{lab}: ldloc round ldc.i4.1 add stloc round ldloc round ldc.i4.3 blt R{lab}")
o.append(" ret }\n}")
open("rel.il","w").write("\n".join(o))
