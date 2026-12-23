import type { ImplicitlyCopyable, uint32 } from "@platform/core";
import type { Content } from "./shape.js";
import type { Sizes } from "./size.js";

// Up to this size a value is passed and returned as it is, in registers.
const small: uint32 = 16;

class Passing implements ImplicitlyCopyable {
    readonly label: string;

    constructor(label: string) { this.label = label; }
    same(other: Passing): boolean { return this.label === other.label; }
}

export type { Passing };

export const passValue = new Passing("value");
// An input: the address of a slot that the caller gives up. A result: the address that it is written to, as the last input.
export const passAddress = new Passing("address");

export function passingOf(sizes: Sizes, content: Content): Passing {
    return !content.mode.owned() || sizes.of(content.type) <= small ? passValue : passAddress;
}
