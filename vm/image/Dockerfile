# syntax=docker/dockerfile:1.7
FROM ghcr.io/trycua/linux:24.04-slim@sha256:1cf6679da2b3e39f6c6d3068b3ed8f89955f6e412836368fdb57e33b3d97d9e2

ARG TARGETARCH
ARG UBUNTU_SNAPSHOT=20261201T000000Z
ARG REX_VERSION=0.1.0~preview.27
ARG REX_KEY_FPR=E28636AC71905C6DDE40C1EDFAA6B80F641307A7
ARG MISE_VERSION=2026.11.16
ARG MISE_SHA256_ARM64=23f82897bf2e85e152b4b8567b6af4aae4c283671ee0430aec3da65b38fe743b
ARG MISE_SHA256_AMD64=c68e5f254cf95352e32d8d546a7eb8c21e7d1e8dab4a2f4bd8247d8b3c250a3f

SHELL ["/bin/bash", "-euo", "pipefail", "-c"]

RUN apt-get update --snapshot "$UBUNTU_SNAPSHOT" \
 && apt-get install -y --no-install-recommends \
      git build-essential jq ripgrep fd-find zsh unzip \
 && rm -rf /var/lib/apt/lists/* \
 && ln -s /usr/bin/fdfind /usr/local/bin/fd

RUN curl -fsSL https://pkgs.superlogical.com/rex/keys/rex-archive-keyring.gpg -o /etc/apt/keyrings/rex-archive-keyring.gpg \
 && gpg --show-keys --with-colons /etc/apt/keyrings/rex-archive-keyring.gpg | grep -q "^fpr:::::::::${REX_KEY_FPR}:" \
 && printf 'Types: deb\nURIs: https://pkgs.superlogical.com/rex/apt\nSuites: preview\nComponents: main\nArchitectures: %s\nSigned-By: /etc/apt/keyrings/rex-archive-keyring.gpg\n' "$TARGETARCH" \
      >/etc/apt/sources.list.d/rex.sources \
 && printf 'Package: rex\nPin: origin pkgs.superlogical.com\nPin-Priority: 1001\n\nPackage: rex\nPin: release *\nPin-Priority: -1\n' \
      >/etc/apt/preferences.d/rex \
 && apt-get update \
 && apt-get install -y --no-install-recommends "rex=${REX_VERSION}" \
 && rm -rf /var/lib/apt/lists/* \
 && rex version

RUN curl -fsSL https://pkgs.tailscale.com/stable/ubuntu/noble.noarmor.gpg -o /etc/apt/keyrings/tailscale-archive-keyring.gpg \
 && printf 'Types: deb\nURIs: https://pkgs.tailscale.com/stable/ubuntu\nSuites: noble\nComponents: main\nSigned-By: /etc/apt/keyrings/tailscale-archive-keyring.gpg\n' \
      >/etc/apt/sources.list.d/tailscale.sources \
 && apt-get update \
 && apt-get install -y --no-install-recommends tailscale \
 && rm -rf /var/lib/apt/lists/*

RUN case "$TARGETARCH" in \
      arm64) arch=arm64; sha="$MISE_SHA256_ARM64" ;; \
      amd64) arch=x64; sha="$MISE_SHA256_AMD64" ;; \
      *) echo "unsupported arch $TARGETARCH" >&2; exit 1 ;; \
    esac \
 && curl -fsSL -o /tmp/mise.tar.gz "https://github.com/jdx/mise/releases/download/v${MISE_VERSION}/mise-v${MISE_VERSION}-linux-${arch}.tar.gz" \
 && echo "$sha  /tmp/mise.tar.gz" | sha256sum -c - \
 && tar -xzf /tmp/mise.tar.gz -C /tmp \
 && install -m 0755 /tmp/mise/bin/mise /usr/local/bin/mise \
 && rm -rf /tmp/mise /tmp/mise.tar.gz \
 && mise --version

RUN usermod -s /usr/bin/zsh cua \
 && printf 'cua ALL=(ALL) NOPASSWD:ALL\n' >/etc/sudoers.d/cua \
 && chmod 0440 /etc/sudoers.d/cua

COPY image/rootfs/ /
RUN printf '\n[include]\nfiles = /etc/supervisor/conf.d/*.conf\n' >>/etc/supervisor/supervisord.conf \
 && chmod 0755 /opt/cua/entrypoint.d/50-vm.sh

COPY --chown=cua:cua dotfiles/ /home/cua/
COPY --chown=cua:cua image/mise.toml /home/cua/.config/mise/config.toml

USER cua
RUN HOME=/home/cua MISE_YES=1 mise install \
 && HOME=/home/cua mise ls --current
USER root
