.assembly extern System.Runtime { .ver 11:0:0:0 .publickeytoken = (B0 3F 5F 7F 11 D5 0A 3A) }
.assembly extern System.Console { .ver 11:0:0:0 .publickeytoken = (B0 3F 5F 7F 11 D5 0A 3A) }
.assembly flow {}
.module flow.dll
.class public auto ansi beforefieldinit Odd extends [System.Runtime]System.Exception {
  .field public static string text
  .method public hidebysig specialname virtual instance string get_Message() cil managed { ldsfld string Odd::text ret }
  .method public hidebysig specialname rtspecialname instance void .ctor() cil managed { ldarg.0 call instance void [System.Runtime]System.Exception::.ctor() ret }
}
.class public auto ansi beforefieldinit P extends [System.Runtime]System.Object {
  .field static int32 state
  .method static void Say(string s) cil managed noinlining { ldarg.0 call void [System.Console]System.Console::WriteLine(string) ret }
  .method static void Fail() cil managed noinlining { ldstr "text at the throw" stsfld string Odd::text newobj instance void Odd::.ctor() throw }
  .method static void Inner() cil managed noinlining {
    .try { call void P::Fail() leave done } fault { ldstr "text changed by a release" stsfld string Odd::text ldstr "release" call void P::Say(string) endfault }
    done: ret
  }
  .method static string Text(object e) cil managed { ldarg.0 castclass [System.Runtime]System.Exception callvirt instance string [System.Runtime]System.Exception::get_Message() ret }
  .method static void Plain() cil managed { .locals init (string t)
    .try { call void P::Inner() leave done } catch [System.Runtime]System.Exception { call string P::Text(object) stloc.0 leave show }
    show: ldstr "catch: " ldloc.0 call string [System.Runtime]System.String::Concat(string,string) call void P::Say(string)
    done: ret }
  .method static void Filter() cil managed { .locals init (string t)
    .try { call void P::Inner() leave done }
    filter { call string P::Text(object) stloc.0 ldc.i4.1 endfilter } { pop leave show }
    show: ldstr "filter: " ldloc.0 call string [System.Runtime]System.String::Concat(string,string) call void P::Say(string)
    done: ret }
  // resumes inside two nested regions; mode 0 run, 1 fail inside
  .method static bool Step(int32 mode) cil managed noinlining {
    .locals init (bool waits)
    .try {
      ldsfld int32 P::state switch (start, enter, enter)
      enter: br.s region
      start: ldstr "start" call void P::Say(string)
      region: nop
      .try {
        ldsfld int32 P::state switch (first, one, two)
        first: ldstr "in region" call void P::Say(string)
        ldc.i4.1 stsfld int32 P::state ldc.i4.1 stloc.0 leave last
        one: ldstr "after wait 1" call void P::Say(string)
        ldc.i4.2 stsfld int32 P::state ldc.i4.1 stloc.0 leave last
        two: ldarg.0 brfalse fine call void P::Fail()
        fine: ldstr "after wait 2" call void P::Say(string)
        leave normal
      } fault { ldstr "inner release after failure" call void P::Say(string) endfault }
      normal: ldstr "inner release" call void P::Say(string)
      ldc.i4.0 stloc.0
      leave last
    } fault { ldstr "outer release after failure" call void P::Say(string) endfault }
    last: ldloc.0 ret }
  .method static void Main() cil managed { .entrypoint
    call void P::Plain() call void P::Filter()
    ldc.i4.0 call bool P::Step(int32) pop ldc.i4.0 call bool P::Step(int32) pop ldc.i4.0 call bool P::Step(int32) pop
    ldstr "-- again, with a failure" call void P::Say(string)
    ldc.i4.0 stsfld int32 P::state
    ldc.i4.1 call bool P::Step(int32) pop ldc.i4.1 call bool P::Step(int32) pop
    .try { ldc.i4.1 call bool P::Step(int32) pop leave end } catch [System.Runtime]System.Exception { pop ldstr "caught" call void P::Say(string) leave end }
    end: ret }
}
