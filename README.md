# skillsctl

`skillsctl` is a registry-driven CLI for installing and syncing reusable agent skills across Codex, Claude Code, and Cursor.

## Commands

```bash
skillsctl init
skillsctl list
skillsctl status
skillsctl doctor
skillsctl diff
skillsctl sync
skillsctl install sample-codex-helper
```

## Registry

By default, the CLI uses the bundled example registry in [`registry/`](./registry). You can point it at:

- A local directory containing `registry.json`
- A remote Git repository URL

## State

The CLI writes runtime state under `~/.skillsctl/`:

- `config.json`
- `state.json`
- `cache/`

## Notes

- `sync` and `install` are declaration-driven and only manage files recorded in state.
- `--dry-run` prints the plan without mutating local target directories.
- Cursor support is adapter-based and will report missing install paths rather than failing hard.
