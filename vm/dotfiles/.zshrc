HISTFILE=~/.zsh_history
HISTSIZE=50000
SAVEHIST=50000
setopt share_history hist_ignore_dups

bindkey -e
autoload -Uz compinit && compinit

export EDITOR=nvim
PROMPT='%F{cyan}vm%f %F{blue}%~%f %# '

alias update='mise up && mise prune --tools'
