import { createDefaultConfig, loadConfig, saveConfig } from "./lib/config.js";
import { ensureRuntimeDirs, readState, writeState } from "./lib/state.js";
import { resolveRegistry } from "./lib/registry.js";
import { createAdapters } from "./lib/adapters/index.js";
import { planOperations, summarizePlan } from "./lib/planner.js";
import { parseCliArgs, printHelp } from "./lib/cli.js";
import { renderTable, printJson } from "./lib/output.js";

export async function runCli(argv) {
  const args = parseCliArgs(argv);

  if (args.help) {
    printHelp();
    return 0;
  }

  await ensureRuntimeDirs();

  switch (args.command) {
    case "init":
      return handleInit(args);
    case "list":
      return handleList(args);
    case "status":
      return handleStatus(args);
    case "doctor":
      return handleDoctor(args);
    case "diff":
      return handleDiff(args);
    case "sync":
      return handleSync(args);
    case "install":
      return handleInstall(args);
    default:
      printHelp();
      return args.command ? 1 : 0;
  }
}

async function handleInit(args) {
  const config = createDefaultConfig({
    registry: args.flags.registry,
    targets: parseTargets(args.flags.targets)
  });
  await saveConfig(config);
  if (args.flags.json) {
    printJson(config);
  } else {
    console.log(`Initialized config at ${config.runtime.configPath}`);
    console.log(`Registry: ${config.registry}`);
    console.log(`Targets: ${config.targets.join(", ")}`);
  }
  return 0;
}

async function handleList(args) {
  const config = await loadConfig();
  const registry = await resolveRegistry(config.registry);
  const rows = registry.skills.map((skill) => ({
    id: skill.id,
    version: skill.version,
    targets: skill.targets.map((target) => target.target).join(","),
    description: skill.description
  }));

  if (args.flags.json) {
    printJson({
      registry: registry.source,
      skills: rows
    });
  } else {
    console.log(`Registry: ${registry.source}`);
    console.log(renderTable(rows, ["id", "version", "targets", "description"]));
  }
  return 0;
}

async function handleStatus(args) {
  const config = await loadConfig();
  const adapters = createAdapters(config);
  const state = await readState();
  const rows = [];

  for (const adapter of adapters) {
    const env = await adapter.detect();
    const installed = await adapter.listInstalled();
    rows.push({
      target: adapter.target,
      available: env.available ? "yes" : "no",
      skillsDir: env.skillsDir ?? "-",
      installedCount: String(installed.length),
      stateRevision: state.targets[adapter.target]?.registryRevision ?? "-"
    });
  }

  if (args.flags.json) {
    printJson({ state, targets: rows });
  } else {
    console.log(renderTable(rows, ["target", "available", "skillsDir", "installedCount", "stateRevision"]));
  }

  return 0;
}

async function handleDoctor(args) {
  const config = await loadConfig();
  const adapters = createAdapters(config);
  const diagnostics = [];

  for (const adapter of adapters) {
    const env = await adapter.detect();
    diagnostics.push({
      target: adapter.target,
      status: env.available ? "ok" : "missing",
      skillsDir: env.skillsDir ?? "-",
      message: env.message ?? (env.available ? "ready" : "target path not found")
    });
  }

  if (args.flags.json) {
    printJson({ diagnostics });
  } else {
    console.log(renderTable(diagnostics, ["target", "status", "skillsDir", "message"]));
  }
  return diagnostics.some((item) => item.status !== "ok") ? 1 : 0;
}

async function handleDiff(args) {
  const prepared = await prepareExecution(args, {
    allowSkillFilter: false,
    reconcileDeletes: true
  });
  const summary = summarizePlan(prepared.plan);

  if (args.flags.json) {
    printJson({
      registry: prepared.registry.source,
      revision: prepared.registry.revision,
      plan: prepared.plan,
      summary
    });
  } else {
    console.log(`Registry: ${prepared.registry.source}`);
    console.log(`Revision: ${prepared.registry.revision}`);
    console.log(renderTable(summary.rows, ["target", "create", "update", "delete", "skip"]));
  }

  return summary.hasChanges ? 2 : 0;
}

async function handleSync(args) {
  const prepared = await prepareExecution(args, {
    allowSkillFilter: true,
    reconcileDeletes: true
  });
  const summary = summarizePlan(prepared.plan);

  if (args.flags["dry-run"]) {
    if (args.flags.json) {
      printJson({
        registry: prepared.registry.source,
        revision: prepared.registry.revision,
        plan: prepared.plan,
        summary
      });
    } else {
      console.log(renderTable(summary.rows, ["target", "create", "update", "delete", "skip"]));
    }
    return 0;
  }

  for (const adapterPlan of prepared.plan) {
    await prepared.adapterMap.get(adapterPlan.target).apply(adapterPlan);
  }

  const nextState = await buildCurrentState(prepared.registry.revision, prepared.adapterMap);
  await writeState(nextState);

  if (args.flags.json) {
    printJson({
      applied: true,
      revision: prepared.registry.revision,
      summary
    });
  } else {
    console.log("Applied sync plan.");
    console.log(renderTable(summary.rows, ["target", "create", "update", "delete", "skip"]));
  }
  return 0;
}

async function handleInstall(args) {
  const prepared = await prepareExecution(args, {
    allowSkillFilter: true,
    reconcileDeletes: false
  });
  const summary = summarizePlan(prepared.plan);

  if (args.flags["dry-run"]) {
    if (args.flags.json) {
      printJson({
        registry: prepared.registry.source,
        revision: prepared.registry.revision,
        plan: prepared.plan,
        summary
      });
    } else {
      console.log(renderTable(summary.rows, ["target", "create", "update", "delete", "skip"]));
    }
    return 0;
  }

  for (const adapterPlan of prepared.plan) {
    await prepared.adapterMap.get(adapterPlan.target).apply(adapterPlan);
  }

  const nextState = await buildCurrentState(prepared.registry.revision, prepared.adapterMap);
  await writeState(nextState);

  if (args.flags.json) {
    printJson({
      applied: true,
      revision: prepared.registry.revision,
      summary
    });
  } else {
    console.log("Installed requested skills.");
    console.log(renderTable(summary.rows, ["target", "create", "update", "delete", "skip"]));
  }
  return 0;
}

async function prepareExecution(args, options) {
  const config = await loadConfig();
  const registry = await resolveRegistry(args.flags.registry ?? config.registry);
  const adapters = createAdapters({
    ...config,
    targets: parseTargets(args.flags.targets) ?? config.targets
  });
  const adapterMap = new Map(adapters.map((adapter) => [adapter.target, adapter]));
  const selectedSkills = options.allowSkillFilter ? selectSkills(args.positionals, registry.skills) : registry.skills;
  const plan = [];

  for (const adapter of adapters) {
    const env = await adapter.detect();
    const actual = await adapter.listInstalled();
    plan.push(
      await planOperations({
        adapter,
        env,
        desiredSkills: selectedSkills,
        actualSkills: actual,
        registryRoot: registry.rootDir,
        registryRevision: registry.revision,
        reconcileDeletes: options.reconcileDeletes
      })
    );
  }

  return {
    config,
    registry,
    plan,
    adapterMap
  };
}

async function buildCurrentState(registryRevision, adapterMap) {
  const timestamp = new Date().toISOString();
  const targets = {};

  for (const [target, adapter] of adapterMap.entries()) {
    const managedSkills = (await adapter.listInstalled())
      .filter((skill) => skill.managedBy === "skillsctl")
      .map((skill) => ({
        id: skill.id,
        version: skill.version,
        destination: skill.path
      }));

    targets[target] = {
      registryRevision,
      updatedAt: timestamp,
      managedSkills
    };
  }

  return {
    version: 1,
    updatedAt: timestamp,
    targets
  };
}

function parseTargets(rawTargets) {
  if (!rawTargets) {
    return undefined;
  }
  return String(rawTargets)
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);
}

function selectSkills(requestedIds, skills) {
  if (!requestedIds.length) {
    return skills;
  }
  const byId = new Map(skills.map((skill) => [skill.id, skill]));
  return requestedIds.map((id) => {
    const skill = byId.get(id);
    if (!skill) {
      throw new Error(`Unknown skill: ${id}`);
    }
    return skill;
  });
}
