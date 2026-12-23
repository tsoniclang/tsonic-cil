import type { Facts } from "@core/verified";
import { Release, type ReleaseListId } from "@core/release";
import { is } from "@platform/core";

// Whether all releases of the list only give storage back. .NET does that without a call.
export function plainRelease(facts: Facts, list: ReleaseListId): boolean {
    let next: ReleaseListId | null = list;
    while (next !== null) {
        const row = facts.lists.at(next);
        const step = facts.releases.at(row.step);
        if (!is<Release>(step) || !step.plain) return false;
        next = row.rest;
    }
    return true;
}
