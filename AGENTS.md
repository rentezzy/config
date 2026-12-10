# Agent rules

- NEVER run commands that apply the configuration: `mac apply|add|rm|up|prune|clean` without `--dry-run`, `mise bootstrap` (without `plan`, `status` or `--dry-run`), `mise dot apply`, `mise bootstrap packages apply|upgrade|prune`, `mise bootstrap macos defaults apply`. The user applies changes themselves.
- Verify changes with `mac --json`, `mac doctor`, `mac <command> --dry-run`, `mise bootstrap plan`, `mise bootstrap --dry-run`, `mise dot status`, `mise dot diff` and `mise bootstrap macos defaults status`.
- `programs/<app>/` files are symlinked into `~` by the `[dotfiles]` table in `programs/mise/config.toml`, so editing them changes the live machine. A new file needs an entry there.
- `bin/mac` is compiled from `cli/`. After editing `cli/*.ts`, run `mise run build` and commit both.
