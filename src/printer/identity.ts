import { zeros } from "@base/uint32-vector";
import { hashPair } from "@platform/words";
import type { ImplicitlyCopyable, mut, uint32 } from "@platform/core";
import type { Bytes } from "../../metadata/bytes.js";

// Sixteen bytes that follow from the contents of a file, so that the same program gives the same files.
export class Identity implements ImplicitlyCopyable {
    readonly first: uint32;
    readonly second: uint32;
    readonly third: uint32;
    readonly fourth: uint32;

    constructor(first: uint32, second: uint32, third: uint32, fourth: uint32) {
        this.first = first;
        // Two groups of bits say how an identity was made: here from contents.
        this.second = (second & 0x0fff_ffff) | 0x8000_0000;
        this.third = (third & 0xffff_ff3f) | 0x80;
        this.fourth = fourth;
    }

    write(output: mut<Bytes>): void {
        output.word(this.first);
        output.word(this.second);
        output.word(this.third);
        output.word(this.fourth);
    }

    // Writes it over zeros that are there already.
    replace(output: mut<Bytes>, place: uint32): void {
        output.replaceWord(place, this.first);
        output.replaceWord(place + 4, this.second);
        output.replaceWord(place + 8, this.third);
        output.replaceWord(place + 12, this.fourth);
    }
}

// The size of the file is a multiple of four.
export function identityOf(file: Bytes): Identity {
    let lanes = zeros(4);
    for (let position: uint32 = 0; position < file.count(); position += 4) {
        const word = file.at(position) | (file.at(position + 1) << 8) | (file.at(position + 2) << 16) | (file.at(position + 3) << 24);
        const lane = (position >> 2) & 3;
        const next = hashPair(lanes.at(lane), word);
        lanes.replace(lane, next);
    }
    let sum: uint32 = 0;
    for (let round: uint32 = 0; round < 8; round += 1) {
        sum = hashPair(sum, lanes.at(round & 3));
        lanes.replace(round & 3, sum);
    }
    return new Identity(lanes.at(0), lanes.at(1), lanes.at(2), lanes.at(3));
}
