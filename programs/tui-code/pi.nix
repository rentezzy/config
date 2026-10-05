{
  config,
  lib,
  pkgs,
  ...
}:

let
  piParent = "${config.home.homeDirectory}/Code/nix";
  piRepo = "${piParent}/pi";
  piRepoUrl = "git@github.com:rentezzy/pilled.git";
in
{
  # Expose both entry points through the Nix profile, including in headless Bash.
  home.packages =
    map
      (
        command:
        pkgs.writeShellScriptBin command ''
          export PATH="${config.home.profileDirectory}/bin:${config.home.homeDirectory}/.local/share/mise/shims:$PATH"
          exec "${piRepo}/bin/${command}" "$@"
        ''
      )
      [
        "pi"
        "wpi"
        "ndi"
      ];

  home.activation.bootstrapPi = lib.hm.dag.entryAfter [ "writeBoundary" ] ''
    pi_parent=${lib.escapeShellArg piParent}
    pi_repo=${lib.escapeShellArg piRepo}

    if [ ! -e "$pi_repo" ]; then
      run ${pkgs.coreutils}/bin/mkdir -p "$pi_parent"
      run ${pkgs.git}/bin/git clone ${lib.escapeShellArg piRepoUrl} "$pi_repo"
    elif [ ! -d "$pi_repo/.git" ]; then
      echo "Pi bootstrap error: $pi_repo exists but is not a Git repository" >&2
      exit 1
    fi

    if [ -d "$pi_repo/.git" ]; then
      (
        cd "$pi_repo"
        run ${pkgs.bun}/bin/bun install --frozen-lockfile
      )

      for command in pi wpi ndi; do
        if [ ! -x "$pi_repo/bin/$command" ]; then
          echo "Pi bootstrap error: missing executable $pi_repo/bin/$command" >&2
          exit 1
        fi
      done
    fi
  '';
}
