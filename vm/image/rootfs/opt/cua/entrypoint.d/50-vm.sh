install -d -m 0700 -o cua -g cua /run/user/1000
install -d -m 0700 /state/tailscale

install -d -o cua -g cua /workspace /state/home
for path in .config/gh .gemini; do
  install -d -o cua -g cua "/state/home/$path" "/home/cua/$(dirname "$path")"
  rm -rf "/home/cua/$path"
  ln -s "/state/home/$path" "/home/cua/$path"
done
