{ ... }:
{
  programs.zsh.initContent = ''
    source <(fzf --zsh)
  '';

  programs.bash.initExtra = ''
    eval "$(fzf --bash)"
  '';
}
