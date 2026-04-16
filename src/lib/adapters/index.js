import { CodexAdapter } from "./codex.js";
import { ClaudeAdapter } from "./claude.js";
import { CursorAdapter } from "./cursor.js";

const FACTORIES = {
  codex: () => new CodexAdapter(),
  claude: () => new ClaudeAdapter(),
  cursor: () => new CursorAdapter()
};

export function createAdapters(config) {
  return config.targets.map((target) => {
    const factory = FACTORIES[target];
    if (!factory) {
      throw new Error(`Unsupported target: ${target}`);
    }
    return factory();
  });
}
