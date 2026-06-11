{
  pkgs,
  ...
}:
{
  home.username = "ren";

  home.stateVersion = "25.05";

  home.sessionVariables = {
    EDITOR = "vim";
  };

  home.shell.enableZshIntegration = true;
  home.packages = with pkgs; [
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
    ./programs/code/cursor.nix
    ./programs/tui-code/claude-code.nix
    ./programs/tui-code/open-code.nix
  ];
}
