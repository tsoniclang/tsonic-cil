import { execFile } from "node:child_process";
import { writeFile } from "node:fs/promises";
import { join } from "node:path";

const root = process.env.DOTNET_ROOT;
export const dotnetCommand = root ? join(root, "dotnet") : "dotnet";
const env = { ...process.env, DOTNET_CLI_TELEMETRY_OPTOUT: "1", DOTNET_NOLOGO: "1" };

// Runs a program to its end: { code, out, error }.
export function run(file, args, options = {}) {
    return new Promise(done => {
        const child = execFile(file, args, { env, maxBuffer: 1 << 26, timeout: 280_000, ...options }, (failure, out, error) =>
            done({ code: child.exitCode ?? failure?.signal, out, error }));
    });
}

export function dotnet(...args) { return run(dotnetCommand, args); }

// Runs an assembly with the JIT.
export async function start(folder, name) {
    const config = { runtimeOptions: { tfm: "net11.0", framework: { name: "Microsoft.NETCore.App", version: "11.0.0" } } };
    await writeFile(join(folder, name + ".runtimeconfig.json"), JSON.stringify(config));
    return await dotnet("exec", join(folder, name + ".dll"));
}

// Makes a native program. The result is its path.
export async function publish(folder, name) {
    const { code, out, error } = await dotnet("publish", join(folder, name + ".csproj"), "-nologo", "-v", "quiet", "-nodeReuse:false", "-p:UseSharedCompilation=false", "-o", join(folder, "native"));
    if (code !== 0) throw new Error(out + error);
    return join(folder, "native", name);
}
