import test from "node:test";
import assert from "node:assert/strict";
import { parseCliArgs } from "../src/lib/cli.js";

test("cli parser handles boolean and valued flags", () => {
  const parsed = parseCliArgs([
    "install",
    "sample-codex-helper",
    "--targets",
    "codex,claude",
    "--dry-run",
    "--json"
  ]);

  assert.equal(parsed.command, "install");
  assert.deepEqual(parsed.positionals, ["sample-codex-helper"]);
  assert.equal(parsed.flags.targets, "codex,claude");
  assert.equal(parsed.flags["dry-run"], true);
  assert.equal(parsed.flags.json, true);
});
