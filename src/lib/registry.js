import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { digestString, pathExists, readJson } from "./fs.js";

const execFileAsync = promisify(execFile);

export async function resolveRegistry(source) {
  if (!source) {
    throw new Error("Registry source is required.");
  }

  if (looksLikeGitUrl(source)) {
    return resolveGitRegistry(source);
  }

  return resolveFilesystemRegistry(source);
}

async function resolveFilesystemRegistry(source) {
  const rootDir = path.resolve(source);
  const registryPath = path.join(rootDir, "registry.json");
  const registry = await readJson(registryPath);
  if (!registry) {
    throw new Error(`Registry file not found: ${registryPath}`);
  }
  return {
    source: rootDir,
    rootDir,
    revision: await readDirectoryRevision(rootDir),
    skills: registry.skills
  };
}

async function resolveGitRegistry(source) {
  const cacheRoot = path.join(os.homedir(), ".skillsctl", "cache", "registries");
  const cacheDir = path.join(cacheRoot, await digestString(source));
  if (!(await pathExists(cacheDir))) {
    await fs.mkdir(cacheRoot, { recursive: true });
    await execFileAsync("git", ["clone", "--depth", "1", source, cacheDir]);
  } else {
    await execFileAsync("git", ["-C", cacheDir, "pull", "--ff-only"]);
  }

  const registry = await readJson(path.join(cacheDir, "registry.json"));
  if (!registry) {
    throw new Error(`Registry file not found after fetching ${source}`);
  }

  const { stdout } = await execFileAsync("git", ["-C", cacheDir, "rev-parse", "HEAD"]);
  return {
    source,
    rootDir: cacheDir,
    revision: stdout.trim(),
    skills: registry.skills
  };
}

function looksLikeGitUrl(value) {
  return /^(https?:\/\/|git@|ssh:\/\/|git:\/\/)/.test(value) || value.endsWith(".git");
}

async function readDirectoryRevision(rootDir) {
  const stat = await fs.stat(path.join(rootDir, "registry.json"));
  return `fs-${stat.mtimeMs}`;
}
