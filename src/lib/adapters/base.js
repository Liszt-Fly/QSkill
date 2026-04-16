import path from "node:path";
import { copyDir, digestDirectory, ensureDir, listDirectories, pathExists, readJson, removePath, writeJson } from "../fs.js";

export class BaseAdapter {
  constructor(target, skillsDir) {
    this.target = target;
    this.skillsDir = skillsDir;
  }

  async detect() {
    const exists = await pathExists(this.skillsDir);
    return {
      available: exists,
      skillsDir: exists ? this.skillsDir : null,
      message: exists ? null : `missing ${this.skillsDir}`
    };
  }

  async listInstalled() {
    if (!(await pathExists(this.skillsDir))) {
      return [];
    }
    const dirs = await listDirectories(this.skillsDir);
    const results = [];
    for (const dir of dirs) {
      const meta = (await readJson(path.join(dir, ".skillsctl.json"))) ?? {};
      results.push({
        id: path.basename(dir),
        path: dir,
        version: meta.version ?? "unknown",
        managedBy: meta.managedBy ?? "external",
        digest: await digestDirectory(dir)
      });
    }
    return results;
  }

  async apply(plan) {
    if (!(await pathExists(this.skillsDir))) {
      return;
    }
    await ensureDir(this.skillsDir);
    for (const operation of plan.operations) {
      if (operation.action === "skip" || operation.action === "skip-missing-target") {
        continue;
      }
      if (operation.action === "delete") {
        await removePath(operation.destination);
        continue;
      }
      await removePath(operation.destination);
      await copyDir(operation.sourceDir, operation.destination);
      await writeJson(path.join(operation.destination, ".skillsctl.json"), {
        managedBy: "skillsctl",
        target: this.target,
        id: operation.skill.id,
        version: operation.skill.version,
        registryChecksum: operation.skill.checksum
      });
    }
  }
}
