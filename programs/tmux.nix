{ pkgs, ... }:
{
  programs.tmux = {
    enable = true;

    clock24 = true;
    keyMode = "vi";
    mouse = true;
    newSession = true;

    extraConfig = ''
      set -as terminal-overrides ',*:Ss=\E[%p1%d q'
      set-option -sg escape-time 10
      set-option -g focus-events on
      set-option -g default-terminal "screen-256color"
    '';
  };
}
