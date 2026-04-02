{ pkgs, ... }:
{
  programs.zsh = {
    enable = true;

    shellAliases = {
      tt = "if [ -z \"$TMUX\" ]; then tmux attach \; choose=tree -sw; else tmux choose-tree -sw; fi";
      switch = "sudo darwin-rebuild switch --flake ~/config && source ~/.zshrc && clear";
      nix-clean = "sudo nix-collect-garbage -d && sudo nix store gc";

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
