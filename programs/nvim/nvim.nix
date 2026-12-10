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
  xdg.configFile."nvim".source = "${cfgDir}/default";
}
