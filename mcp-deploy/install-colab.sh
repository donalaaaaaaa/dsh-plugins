#!/bin/bash
set -euo pipefail
ROOT="/srv/magpie-native/mcp/colab"
HOME_DIR="/srv/magpie-native/home"

as_magpie() {
  sudo -u magpie-native env HOME="$HOME_DIR" \
    XDG_CONFIG_HOME=/srv/magpie-native/config \
    XDG_CACHE_HOME=/srv/magpie-native/config/cache \
    GIT_TERMINAL_PROMPT=0 \
    PATH="$ROOT/venv/bin:/usr/bin:/bin" \
    "$@"
}

if ! swapon --show | grep -q .; then
  echo "adding 1G swap"
  if ! fallocate -l 1G /swapfile 2>/dev/null; then
    dd if=/dev/zero of=/swapfile bs=1M count=1024 status=none
  fi
  chmod 600 /swapfile
  mkswap /swapfile >/dev/null
  swapon /swapfile
  grep -q '^/swapfile ' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi
swapon --show
free -h

install -d -o magpie-native -g magpie-native -m 0750 "$ROOT" "$ROOT/work"
install -d -o magpie-native -g magpie-native -m 0700 "$HOME_DIR/.config/colab-cli"

if [[ ! -x "$ROOT/venv/bin/python" ]]; then
  as_magpie python3 -m venv --without-pip "$ROOT/venv"
  curl -fsSL --max-time 60 https://bootstrap.pypa.io/get-pip.py -o /tmp/get-pip.py
  as_magpie "$ROOT/venv/bin/python" /tmp/get-pip.py
fi
as_magpie "$ROOT/venv/bin/pip" install -U pip setuptools wheel
as_magpie "$ROOT/venv/bin/pip" install "google-colab-cli" "colab-cli-mcp"
test -x "$ROOT/venv/bin/colab"
test -x "$ROOT/venv/bin/colab-cli-mcp"
as_magpie "$ROOT/venv/bin/colab" --help | head -n 25
echo "colab CLI + MCP installed"
