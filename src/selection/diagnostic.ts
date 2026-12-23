import { Id } from "@base/id";
import type { ClosureKey, ExternalKey, InstanceKey, ModuleConstantKey } from "@core/key";
import type { Origin } from "@core/origin";
import type { CallSignature } from "@core/signature";
import type { Slot } from "@core/slot";
import type { Verified } from "@core/verified";
import type { ImplicitlyCopyable, uint32 } from "@platform/core";
import type { Program } from "@program/program";
import type { Sizes } from "../layout/size.js";

class TargetCode implements ImplicitlyCopyable {
    readonly label: string;

    constructor(label: string) { this.label = label; }
}

export type { TargetCode };

// A link is missing, double or does not fit the closed types.
export const codeLink = new TargetCode("CIL02");

// A value does not fit in the 65535 byte limit.
export const codeSize = new TargetCode("CIL01");

const sizeMessage = "A value does not fit in 65535 bytes";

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

function checkSize(program: Program, origin: Origin, over: boolean): CilDiagnostic | null {
    return over ? new CilDiagnostic(codeSize, sizeMessage, siteOf(program, origin)) : null;
}

function signatureDiagnostic(program: Program, sizes: Sizes, signature: CallSignature, origin: Origin): CilDiagnostic | null {
    const count = signature.inputs.count;
    for (let position: uint32 = 0; position < count; position += 1) {
        const input = program.rows.inputs.at(program.rows.pool.at(signature.inputs, position));
        const diagnostic = checkSize(program, origin, sizes.invalid(input.type));
        if (diagnostic !== null) return diagnostic;
    }
    return checkSize(program, origin, sizes.invalid(signature.result));
}

function slotsDiagnostic(program: Program, sizes: Sizes, code: Verified, origin: Origin): CilDiagnostic | null {
    const count = code.body.rows.slots.count();
    for (let position: uint32 = 0; position < count; position += 1) {
        const slot = code.body.rows.slots.at(new Id<Slot>(position));
        const name = slot.name;
        const slotOrigin = name === null ? origin : name.origin;
        const diagnostic = checkSize(program, slotOrigin, sizes.invalid(slot.type));
        if (diagnostic !== null) return diagnostic;
    }
    return null;
}

function bodyDiagnostic(program: Program, sizes: Sizes, origin: Origin, signature: CallSignature, code: Verified): CilDiagnostic | null {
    const signatureResult = signatureDiagnostic(program, sizes, signature, origin);
    if (signatureResult !== null) return signatureResult;
    return slotsDiagnostic(program, sizes, code, origin);
}

// The first use of a value that does not fit its layout.
export function sizeDiagnostic(program: Program, sizes: Sizes): CilDiagnostic | null {
    const instanceCount = program.rows.instances.count();
    for (let position: uint32 = 0; position < instanceCount; position += 1) {
        const instance = program.rows.instances.at(new Id<InstanceKey>(position));
        const diagnostic = bodyDiagnostic(program, sizes, instance.origin, instance.signature, instance.code);
        if (diagnostic !== null) return diagnostic;
    }
    const closureCount = program.rows.closures.count();
    for (let position: uint32 = 0; position < closureCount; position += 1) {
        const closure = program.rows.closures.at(new Id<ClosureKey>(position));
        const diagnostic = bodyDiagnostic(program, sizes, closure.origin, closure.signature, closure.code);
        if (diagnostic !== null) return diagnostic;
    }
    const externalCount = program.rows.externals.count();
    for (let position: uint32 = 0; position < externalCount; position += 1) {
        const external = program.rows.externals.at(new Id<ExternalKey>(position));
        const diagnostic = signatureDiagnostic(program, sizes, external.signature, external.origin);
        if (diagnostic !== null) return diagnostic;
    }
    const constantCount = program.rows.moduleConstants.count();
    for (let position: uint32 = 0; position < constantCount; position += 1) {
        const constant = program.rows.moduleConstants.at(new Id<ModuleConstantKey>(position));
        const diagnostic = checkSize(program, constant.origin, sizes.invalid(constant.type));
        if (diagnostic !== null) return diagnostic;
    }
    return null;
}
