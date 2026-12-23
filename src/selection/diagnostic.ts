import type { Origin } from "@core/origin";
import type { ImplicitlyCopyable, uint32 } from "@platform/core";
import type { Program } from "@program/program";

class TargetCode implements ImplicitlyCopyable {
    readonly label: string;

    constructor(label: string) { this.label = label; }
}

export type { TargetCode };

// A link is missing, double or does not fit the closed types.
export const codeLink = new TargetCode("CIL02");

export class SourceSite implements ImplicitlyCopyable {
    readonly path: string;
    readonly start: uint32;

    constructor(path: string, start: uint32) {
        this.path = path;
        this.start = start;
    }
}

export function siteOf(program: Program, origin: Origin): SourceSite {
    const site = program.site(origin);
    return new SourceSite(program.rows.modules.at(site.module).path, site.start);
}

// Why a program cannot be translated.
export class CilDiagnostic implements ImplicitlyCopyable {
    readonly code: string;
    readonly message: string;
    readonly site: SourceSite | null;

    constructor(code: TargetCode, message: string, site: SourceSite | null) {
        this.code = code.label;
        this.message = message;
        this.site = site;
    }
}
