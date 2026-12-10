# macOS config

Managed with [mise](https://mise.jdx.dev). `dotfiles/` mirrors the home folder and `dotfiles/.config/mise/config.toml` declares packages, tools, dotfiles, macOS settings and hooks.

## New Mac

```bash
xcode-select --install
curl https://mise.run | sh
git clone git@github.com:rentezzy/config.git ~/config
mkdir -p ~/.config/mise
ln -s ~/config/dotfiles/.config/mise/config.toml ~/.config/mise/config.toml
~/.local/bin/mise bootstrap
```
