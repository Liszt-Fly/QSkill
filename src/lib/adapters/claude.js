import os from "node:os";
import path from "node:path";
import { BaseAdapter } from "./base.js";

export class ClaudeAdapter extends BaseAdapter {
  constructor() {
    super("claude", path.join(os.homedir(), ".claude", "skills"));
  }
}
