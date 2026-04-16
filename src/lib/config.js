import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ensureDir, readJson, writeJson } from "./fs.js";

const DEFAULT_TARGETS = ["codex", "claude", "cursor"];
const moduleDir = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(moduleDir, "..", "..");
const bundledRegistry = path.join(projectRoot, "registry");

export function runtimePaths() {
  const rootDir = path.join(os.homedir(), ".skillsctl");
  return {
    rootDir,
    cacheDir: path.join(rootDir, "cache"),
    configPath: path.join(rootDir, "config.json"),
    statePath: path.join(rootDir, "state.json")
  };
}

export function createDefaultConfig(overrides = {}) {
  const runtime = runtimePaths();
  return {
    registry: overrides.registry ?? bundledRegistry,
    targets: overrides.targets?.length ? overrides.targets : DEFAULT_TARGETS,
    runtime
  };
}

export async function loadConfig() {
  const runtime = runtimePaths();
  const existing = await readJson(runtime.configPath);
  if (!existing) {
    const config = createDefaultConfig();
    await saveConfig(config);
    return config;
  }
  return {
    ...existing,
    runtime
  };
}

export async function saveConfig(config) {
  await ensureDir(config.runtime.rootDir);
  await ensureDir(config.runtime.cacheDir);
  await writeJson(config.runtime.configPath, config);
}
