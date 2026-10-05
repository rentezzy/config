{ pkgs, ... }:
let
  extensions = (import ./extensions.nix) { inherit pkgs; };
  keybindings = import ./keybindings.nix;
  settings = import ./settings.nix;
in
{
  programs.cursor = {
    enable = true;

    package = null;

    profiles.default = {
      keybindings = keybindings;
      userSettings = settings;
      extensions = extensions;
    };
  };
}
