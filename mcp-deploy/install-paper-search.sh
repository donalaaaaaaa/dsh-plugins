#!/bin/bash
set -euo pipefail
PAPER_ROOT="/srv/magpie-native/mcp/paper-search"
as_magpie() {
  sudo -u magpie-native env HOME=/srv/magpie-native/home \
    XDG_CONFIG_HOME=/srv/magpie-native/config \
    XDG_CACHE_HOME=/srv/magpie-native/config/cache \
    GIT_TERMINAL_PROMPT=0 \
    "$@"
}

echo "=== net probes ==="
for u in \
  https://pypi.org/simple/pip/ \
  https://bootstrap.pypa.io/get-pip.py \
  https://github.com/openags/paper-search-mcp \
  https://astral.sh/uv/install.sh \
  http://archive.ubuntu.com/ubuntu/
 do
  code=$(curl -sS -o /dev/null -w '%{http_code}' --connect-timeout 8 --max-time 15 -I "$u" || true)
  echo "$code $u"
done

install -d -o magpie-native -g magpie-native -m 0750 "$PAPER_ROOT"
rm -rf "$PAPER_ROOT/venv"
as_magpie python3 -m venv --without-pip "$PAPER_ROOT/venv"
curl -fsSL --max-time 60 https://bootstrap.pypa.io/get-pip.py -o /tmp/get-pip.py
as_magpie "$PAPER_ROOT/venv/bin/python" /tmp/get-pip.py
as_magpie "$PAPER_ROOT/venv/bin/pip" install -U pip setuptools wheel
if ! as_magpie "$PAPER_ROOT/venv/bin/pip" install "git+https://github.com/openags/paper-search-mcp.git"; then
  echo "git install failed; PyPI fallback"
  as_magpie "$PAPER_ROOT/venv/bin/pip" install "paper-search-mcp"
fi
test -x "$PAPER_ROOT/venv/bin/paper-search-mcp"
as_magpie "$PAPER_ROOT/venv/bin/paper-search-mcp" --help | head -n 20
echo "paper-search-mcp OK"
