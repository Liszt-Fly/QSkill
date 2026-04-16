import os from "node:os";
import path from "node:path";
import { BaseAdapter } from "./base.js";

export class CodexAdapter extends BaseAdapter {
  constructor() {
    super("codex", path.join(os.homedir(), ".codex", "skills"));
  }
}
