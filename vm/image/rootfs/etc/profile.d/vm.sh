export PATH="/home/cua/.local/share/mise/shims:$PATH"
export DISPLAY=:1
export XDG_RUNTIME_DIR=/run/user/1000
export AGY_CLI_DISABLE_AUTO_UPDATE=true

if [ -r /state/secrets/cliproxy-key ]; then
  CLIPROXY_API_KEY="$(cat /state/secrets/cliproxy-key)"
  export CLIPROXY_API_KEY
fi
