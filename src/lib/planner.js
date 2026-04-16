import path from "node:path";
import { digestDirectory } from "./fs.js";

export async function planOperations(input) {
  const desiredForTarget = input.desiredSkills.filter((skill) =>
    skill.targets.some((target) => target.target === input.adapter.target)
  );

  if (!input.env.available) {
    return {
      target: input.adapter.target,
      registryRevision: input.registryRevision,
      operations: desiredForTarget.map((skill) => ({
        action: "skip-missing-target",
        skill,
        reason: input.env.message ?? "target not available"
      }))
    };
  }

  const actualById = new Map(input.actualSkills.map((skill) => [skill.id, skill]));
  const desiredIds = new Set(desiredForTarget.map((skill) => skill.id));
  const operations = [];

  for (const skill of desiredForTarget) {
    const targetRule = skill.targets.find((target) => target.target === input.adapter.target);
    const sourceDir = path.join(input.registryRoot, skill.root);
    const destination = targetRule.destination
      .replace("{skillsDir}", input.env.skillsDir)
      .replace("{id}", skill.id);
    const actual = actualById.get(skill.id);
    const desiredDigest = await digestDirectory(sourceDir);

    if (!actual) {
      operations.push({
        action: "create",
        skill,
        sourceDir,
        destination,
        desiredDigest
      });
      continue;
    }

    if (actual.digest !== desiredDigest || actual.version !== skill.version) {
      operations.push({
        action: "update",
        skill,
        sourceDir,
        destination,
        desiredDigest,
        actualDigest: actual.digest
      });
      continue;
    }

    operations.push({
      action: "skip",
      skill,
      destination,
      desiredDigest
    });
  }

  for (const actual of input.actualSkills) {
    if (input.reconcileDeletes && !desiredIds.has(actual.id) && actual.managedBy === "skillsctl") {
      operations.push({
        action: "delete",
        skill: {
          id: actual.id,
          version: actual.version
        },
        destination: actual.path
      });
    }
  }

  return {
    target: input.adapter.target,
    registryRevision: input.registryRevision,
    operations
  };
}

export function summarizePlan(plan) {
  const rows = plan.map((item) => {
    const counts = {
      create: 0,
      update: 0,
      delete: 0,
      skip: 0
    };
    for (const operation of item.operations) {
      if (operation.action === "create") counts.create += 1;
      if (operation.action === "update") counts.update += 1;
      if (operation.action === "delete") counts.delete += 1;
      if (operation.action === "skip" || operation.action === "skip-missing-target") counts.skip += 1;
    }
    return {
      target: item.target,
      create: String(counts.create),
      update: String(counts.update),
      delete: String(counts.delete),
      skip: String(counts.skip)
    };
  });

  return {
    rows,
    hasChanges: plan.some((item) =>
      item.operations.some((operation) => ["create", "update", "delete"].includes(operation.action))
    )
  };
}
