import { Bytes } from "./bytes.js";

// The value of an attribute without inputs.
export function emptyAttribute(): Bytes {
    let bytes = new Bytes();
    bytes.half(1);
    bytes.half(0);
    return bytes;
}
