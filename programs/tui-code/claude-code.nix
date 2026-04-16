{ pkgs, ... }:
{
  programs.claude-code = {
    enable = true;

    settings = {
      permissions = {
        deny = [
          "Read(~/.ssh/**)"
          "Read(~/.gnupg/**)"
          "Read(~/.aws/**)"
          "Read(~/.azure/**)"
          "Read(~/.kube/**)"
          "Read(~/.git-credentials)"
          "Read(~/.config/gh/**)"
          "Edit(~/.bashrc)"
          "Edit(~/.zshrc)"
          "Bash(nc *)"
          "Bash(ssh *)"
          "Bash(git push *)"
          "Read(*.env)"
          "Read(.env.*)"
        ];
      };
    };

    mcpServers = {
      figma = {
        type = "http";
        url = "https://mcp.figma.com/mcp";
      };
    };
  };
}
