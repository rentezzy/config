{ config, ... }:
{
  # Shims also work in non-interactive shells, without mise's prompt hooks.
  home.sessionPath = [
    "${config.home.homeDirectory}/.local/share/mise/shims"
  ];

  programs.zsh.initContent = ''
    eval "$(mise activate zsh)"
  '';

  programs.bash.initExtra = ''
    eval "$(mise activate bash)"
  '';

  programs.mise = {
    enable = true;
    package = null;
    enableBashIntegration = false;
    enableZshIntegration = false;
    enableFishIntegration = false;
    enableNushellIntegration = false;

    globalConfig = {
      tools = {
        node = "lts";
        pnpm = "latest";
        bun = "latest";
        python = "3.11.9";
        uv = "latest";
        go = "latest";
        zig = "latest";
        rust = {
          version = "stable";
          mr_boxington = true;
        };
        mr-boxington = "latest";
        cmake = "latest";
        "github:nextest-rs/nextest" = {
          version = "latest";
          version_prefix = "cargo-nextest-";
        };
        k6 = "latest";
        ruby = "latest";
        "gem:cocoapods" = "latest";
        java = "temurin-25";
        "npm:typescript" = "latest";
        "npm:eslint" = "latest";
        "npm:prettier" = "latest";
        "npm:biome" = "latest";
        "npm:vercel" = "latest";
        "npm:wrangler" = "latest";
        "npm:@fission-ai/openspec" = "latest";
        "npm:agent-browser" = "latest";
        "npm:agent-device" = "latest";
        "npm:agent-desktop" = "latest";
        "npm:rift-snapshot" = "latest";
        "github:rentezzy/nd-sleeper" = "0.2.2";
        "github:skylot/jadx" = "latest";
      };

      settings = {
        experimental = true;
        idiomatic_version_file_enable_tools = [ "node" ];
        python.uv_venv_auto = true;
      };
    };
  };
}
