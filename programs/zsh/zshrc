typeset -U path cdpath fpath manpath
fpath=(/opt/homebrew/share/zsh/site-functions $fpath)

export ZSH="$HOME/.oh-my-zsh"
ZSH_CACHE_DIR="$HOME/.cache/oh-my-zsh"
plugins=(git brew)
ZSH_THEME=robbyrussell
source "$ZSH/oh-my-zsh.sh"

autoload -U bashcompinit && bashcompinit

HISTSIZE=10000
SAVEHIST=10000
HISTFILE="$HOME/.zsh_history"
setopt HIST_FCNTL_LOCK HIST_IGNORE_DUPS HIST_IGNORE_SPACE SHARE_HISTORY
setopt NO_APPEND_HISTORY NO_EXTENDED_HISTORY NO_HIST_EXPIRE_DUPS_FIRST
setopt NO_HIST_FIND_NO_DUPS NO_HIST_IGNORE_ALL_DUPS NO_HIST_SAVE_NO_DUPS

source <(fzf --zsh)
eval "$(mise activate zsh)"
