{
  description = "macOS config";

  inputs = {
    nixpkgs.url = "github:NixOS/nixpkgs/nixpkgs-unstable";
    nix-darwin = {
      url = "github:nix-darwin/nix-darwin/master";
      inputs.nixpkgs.follows = "nixpkgs";
    };
    home-manager = {
      url = "github:nix-community/home-manager";
      inputs.nixpkgs.follows = "nixpkgs";
    };
  };

  outputs =
    inputs@{
      self,
      nix-darwin,
      nixpkgs,
      home-manager,
    }:
    let
      configuration =
        { config, pkgs, ... }:
        {
          users.users = {
            ren = {
              home = "/Users/ren";
            };
          };

          nixpkgs.config.allowUnfree = true;

          environment.systemPackages = [

          ];

          environment.systemPath = [
            "${config.homebrew.prefix}/bin"
            "${config.homebrew.prefix}/sbin"
            "$HOME/.local/share/mise/shims"
          ];

          # Necessary for using flakes on this system.
          nix.settings.experimental-features = "nix-command flakes";

          # Aggressively remove old generations every Sunday, then optimise the store.
          nix.gc = {
            automatic = true;
            interval = {
              Weekday = 0;
              Hour = 3;
              Minute = 0;
            };
            options = "--delete-old";
          };

          nix.optimise = {
            automatic = true;
            interval = {
              Weekday = 0;
              Hour = 4;
              Minute = 0;
            };
          };

          # Set Git commit hash for darwin-version.
          system.configurationRevision = self.rev or self.dirtyRev or null;

          # Used for backwards compatibility, please read the changelog before changing.
          # $ darwin-rebuild changelog
          system.stateVersion = 6;
          system.primaryUser = "ren";

          # The platform the configuration will be used on.
          nixpkgs.hostPlatform = "aarch64-darwin";

          system.defaults = import ./defaults.nix;

          homebrew = {
            enable = true;
            onActivation.cleanup = "uninstall";

            brews = [
              "gh"
              "bash"
              "bash-completion@2"
              "git"
              "mise"
              "neovim"
              "fzf"
              "btop"
              "podman"
              "podman-compose"
              "podman-tui"
              "vfkit"
              "ffmpeg"
              "webp"
              "ripgrep"
              "fd"
              "gdu"
              "usefulsoftwareco/tap/executor-beta"
              "tree-sitter-cli"
              "stylua"
              "taplo"
              "cava"
              "llama.cpp"
              "poppler"
              "cliproxyapi"
              "spicetify-cli"
              "tailscale"
              "smol-machines/tap/smolvm"
              "apktool"
            ];

            taps = [
            ];

            casks = [
              "rex-app@snapshot"
              "nikitabobko/tap/aerospace"
              "google-chrome"
              "ardia-browser/tap/ardia"
              "tinycast"
              "mac-mouse-fix"

              "1password"
              "1password-cli"

              "notion"
              "notion-calendar"

              "telegram"
              "spotify"
              "beekeeper-studio"
              "slack"

              "prismlauncher"

              "handy"

              "t3-code@nightly"
              "codex"
              "claude-code@latest"
              "antigravity-cli"
            ];

            # masApps = {
            #   # Xcode = 497799835;
            # };
          };
        };
    in
    {
      darwinConfigurations."0x17" = nix-darwin.lib.darwinSystem {
        modules = [
          configuration
          home-manager.darwinModules.home-manager
          {
            home-manager.users.ren = import ./home.nix;
            home-manager.useGlobalPkgs = true;
            home-manager.useUserPackages = true;
            home-manager.verbose = true;
            home-manager.backupFileExtension = "bac";
          }
        ];
      };
    };
}
