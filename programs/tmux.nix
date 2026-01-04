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
    '';
  };
}
