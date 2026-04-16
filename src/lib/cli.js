const BOOLEAN_FLAGS = new Set(["help", "json", "dry-run"]);

export function parseCliArgs(argv) {
  const args = {
    command: argv[0],
    positionals: [],
    flags: {},
    help: false
  };

  for (let index = 1; index < argv.length; index += 1) {
    const token = argv[index];
    if (token === "--help" || token === "-h") {
      args.help = true;
      continue;
    }
    if (!token.startsWith("--")) {
      args.positionals.push(token);
      continue;
    }
    const trimmed = token.slice(2);
    const [name, inlineValue] = trimmed.split("=", 2);
    if (BOOLEAN_FLAGS.has(name)) {
      args.flags[name] = inlineValue ? inlineValue !== "false" : true;
      continue;
    }
    const nextToken = argv[index + 1];
    if (!nextToken || nextToken.startsWith("--")) {
      args.flags[name] = true;
      continue;
    }
    args.flags[name] = nextToken;
    index += 1;
  }

  return args;
}

export function printHelp() {
  console.log(`skillsctl

Usage:
  skillsctl init [--registry <path-or-git-url>] [--targets codex,claude,cursor]
  skillsctl list [--json]
  skillsctl status [--json]
  skillsctl doctor [--json]
  skillsctl diff [--targets codex,claude,cursor] [--json]
  skillsctl sync [--targets codex,claude,cursor] [--dry-run] [--json]
  skillsctl install <skill...> [--targets codex,claude,cursor] [--dry-run] [--json]
`);
}
