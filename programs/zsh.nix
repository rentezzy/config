{ pkgs, ... }:
let
  cleanupCaches = pkgs.writeShellApplication {
    name = "cleanup-caches";
    runtimeInputs = with pkgs; [
      coreutils
      nix
      podman
    ];
    text = ''
      rm -rf \
        "$HOME/Library/Caches" \
        "$HOME/Library/Application Support/Notion/Partitions/notion/Cache" \
        "$HOME/Library/Application Support/Notion/Partitions/notion/Code Cache" \
        "$HOME/Library/Application Support/Notion/Partitions/notion/GPUCache" \
        "$HOME/Library/Application Support/Notion/Partitions/notion/Service Worker" \
        "$HOME/.local/share/containers/podman/machine/applehv/cache" \
        "$HOME/Library/Group Containers/6N38VWS5BX.ru.keepcoder.Telegram/stable/temp"

      for profile in "$HOME/Library/Application Support/Google/Chrome"/{Default,Profile\ *}; do
        rm -rf "$profile"/{Cache,Code\ Cache,GPUCache,DawnWebGPUCache,DawnGraphiteCache,Service\ Worker/CacheStorage}
      done

      for account in "$HOME/Library/Group Containers/6N38VWS5BX.ru.keepcoder.Telegram/stable"/account-*; do
        rm -rf "$account/postbox/media"
      done

      podman system prune --all --force --build
      podman image prune --all --force --build-cache
      sudo nix-collect-garbage -d
      sudo nix store optimise
    '';
  };
in
{
  programs.zsh = {
    enable = true;

    shellAliases = {
      tt = "if [ -z \"$TMUX\" ]; then tmux attach \; choose=tree -sw; else tmux choose-tree -sw; fi";
      switch = "sudo darwin-rebuild switch --flake ~/config && source ~/.zshrc && unset __HM_SESS_VARS_SOURCED && source ~/.zprofile && rehash && clear";
      nix-clean = "sudo nix-collect-garbage -d && sudo nix store optimise";
      cleanup = "${cleanupCaches}/bin/cleanup-caches";

      # Future Neovim profile aliases:
      # nvim-ide = "NVIM_APPNAME=ide nvim";
      # nvim-minimal = "NVIM_APPNAME=minimal nvim";

    };

    "oh-my-zsh" = {
      enable = true;
      plugins = [
        "git"
        "brew"
      ];
      theme = "robbyrussell";
    };

    sessionVariables = {
      test = "TEST";
    };
  };
}
