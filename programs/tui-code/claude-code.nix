{ pkgs, ... }:
{
  programs.claude-code = {
    enable = true;

    mcpServers = {
      figma = {
        type = "http";
        url = "https://mcp.figma.com/mcp";
      };
    };
  };
}
