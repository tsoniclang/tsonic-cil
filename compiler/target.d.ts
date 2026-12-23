export type CilOptions = Handle<"CilOptions">;

export type TargetCode = "CIL02";

export interface CilExport {
    readonly module: string;
    readonly name: string;
    readonly type: string;
    readonly method: string;
}
export interface CilBytes { readonly rows: readonly number[] }
export interface CilProject {
    readonly printed: {
        readonly assembly: CilBytes;
        readonly lines: { readonly bytes: CilBytes };
    };
    readonly project: string | null;
    readonly exports: readonly CilExport[];
}
export interface CilDiagnostic {
    readonly code: TargetCode;
    readonly message: string;
    readonly site: { readonly path: string; readonly start: number } | null;
}
export type CilEmission =
    | { readonly project: CilProject; readonly diagnostic: null }
    | { readonly project: null; readonly diagnostic: CilDiagnostic };

export function createOptions(name: string): CilOptions;
export function referAssembly(options: CilOptions, name: string, major: number, high: number, low: number): void;
export function linkFunction(options: CilOptions, id: string, assembly: string, space: string, type: string, method: string): void;
export function emitCil(program: Program, options: CilOptions): CilEmission;
