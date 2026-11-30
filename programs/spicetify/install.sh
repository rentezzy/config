#!/usr/bin/env bash
set -euo pipefail

update_dir="$HOME/Library/Application Support/Spotify/PersistentCache/Update"

# config
spicetify config check_spicetify_update 0 sidebar_config 1

# updates
mkdir -p "$update_dir"
chflags uchg "$update_dir"

# patch
spicetify -n auto
spicetify -n apply
