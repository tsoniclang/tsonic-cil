import { printInteger } from "console";

export class Pixel {
    red: int32;

    constructor(red: int32) {
        this.red = red;
    }
}

function advance(target: mut<int32>): void {
    target += 1;
}

export function tick(pixel: mut<Pixel>): int32 {
    advance(pixel.red);
    return pixel.red;
}

export function main(): void {
    let pixel = new Pixel(41);
    printInteger(int64(tick(pixel)));
    printInteger(int64(tick(pixel)));
}
