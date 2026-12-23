import { execFile } from "node:child_process";
import { copyFile, mkdir } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

const project = fileURLToPath(new URL("../runtime/Runtime.csproj", import.meta.url));

// Compiles the runtime and copies the assembly into `directory`. `dotnet` is the one of the path or of DOTNET_ROOT.
export async function buildRuntime(directory) {
    const root = process.env.DOTNET_ROOT;
    const output = join(directory, "runtime");
    const made = join(directory, "..", "runtime");
    await mkdir(output, { recursive: true });
    await promisify(execFile)(root ? join(root, "dotnet") : "dotnet",
        ["build", project, "-c", "Release", "-nologo", "-v", "quiet", "--artifacts-path", made, "-nodeReuse:false", "-p:UseSharedCompilation=false"],
        { env: { ...process.env, DOTNET_CLI_TELEMETRY_OPTOUT: "1", DOTNET_NOLOGO: "1" } });
    await copyFile(join(made, "bin", "Runtime", "release", "Tsonic.Runtime.dll"), join(output, "Tsonic.Runtime.dll"));
}
