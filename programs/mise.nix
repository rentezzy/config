{ pkgs, ... }:
{
  programs.mise = {
    enable = true;

    globalConfig = {
      tools = {
        node = "lts";
        pnpm = "latest";
        python = "3.11.9";
        uv = "latest";
        go = "latest";
        bun = "latest";
        java = "temurin-21";
      };

      settings = {
        experimental = true;
        idiomatic_version_file_enable_tools = [ "node" ];
        python.uv_venv_auto = true;
      };
    };
  };
}
