{ pkgs, ... }:

let
  cfgDir = pkgs.stdenvNoCC.mkDerivation {
    name = "nvim-config";
    src = ./configs;
    installPhase = ''
      mkdir -p $out
      cp -r . $out/
    '';
  };
in
{
  home.packages = [
    pkgs.neovim
  ];

  xdg.configFile."nvim".source = "${cfgDir}/default";
}
