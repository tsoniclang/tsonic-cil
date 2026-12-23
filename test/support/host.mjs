import { spawn } from "node:child_process";
import { mkdir } from "node:fs/promises";
import { createInterface } from "node:readline";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { dotnet, dotnetCommand } from "./dotnet.mjs";

const project = fileURLToPath(new URL("host/host.csproj", import.meta.url));

// Starts the program that reads compiled assemblies.
export async function startHost() {
    const made = resolve(".temp/host");
    await mkdir(made, { recursive: true });
    const built = await dotnet("build", project, "-c", "Release", "-nologo", "-v", "quiet", "--artifacts-path", made, "-nodeReuse:false", "-p:UseSharedCompilation=false");
    if (built.code !== 0) throw new Error(built.out + built.error);
    const child = spawn(dotnetCommand, [join(made, "bin", "host", "release", "host.dll")], { stdio: ["pipe", "pipe", "inherit"] });
    const lines = createInterface({ input: child.stdout })[Symbol.asyncIterator]();
    async function ask(row) {
        child.stdin.write(JSON.stringify(row) + "\n");
        const { value, done } = await lines.next();
        if (done) throw new Error("The program ended at " + row.file);
        return JSON.parse(value);
    }
    return {
        // Calls functions with the JIT: rows with { type, method, with }. It gives { gives }, { throws } or {} for each.
        async call(file, calls) {
            const results = await ask({ file, calls });
            const broken = results.find(row => row.broken !== undefined);
            if (broken !== undefined) throw new Error(broken.broken);
            return results;
        },
        // The assembly as text.
        list(file) { return ask({ file }); },
        stop() { child.stdin.end(); },
    };
}
