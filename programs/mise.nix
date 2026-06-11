{ pkgs, ... }:
{
  programs.mise = {
    enable = true;

    globalConfig = {
      tools = {
        node = "lts";
        pnpm = "latest";
        deno = "latest";
        bun = "latest";
        python = "3.11.9";
        uv = "latest";
        go = "latest";
        java = "temurin-21";
        "npm:typescript" = "latest";
        "npm:eslint" = "latest";
        "npm:prettier" = "latest";
        "npm:biome" = "latest";
        "npm:vercel" = "latest";
        "npm:wrangler" = "latest";
      };

      settings = {
        experimental = true;
        idiomatic_version_file_enable_tools = [ "node" ];
        python.uv_venv_auto = true;
      };
    };
  };
}
