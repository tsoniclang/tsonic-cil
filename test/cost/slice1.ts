import { now, printFloat, printInteger } from "console";

function countPrimes(limit: int32): int32 {
    let found: int32 = 0;
    for (let value: int32 = 2; value <= limit; value += 1) {
        let prime = true;
        for (let divisor: int32 = 2; divisor * divisor <= value; divisor += 1) {
            if (value % divisor === 0) {
                prime = false;
                break;
            }
        }
        if (prime) found += 1;
    }
    return found;
}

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
}

function power(rounds: int32): float64 {
    const base = new Matrix(0.5, 0.25, 0.25, 0.25, 0.5, 0.25, 0.25, 0.25, 0.5);
    let result = new Matrix(1, 0, 0, 0, 1, 0, 0, 0, 1);
    for (let step: int32 = 0; step < rounds; step += 1) result = result.times(base);
    return result.a + result.e + result.i;
}

class Pixel {
    red: int32;

    constructor(red: int32) { this.red = red; }
}

function advance(target: mut<int32>, step: int32): void { target = (target ^ step) * 31; }

function change(rounds: int32): int32 {
    let pixel = new Pixel(41);
    for (let step: int32 = 0; step < rounds; step += 1) advance(pixel.red, step);
    return pixel.red;
}

class Point implements ImplicitlyCopyable {
    x: float64; y: float64;

    constructor(x: float64, y: float64) { this.x = x; this.y = y; }
    plus(other: Point): Point { return new Point(this.x + other.x, this.y + other.y); }
    times(factor: float64): Point { return new Point(this.x * factor, this.y * factor); }
}

function points(rounds: int32): float64 {
    let place = new Point(0, 1);
    const step = new Point(0.25, 0.5);
    for (let round: int32 = 0; round < rounds; round += 1) place = place.plus(step).times(0.5);
    return place.x + place.y;
}

function collatz(limit: int64): int64 {
    let longest: int64 = 0;
    for (let start: int64 = 1; start < limit; start += 1) {
        let value = start;
        let steps: int64 = 0;
        while (value !== 1) {
            value = value % 2 === 0 ? value / 2 : value * 3 + 1;
            steps += 1;
        }
        if (steps > longest) longest = steps;
    }
    return longest;
}

@reference
class Counter {
    count: int32;

    constructor(count: int32) { this.count = count; }
}

function objects(rounds: int32): int32 {
    let sum: int32 = 0;
    for (let round: int32 = 0; round < rounds; round += 1) {
        const counter = new Counter(round);
        sum += counter.count & 7;
    }
    return sum;
}

function fibonacci(value: int32): int32 { return value < 2 ? value : fibonacci(value - 1) + fibonacci(value - 2); }

export function main(): void {
    for (let round: int32 = 0; round < 7; round += 1) {
        const t0 = now();
        printInteger(int64(countPrimes(2_000_000)));
        const t1 = now();
        printFloat(power(20_000_000));
        const t2 = now();
        printInteger(int64(change(200_000_000)));
        const t3 = now();
        printFloat(points(200_000_000));
        const t4 = now();
        printInteger(collatz(1_000_000));
        const t5 = now();
        printInteger(int64(objects(100_000_000)));
        const t6 = now();
        printInteger(int64(fibonacci(40)));
        const t7 = now();
        printInteger(t1 - t0);
        printInteger(t2 - t1);
        printInteger(t3 - t2);
        printInteger(t4 - t3);
        printInteger(t5 - t4);
        printInteger(t6 - t5);
        printInteger(t7 - t6);
    }
}
