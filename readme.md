# macOS config

Managed with [mise](https://mise.jdx.dev). Lives at `~/System/config`, next to `~/System/pi`, `~/System/vm` and `~/System/agents.md`, which `mac apply` clones on a new Mac.

- `programs/<app>/` holds each app's files under plain names. `programs/mise/config.toml` declares where each one links into `~`, plus packages, tools, repos, macOS settings and hooks.
- `bin/` is on PATH: `mac`, `hex`, `sync-voice-memos`.
- `cli/` is the source of `mac`.

## New Mac

```bash
xcode-select --install
/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"
git clone https://github.com/rentezzy/config.git ~/System/config
~/System/config/bin/mac apply --only packages
```

Sign in to 1Password, turn on its SSH agent (Settings → Developer), then:

```bash
export SSH_AUTH_SOCK="$HOME/Library/Group Containers/2BUA8C4S2C.com.1password/t/agent.sock"
gh auth login
open -a Spotify    # spicetify needs it to have run once
~/System/config/bin/mac apply --force-dotfiles
```

Open T3 Code, Ardia and Mac Mouse Fix only after this, so they pick up the repo's settings instead of creating their own.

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

Hex installs from the GitHub releases of `rentezzy/hex` as a mise tool, and `programs/hex/postinstall` moves it to `/Applications`. `mac up` updates it with everything else and restarts it, `mac up hex` updates only Hex.

Every command takes `--dry-run` and `--json`. Run `mac <command> --help` for flags.

## Changing the CLI

Edit `cli/*.ts`, then `mise run build` to rebuild `bin/mac` with [scriptc](https://scriptc.dev). The source also runs as is with `node cli/mac.ts`.
