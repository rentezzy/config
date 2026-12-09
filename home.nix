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

  # The T3 Code desktop app (brew cask) writes its bundled `t3` CLI here.
  # bin/ holds symlinks to CLIs bundled inside apps, like Hex's `hex`.
  # ~/.local/bin is where installers like Ardia's drop their CLIs.
  home.sessionPath = [
    "${config.home.homeDirectory}/.t3/bin"
    "${config.home.homeDirectory}/.local/bin"
    "${config.home.homeDirectory}/config/bin"
    "${config.home.homeDirectory}/config/vm/bin"
  ];

  home.shell.enableBashIntegration = true;
  home.shell.enableZshIntegration = true;
  programs.bash.enable = true;
  home.packages = with pkgs; [
    # Podman
    podman
    podman-compose
    podman-tui

    # Virtualization
    vfkit

    # Nix
    nixfmt
  ];

  programs.home-manager.enable = true;

  imports = [
    ./programs/nvim/nvim.nix
    ./programs/zsh.nix
    ./programs/ghostty.nix
    ./programs/tmux.nix
    ./programs/git.nix
    ./programs/cava.nix
    ./programs/mise.nix
    ./programs/aerospace.nix
    ./programs/btop.nix
    ./programs/fzf.nix
    ./programs/spicetify/spicetify.nix
    ./programs/tui-code/pi.nix
  ];
}
