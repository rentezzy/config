#!/usr/bin/env bash
set -euo pipefail

dir="$(cd "$(dirname "$0")" && pwd)"
cfg="$HOME/.config/spicetify"
update_dir="$HOME/Library/Application Support/Spotify/PersistentCache/Update"
marketplace=1.0.12

# assets
mkdir -p "$cfg/Themes" "$cfg/Extensions" "$cfg/CustomApps"
ln -sfn "$dir/Themes/Sleek" "$cfg/Themes/Sleek"
ln -sfn "$dir/Extensions/hidePodcasts.js" "$cfg/Extensions/hidePodcasts.js"

# marketplace
if [ "$(cat "$cfg/CustomApps/marketplace/.version" 2>/dev/null)" != "$marketplace" ]; then
  tmp="$(mktemp -d)"
  curl -fsSL -o "$tmp/marketplace.zip" "https://github.com/spicetify/marketplace/releases/download/v$marketplace/marketplace.zip"
  unzip -q "$tmp/marketplace.zip" -d "$tmp"
  rm -rf "$cfg/CustomApps/marketplace"
  mv "$tmp/marketplace-dist" "$cfg/CustomApps/marketplace"
  echo "$marketplace" > "$cfg/CustomApps/marketplace/.version"
  rm -rf "$tmp"
fi

# config
spicetify config \
  check_spicetify_update 0 \
  sidebar_config 1 \
  current_theme Sleek \
  color_scheme Mono \
  extensions "hidePodcasts.js|trashbin.js" \
  custom_apps marketplace

# updates
mkdir -p "$update_dir"
chflags uchg "$update_dir"

# patch
spicetify -n auto
spicetify -n apply
