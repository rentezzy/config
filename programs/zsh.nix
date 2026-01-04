{ pkgs, ... }:
{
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
}
