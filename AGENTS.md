# Agent rules

- NEVER run `darwin-rebuild switch`, the `switch` alias, `darwin-rebuild build`, `nix build` or any other command that builds or activates the configuration. The user applies changes themselves.
- Only verify Nix changes by formatting (`nixfmt <file>`) and checking syntax (`nix-instantiate --parse <file>`).
