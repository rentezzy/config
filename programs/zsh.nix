{ ... }:
{
  programs.zsh = {
    enable = true;

    shellAliases = {
      switch = "sudo darwin-rebuild switch --flake ~/config && source ~/.zshrc && unset __HM_SESS_VARS_SOURCED && source ~/.zprofile && rehash && clear";
      nix-clean = "sudo nix-collect-garbage -d && sudo nix store optimise";

      # Future Neovim profile aliases:
      # nvim-ide = "NVIM_APPNAME=ide nvim";
      # nvim-minimal = "NVIM_APPNAME=minimal nvim";

    };

    "oh-my-zsh" = {
      enable = true;
      plugins = [
        "git"
        "brew"
      ];
      theme = "robbyrussell";
    };
  };
}
