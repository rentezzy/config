{ pkgs, ... }:
let
  tpm = pkgs.fetchFromGitHub {
    owner = "tmux-plugins";
    repo = "tpm";
    rev = "99469c4a9b1ccf77fade25842dc7bafbc8ce9946";
    hash = "sha256-hW8mfwB8F9ZkTQ72WQp/1fy8KL1IIYMZBtZYIwZdMQc=";
  };

  tmuxNavigator = import ../scripts/tmux-navigator/tmux-navigator.nix { inherit pkgs; };
in
{
  home.packages = [
    tmuxNavigator
  ];

  programs.tmux = {
    enable = true;

    prefix = "C-a";
    shortcut = "a";
    terminal = "screen-256color";
    clock24 = true;
    keyMode = "vi";
    mouse = true;
    newSession = true;
    escapeTime = 10;

    extraConfig = ''
      ##### Plugins #####

      set -g @plugin 'tmux-plugins/tpm'
      set -g @plugin 'tmux-plugins/tmux-resurrect'
      set -g @plugin 'tmux-plugins/tmux-continuum'

      ##### General #####
      set -as terminal-overrides ',*:Ss=\E[%p1%d q'
      set -g extended-keys on
      set -g extended-keys-format csi-u
      set-option -g focus-events on
      set -g renumber-windows on

      # Better splits
      unbind '"'
      unbind %
      bind | split-window -h -c "#{pane_current_path}"
      bind - split-window -v -c "#{pane_current_path}"

      # New windows/panes open in current path
      bind c new-window -c "#{pane_current_path}"

      # Reload config
      bind r source-file ~/.config/tmux/tmux.conf \; display-message "tmux config reloaded"

      ##### Smart navigation #####

      # Pass Ctrl-hjkl through to Neovim/fzf panes. Everything else is handled by tmux-navigator.
      nav_passthrough_pattern='(\S+/)?g?\.?(nvim|fzf)(diff)?(-wrapped)?'
      is_nav_passthrough="ps -o state= -o comm= -t '#{pane_tty}' \
        | grep -iqE '^[^TXZ ]+ +''${nav_passthrough_pattern}$'"

      bind-key -n C-h if-shell "$is_nav_passthrough" { send-keys C-h } { run-shell -b "${tmuxNavigator}/bin/tmux-navigator h '#{pane_id}'" }
      bind-key -n C-j if-shell "$is_nav_passthrough" { send-keys C-j } { run-shell -b "${tmuxNavigator}/bin/tmux-navigator j '#{pane_id}'" }
      bind-key -n C-k if-shell "$is_nav_passthrough" { send-keys C-k } { run-shell -b "${tmuxNavigator}/bin/tmux-navigator k '#{pane_id}'" }
      bind-key -n C-l if-shell "$is_nav_passthrough" { send-keys C-l } { run-shell -b "${tmuxNavigator}/bin/tmux-navigator l '#{pane_id}'" }

      bind-key -T copy-mode-vi C-h run-shell -b "${tmuxNavigator}/bin/tmux-navigator h '#{pane_id}'"
      bind-key -T copy-mode-vi C-j run-shell -b "${tmuxNavigator}/bin/tmux-navigator j '#{pane_id}'"
      bind-key -T copy-mode-vi C-k run-shell -b "${tmuxNavigator}/bin/tmux-navigator k '#{pane_id}'"
      bind-key -T copy-mode-vi C-l run-shell -b "${tmuxNavigator}/bin/tmux-navigator l '#{pane_id}'"

      # Pane navigation
      bind h select-pane -L
      bind j select-pane -D
      bind k select-pane -U
      bind l select-pane -R

      # Pane resizing
      bind -r H resize-pane -L 5
      bind -r J resize-pane -D 5
      bind -r K resize-pane -U 5
      bind -r L resize-pane -R 5

      # Vim-style copy mode
      setw -g mode-keys vi

      # Easier copy-mode entry
      bind v copy-mode

      # Vim-like selection/copy inside copy mode
      bind-key -T copy-mode-vi v send-keys -X begin-selection
      bind-key -T copy-mode-vi C-v send-keys -X rectangle-toggle
      bind-key -T copy-mode-vi y send-keys -X copy-selection-and-cancel
      bind-key -T copy-mode-vi Escape send-keys -X cancel

      ##### Project workflow #####

      # Rename current session
      bind S command-prompt -I "#S" "rename-session '%%'"

      # Rename current window
      bind W command-prompt -I "#W" "rename-window '%%'"

      # New named window in current path
      bind N command-prompt -p "window name:" "new-window -c '#{pane_current_path}' -n '%%'"

      # New session from current directory
      bind C command-prompt -p "session name:" "new-session -c '#{pane_current_path}' -s '%%'"

      # Kill current window/session with confirmation
      bind X confirm-before -p "kill-window #W? (y/n)" kill-window

      ##### Fast session switcher #####

      bind Space display-popup \
        -B \
        -w 70% \
        -h 50% \
        -E "tmux list-sessions -F '#S' | nl -w1 -s': ' | fzf \
          --reverse \
          --height=100% \
          --border \
          --prompt='sessions> ' \
          --disabled \
          --bind='j:down,k:up' \
          --bind='i:enable-search+unbind(j)+unbind(k)+change-prompt(search> )' \
          --bind='esc:disable-search+rebind(j)+rebind(k)+clear-query+change-prompt(sessions> )' \
          --bind='1:pos(1)+accept,2:pos(2)+accept,3:pos(3)+accept,4:pos(4)+accept,5:pos(5)+accept,6:pos(6)+accept,7:pos(7)+accept,8:pos(8)+accept,9:pos(9)+accept' \
          --bind='0:last+accept' \
        | cut -d: -f2- \
        | sed 's/^ //' \
        | while IFS= read -r session; do tmux switch-client -t \"\$session\"; done"

      ##### Persistence #####

      # Auto-save every 15 minutes by default via tmux-continuum.
      # Enable auto-restore only when tmux server starts.
      set -g @continuum-restore 'on'

      # Optional but useful: save pane contents too
      set -g @resurrect-capture-pane-contents 'on'

      ##### Status bar #####

      set -g status on
      set -g status-position bottom
      set -g status-interval 5

      # Keep it calm; inherit terminal colors as much as possible
      set -g status-style "bg=colour48,fg=colour16"
      set -g status-left-length 40
      set -g status-right-length 80

      # Prefix indicator + session name
      set -g status-left "#{?client_prefix,[A] ,   }#S "

      # Window list
      setw -g window-status-format " #I:#W "
      setw -g window-status-current-format " #I:#W* "

      # Right side: SSH hint / host / time
      set -g status-right "#{?SSH_CONNECTION,ssh:,}#h  %H:%M"


      run '${tpm}/tpm'
    '';
  };
}
