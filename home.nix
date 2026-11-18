{
  config,
  pkgs,
  ...
}:
{
  home.username = "ren";

  home.stateVersion = "25.05";

  home.sessionVariables = {
    EDITOR = "vim";
  };

  home.shell.enableBashIntegration = true;
  home.shell.enableZshIntegration = true;
  programs.bash.enable = true;
  home.packages = with pkgs; [
    # Make the local CLI available to interactive shells and headless agents.
    (writeShellScriptBin "executor" ''
      exec "${config.home.homeDirectory}/Code/personal-docker/executor/apps/cli/dist/executor-darwin-arm64/bin/executor" "$@"
    '')

    # Podman
    podman
    podman-compose
    podman-tui

    # Virtualization
    qemu
    vfkit

    # Nix
    nixfmt

    # Kubernetes
    kubectl
    (pkgs.wrapHelm pkgs.kubernetes-helm { plugins = [ pkgs.kubernetes-helmPlugins.helm-secrets ]; })
    sops
  ];

  programs.home-manager.enable = true;

  imports = [
    ./programs/nvim/nvim.nix
    ./programs/zsh.nix
    ./programs/ghostty.nix
    ./programs/tmux.nix
    ./programs/git.nix
    ./programs/cargo.nix
    ./programs/cava.nix
    ./programs/mise.nix
    ./programs/aerospace.nix
    ./programs/chromium.nix
    ./programs/btop.nix
    ./programs/fzf.nix
    #./programs/code/cursor.nix
    # ./programs/tui-code/claude-code.nix
    # ./programs/tui-code/open-code.nix
    ./programs/tui-code/pi.nix
  ];
}
