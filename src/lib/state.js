import { runtimePaths } from "./config.js";
import { ensureDir, readJson, writeJson } from "./fs.js";

export async function ensureRuntimeDirs() {
  const runtime = runtimePaths();
  await ensureDir(runtime.rootDir);
  await ensureDir(runtime.cacheDir);
}

export async function readState() {
  const runtime = runtimePaths();
  return (
    (await readJson(runtime.statePath)) ?? {
      version: 1,
      updatedAt: null,
      targets: {}
    }
  );
}

export async function writeState(state) {
  const runtime = runtimePaths();
  await writeJson(runtime.statePath, state);
}
