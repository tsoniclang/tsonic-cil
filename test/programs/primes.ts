import { print, printInteger, printTruth } from "console";

function isPrime(value: int32): boolean {
    if (value < 2) return false;
    for (let divisor: int32 = 2; divisor * divisor <= value; divisor += 1) {
        if (value % divisor === 0) return false;
    }
    return true;
}

function count(limit: int32): int32 {
    let found: int32 = 0;
    let value: int32 = 0;
    while (true) {
        value += 1;
        if (value > limit) break;
        if (!isPrime(value)) continue;
        found += 1;
    }
    return found;
}

export function main(): void {
    print("primes");
    for (let value: int32 = 1; value <= 20; value += 1) if (isPrime(value)) printInteger(int64(value));
    printInteger(int64(count(1_000_000)));
    printTruth(isPrime(7919) && !isPrime(7917));
}
