{
  config,
  pkgs,
  lib,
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
    nixfmt-rfc-style

    # Kubernetes
    kubectl
    (pkgs.wrapHelm pkgs.kubernetes-helm { plugins = [ pkgs.kubernetes-helmPlugins.helm-secrets ]; })
    sops
  ];

  programs.home-manager.enable = true;

  programs.btop.enable = true;

  programs.zsh = import ./programs/zsh.nix { pkgs = pkgs; };

  programs.git = import ./programs/git.nix { pkgs = pkgs; };

  programs.chromium = import ./programs/chromium.nix { pkgs = pkgs; };

  programs.ghostty = import ./programs/ghostty.nix { pkgs = pkgs; };

  programs.tmux = import ./programs/tmux.nix { pkgs = pkgs; };

  programs.mise = import ./programs/mise.nix { pkgs = pkgs; };


  programs.aerospace = import ./programs/aerospace.nix { pkgs = pkgs; };

  programs.vscode = import ./programs/code/cursor.nix { pkgs = pkgs; };

  programs.claude-code = import ./programs/tui-code/claude-code.nix { pkgs = pkgs; };
  programs.opencode = import ./programs/tui-code/open-code.nix { pkgs = pkgs; };

}
