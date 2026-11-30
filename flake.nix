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
    nix-vscode-extensions = {
      url = "github:nix-community/nix-vscode-extensions";
      inputs.nixpkgs.follows = "nixpkgs";
    };
  };

  outputs =
    inputs@{
      self,
      nix-darwin,
      nixpkgs,
      home-manager,
      nix-vscode-extensions,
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

          environment.interactiveShellInit = ''
            if [ -n "$REX_BIN_DIR" ]; then
              export PATH="$REX_BIN_DIR:$PATH"
            fi
          '';

          nixpkgs.overlays = [
            nix-vscode-extensions.overlays.default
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

          nixpkgs.config.permittedInsecurePackages = [
            "google-chrome-144.0.7559.97"
          ];

          system.defaults = import ./defaults.nix;

          homebrew = {
            enable = true;
            onActivation.cleanup = "uninstall";

            brews = [
              "gh"
              "gnupg"
              "ffmpeg"
              "ncdu"
              "mole"
              "webp"
              "ripgrep"
              "fd"
              "gdu"
              "infisical/get-cli/infisical"
              "usefulsoftwareco/tap/executor-beta"
              "tree-sitter-cli"
              "stylua"
              "taplo"
              "cocoapods"
              "ruby"
              "cava"
              "k6"
              "llama.cpp"
              "poppler"
              "cliproxyapi"
              "spicetify-cli"
              "tailscale"
            ];

            taps = [
              "tw93/tap"
            ];

            casks = [
              "ghostty"
              "raycast"
              "mac-mouse-fix"

              "notion"
              "notion-calendar"

              "telegram"
              "spotify"
              "beekeeper-studio"
              "slack"
              "slack-cli"

              "prismlauncher"

              "handy"

              #"cursor"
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
