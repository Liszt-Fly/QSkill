import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";

export async function ensureDir(dirPath) {
  await fs.mkdir(dirPath, { recursive: true });
}

export async function pathExists(targetPath) {
  try {
    await fs.access(targetPath);
    return true;
  } catch {
    return false;
  }
}

export async function readJson(filePath) {
  if (!(await pathExists(filePath))) {
    return null;
  }
  const content = await fs.readFile(filePath, "utf8");
  return JSON.parse(content);
}

export async function writeJson(filePath, value) {
  await ensureDir(path.dirname(filePath));
  await fs.writeFile(filePath, `${JSON.stringify(value, null, 2)}\n`, "utf8");
}

export async function removePath(targetPath) {
  await fs.rm(targetPath, { recursive: true, force: true });
}

export async function copyDir(sourceDir, destinationDir) {
  await ensureDir(path.dirname(destinationDir));
  await fs.cp(sourceDir, destinationDir, {
    recursive: true,
    force: true
  });
}

export async function listDirectories(rootDir) {
  if (!(await pathExists(rootDir))) {
    return [];
  }
  const entries = await fs.readdir(rootDir, { withFileTypes: true });
  return entries.filter((entry) => entry.isDirectory()).map((entry) => path.join(rootDir, entry.name));
}

export async function digestString(value) {
  return crypto.createHash("sha1").update(value).digest("hex");
}

export async function digestDirectory(rootDir) {
  if (!(await pathExists(rootDir))) {
    return null;
  }
  const parts = [];
  await walk(rootDir, rootDir, parts);
  return crypto.createHash("sha1").update(parts.join("\n")).digest("hex");
}

async function walk(rootDir, currentDir, parts) {
  const entries = await fs.readdir(currentDir, { withFileTypes: true });
  for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name))) {
    const fullPath = path.join(currentDir, entry.name);
    const relativePath = path.relative(rootDir, fullPath);
    if (entry.isDirectory()) {
      parts.push(`dir:${relativePath}`);
      await walk(rootDir, fullPath, parts);
      continue;
    }
    const content = await fs.readFile(fullPath);
    const digest = crypto.createHash("sha1").update(content).digest("hex");
    parts.push(`file:${relativePath}:${digest}`);
  }
}
