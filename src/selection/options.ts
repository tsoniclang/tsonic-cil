import { appendRow, createList, type List } from "@platform/list";
import type { ImplicitlyCopyable, mut, uint32 } from "@platform/core";

// Where .NET has a function without a body: a static method.
export class LinkRow implements ImplicitlyCopyable {
    // The id of the function that its library states.
    readonly id: string;
    readonly assembly: string;
    readonly space: string;
    readonly type: string;
    readonly method: string;

    constructor(id: string, assembly: string, owner: OwnerName, method: string) {
        this.id = id;
        this.assembly = assembly;
        this.space = owner.space;
        this.type = owner.type;
        this.method = method;
    }
}

export class OwnerName implements ImplicitlyCopyable {
    readonly space: string;
    readonly type: string;

    constructor(space: string, type: string) {
        this.space = space;
        this.type = type;
    }
}

// The version and the public key token of an assembly that links refer to.
export class AssemblyRow implements ImplicitlyCopyable {
    readonly name: string;
    readonly major: uint32;
    readonly high: uint32;
    readonly low: uint32;

    constructor(name: string, major: uint32, high: uint32, low: uint32) {
        this.name = name;
        this.major = major;
        this.high = high;
        this.low = low;
    }
}

// What the caller selects before a program is translated.
export class CilOptions {
    // The name of the assembly.
    readonly name: string;
    links: List<LinkRow>;
    assemblies: List<AssemblyRow>;

    constructor(name: string) {
        this.name = name;
        this.links = createList<LinkRow>();
        this.assemblies = createList<AssemblyRow>();
    }

    link(this: mut<CilOptions>, row: LinkRow): void { appendRow(this.links, row); }
    refer(this: mut<CilOptions>, row: AssemblyRow): void { appendRow(this.assemblies, row); }
}
