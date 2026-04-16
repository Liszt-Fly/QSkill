import os from "node:os";
import path from "node:path";
import { BaseAdapter } from "./base.js";

export class CursorAdapter extends BaseAdapter {
  constructor() {
    super("cursor", path.join(os.homedir(), ".config", "Cursor", "User", "skills"));
  }
}
