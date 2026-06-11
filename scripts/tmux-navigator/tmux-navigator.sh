#!/usr/bin/env bash
set -euo pipefail

direction="${1:-}"
target_pane="${2:-${TMUX_PANE:-}}"

if [[ -z "$direction" || -z "$target_pane" ]]; then
  exit 0
fi

tmux_format() {
  tmux display-message -p -t "$target_pane" "$1" 2>/dev/null || true
}

select_pane() {
  tmux select-pane -t "$target_pane" "$1" 2>/dev/null || true
}

select_window() {
  local target_window="$1"
  local session_id

  session_id="$(tmux_format '#{session_id}')"
  [[ -n "$session_id" ]] || return 0

  tmux select-window -t "${session_id}:${target_window}" 2>/dev/null || true
}

switch_session() {
  local step="$1"
  local current_session
  local target_session

  current_session="$(tmux_format '#{session_id}')"
  [[ -n "$current_session" ]] || return 0

  target_session="$(
    tmux list-sessions -F '#{session_id}' | awk -v current="$current_session" -v step="$step" '
      { sessions[++count] = $0 }

      END {
        for (i = 1; i <= count; i++) {
          if (sessions[i] != current) {
            continue
          }

          if (step == "prev" && i > 1) {
            print sessions[i - 1]
          } else if (step == "next" && i < count) {
            print sessions[i + 1]
          }

          exit
        }
      }
    '
  )"

  [[ -n "$target_session" ]] || return 0

  tmux switch-client -t "$target_session" 2>/dev/null || true
}

case "$direction" in
  h|left)
    if [[ "$(tmux_format '#{pane_at_left}')" == "1" ]]; then
      if [[ "$(tmux_format '#{window_start_flag}')" != "1" ]]; then
        select_window "-"
      fi
    else
      select_pane "-L"
    fi
    ;;

  l|right)
    if [[ "$(tmux_format '#{pane_at_right}')" == "1" ]]; then
      if [[ "$(tmux_format '#{window_end_flag}')" != "1" ]]; then
        select_window "+"
      fi
    else
      select_pane "-R"
    fi
    ;;

  k|up)
    if [[ "$(tmux_format '#{pane_at_top}')" == "1" ]]; then
      switch_session "prev"
    else
      select_pane "-U"
    fi
    ;;

  j|down)
    if [[ "$(tmux_format '#{pane_at_bottom}')" == "1" ]]; then
      switch_session "next"
    else
      select_pane "-D"
    fi
    ;;

  *)
    exit 2
    ;;
esac
