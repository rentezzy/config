# macOS config

Managed with [mise](https://mise.jdx.dev). `dotfiles/` mirrors the home folder and `dotfiles/.config/mise/config.toml` declares packages, tools, dotfiles, macOS settings and hooks. `bin/mac` is a small CLI on top of it, built from `cli/`.

## New Mac

```bash
xcode-select --install
git clone https://github.com/rentezzy/config.git ~/config
~/config/bin/mac apply
```

## Day to day

```bash
mac                  # status: drift, updates, repo state
mac apply            # converge this Mac to the config
mac add <name>       # mise tool, then brew formula, then cask
mac rm <name>        # remove from config and uninstall
mac up [name...]     # upgrade everything or just these
mac prune            # uninstall what the config does not declare
mac doctor           # health check with fixes
mac clean            # delete caches and prune podman
```

Every command takes `--dry-run` and `--json`. Run `mac <command> --help` for flags.

## Changing the CLI

Edit `cli/*.ts`, then `mise run build` to rebuild `bin/mac` with [scriptc](https://scriptc.dev). The source also runs as is with `node cli/mac.ts`.
