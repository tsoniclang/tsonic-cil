import { print, printFloat, printTruth } from "console";

// Nine numbers in place, so a product is a result that the caller gives an address for.
class Matrix {
    a: float64; b: float64; c: float64;
    d: float64; e: float64; f: float64;
    g: float64; h: float64; i: float64;

    constructor(a: float64, b: float64, c: float64, d: float64, e: float64, f: float64, g: float64, h: float64, i: float64) {
        this.a = a; this.b = b; this.c = c;
        this.d = d; this.e = e; this.f = f;
        this.g = g; this.h = h; this.i = i;
    }

    times(other: Matrix): Matrix {
        return new Matrix(
            this.a * other.a + this.b * other.d + this.c * other.g, this.a * other.b + this.b * other.e + this.c * other.h, this.a * other.c + this.b * other.f + this.c * other.i,
            this.d * other.a + this.e * other.d + this.f * other.g, this.d * other.b + this.e * other.e + this.f * other.h, this.d * other.c + this.e * other.f + this.f * other.i,
            this.g * other.a + this.h * other.d + this.i * other.g, this.g * other.b + this.h * other.e + this.i * other.h, this.g * other.c + this.h * other.f + this.i * other.i,
        );
    }

    trace(): float64 { return this.a + this.e + this.i; }

    scale(this: mut<Matrix>, factor: float64): void {
        this.a *= factor;
        this.e *= factor;
        this.i *= factor;
    }
}

const start: Matrix = new Matrix(0.5, 0.25, 0.25, 0.25, 0.5, 0.25, 0.25, 0.25, 0.5);

function power(base: Matrix, exponent: int32): Matrix {
    let result = new Matrix(1, 0, 0, 0, 1, 0, 0, 0, 1);
    for (let step: int32 = 0; step < exponent; step += 1) result = result.times(base);
    return move(result);
}

export function main(): void {
    print("matrix");
    let result = power(start, 50);
    printFloat(result.trace());
    result.scale(2);
    printFloat(result.trace());
    printTruth(result.trace() > 1.9999);
}
