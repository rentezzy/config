{ pkgs }:

pkgs.writeShellApplication {
  name = "tmux-navigator";

  runtimeInputs = [
    pkgs.gawk
    pkgs.tmux
  ];

  text = builtins.readFile ./tmux-navigator.sh;
}
