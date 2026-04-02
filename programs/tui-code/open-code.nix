{ pkgs, ... }:
{
  programs.opencode = {
    enable = true;
    enableMcpIntegration = true;

    settings = {
      theme = "system";
    };
  };
}
