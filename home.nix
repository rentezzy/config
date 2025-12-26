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
  programs.zsh = {
    enable = true;

    shellAliases = {
      tt = "if [ -z \"$TMUX\" ]; then tmux attach \; choose=tree -sw; else tmux choose-tree -sw; fi";
      switch = "sudo darwin-rebuild switch --flake ~/config && source ~/.zshrc && clear";

    };

    "oh-my-zsh" = {
      enable = true;
      plugins = [
        "git"
        "brew"
      ];
      theme = "robbyrussell";
    };

  };

  programs.git = {
    enable = true;

    ignores = [ ".DS_Store" ];

    settings = {
      user.name = "Nikita Dzhezhela";
      user.email = "dzhezhela.nikita@gmail.com";
      push.autoSetupRemote = true;
      user.signingKey = "3DB619E96CE5C4DC";
      commit.gpgSign = true;
    };
  };

  programs.chromium = {
    enable = true;
    package = pkgs.google-chrome;
  };

  programs.ghostty = {
    enable = true;
    package = null;

    enableZshIntegration = true;

    settings = {
      theme = "Raycast Dark";
      selection-foreground = "#FDFDFD";
      selection-background = "#F57FFF";
      background-opacity = 0.9;
      background-blur = 14;
      window-padding-y = 0;
      window-padding-balance = false;
      font-feature = "-liga,-calt";

      cursor-style = "block";
      cursor-style-blink = true;
      shell-integration-features = "no-cursor";
    };
  };

  programs.tmux = {
    enable = true;

    clock24 = true;
    keyMode = "vi";
    mouse = true;
    newSession = true;

    extraConfig = ''
      set -as terminal-overrides ',*:Ss=\E[%p1%d q'
    '';
  };

  programs.btop = {
    enable = true;
  };

  programs.mise = {
    enable = true;

    globalConfig = {
      tools = {
        node = "lts";
        pnpm = "latest";
        python = "3.11.9";
        uv = "latest";
        go = "latest";
      };

      settings = {
        experimental = true;
        idiomatic_version_file_enable_tools = [ "node" ];
        python.uv_venv_auto = true;
      };
    };
  };

  programs.bun = {
    enable = true;
  };


  programs.claude-code = {
    enable = true;

    mcpServers = {
      figma = {
        type = "http";
        url = "https://mcp.figma.com/mcp";
      };
    };
  };

  programs.aerospace = import ./aerospace/aerospace.nix { pkgs = pkgs; };

  programs.vscode = import ./code/cursor.nix { pkgs = pkgs; };
}
