// Builds the C++ engine once per source version and runs it per request.
import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmSync,
} from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

const run = promisify(execFile);
const serverDirectory = path.dirname(fileURLToPath(import.meta.url));
const sourceDirectory = path.resolve(serverDirectory, "..", "..", "backend");
const cacheDirectory = path.resolve(serverDirectory, "..", ".cache");
const isWindows = process.platform === "win32";

const sources = ["backend.cpp", "backend_api.cpp"].map((file) =>
  path.join(sourceDirectory, file),
);
const flags = ["-std=c++17", "-O2", "-Wall", "-Wextra", "-pedantic"];
// A static build does not depend on which libstdc++ DLL is first on PATH.
if (isWindows) flags.push("-static");

/** Put the compiler's own folder first so it loads its own DLLs, not Git's. */
function compilerEnvironment(compiler) {
  const env = { ...process.env };
  if (!isWindows) return env;
  const pathKey = Object.keys(env).find((key) => key.toUpperCase() === "PATH");
  const folders = (env[pathKey] ?? "").split(path.delimiter);
  const home = path.isAbsolute(compiler)
    ? path.dirname(compiler)
    : folders.find(
        (folder) => folder && existsSync(path.join(folder, `${compiler}.exe`)),
      );
  if (home) env[pathKey] = [home, ...folders].join(path.delimiter);
  return env;
}

export async function buildEngine() {
  const compiler = process.env.CXX || "g++";
  const hash = createHash("sha256").update(compiler).update(flags.join(" "));
  for (const file of [...sources, path.join(sourceDirectory, "backend.h")]) {
    hash.update(readFileSync(file));
  }
  const name = `engine-${hash.digest("hex").slice(0, 10)}${isWindows ? ".exe" : ""}`;
  const executable = path.join(cacheDirectory, name);
  if (existsSync(executable)) return executable;

  mkdirSync(cacheDirectory, { recursive: true });
  const draft = path.join(
    cacheDirectory,
    `build-${process.pid}${isWindows ? ".exe" : ""}`,
  );
  try {
    await run(compiler, [...flags, ...sources, "-o", draft], {
      timeout: 120_000,
      env: compilerEnvironment(compiler),
    });
  } catch (error) {
    rmSync(draft, { force: true });
    if (error.code === "ENOENT") {
      throw new Error(
        `No C++ compiler found. Install g++ and add it to PATH, or set CXX to your compiler. Tried "${compiler}".`,
      );
    }
    throw new Error(
      `The C++ engine did not compile.\n${error.stderr || error.message}`,
    );
  }
  renameSync(draft, executable);

  for (const file of readdirSync(cacheDirectory)) {
    if (file.startsWith("engine-") && file !== name) {
      try {
        rmSync(path.join(cacheDirectory, file), { force: true });
      } catch {
        // An older server may still be running this build.
      }
    }
  }
  return executable;
}

/** Runs one engine operation and returns its parsed JSON output. */
export async function callEngine(executable, args) {
  let stdout;
  try {
    ({ stdout } = await run(executable, args.map(String), { timeout: 30_000 }));
  } catch (error) {
    // Exit code 2 is the engine rejecting its input, with the reason on stderr.
    if (error.code === 2 && error.stderr)
      throw new InputError(error.stderr.trim());
    throw new Error(`The C++ engine failed to run: ${error.message}`);
  }
  return JSON.parse(stdout);
}

/** The request itself is wrong, so the message is safe and useful to show. */
export class InputError extends Error {}
