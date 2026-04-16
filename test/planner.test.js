import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { planOperations } from "../src/lib/planner.js";

test("planner creates operations for missing target skills", async () => {
  const result = await planOperations({
    adapter: { target: "codex" },
    env: { available: true, skillsDir: "/tmp/codex-skills" },
    desiredSkills: [
      {
        id: "sample-codex-helper",
        version: "1.0.0",
        root: "skills/sample-codex-helper",
        checksum: "sha256:test",
        targets: [{ target: "codex", destination: "{skillsDir}/{id}" }]
      }
    ],
    actualSkills: [],
    registryRoot: path.resolve("registry"),
    registryRevision: "test-revision"
  });

  assert.equal(result.target, "codex");
  assert.equal(result.operations[0].action, "create");
  assert.match(result.operations[0].destination, /sample-codex-helper$/);
});
