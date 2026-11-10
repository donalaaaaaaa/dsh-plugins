#!/bin/bash
set -euo pipefail

SRC="$(cd "$(dirname "$0")" && pwd)"
STAMP="$(date +%Y%m%d-%H%M%S)"
BACKUP="/root/mcp-hub-${STAMP}"
ENV_FILE="/etc/magpie-native/environment"
CADDY_FILE="/etc/caddy/Caddyfile"
PAPER_ROOT="/srv/magpie-native/mcp/paper-search"
DROP="/home/admin/mcp-secrets"

log() { printf '%s %s\n' "$(date +%H:%M:%S)" "$*"; }

need_root() {
  if [[ "$(id -u)" -ne 0 ]]; then
    echo "run as root" >&2
    exit 1
  fi
}

backup() {
  mkdir -p "$BACKUP"
  cp -a "$CADDY_FILE" "$BACKUP/Caddyfile.before"
  cp -a "$ENV_FILE" "$BACKUP/environment.before"
  if [[ -f /srv/magpie-native/config/magpie/library.json ]]; then
    cp -a /srv/magpie-native/config/magpie/library.json "$BACKUP/library.json.before"
  fi
  log "backup $BACKUP"
}

install_drop() {
  install -d -o admin -g admin -m 0700 "$DROP"
  install -o admin -g admin -m 0600 "$SRC/README.md" "$DROP/README.md"
  install -o admin -g admin -m 0600 "$SRC/exa.env.example" "$DROP/exa.env.example"
  install -o admin -g admin -m 0600 "$SRC/github.env.example" "$DROP/github.env.example"
  install -o admin -g admin -m 0600 "$SRC/context7.env.example" "$DROP/context7.env.example"
  install -o admin -g admin -m 0600 "$SRC/papersearch.env.example" "$DROP/papersearch.env.example"
  install -o root -g root -m 0755 "$SRC/mcp-apply-secrets" /usr/local/sbin/mcp-apply-secrets
}

patch_caddy() {
  install -o root -g root -m 0644 "$SRC/Caddyfile" "$CADDY_FILE"
  caddy validate --config "$CADDY_FILE" --adapter caddyfile
  systemctl reload caddy
  systemctl is-active --quiet caddy
  log "caddy reloaded with /mcp -> 3425"
}

patch_magpie_env() {
  python3 - <<'PY'
from pathlib import Path
p = Path("/etc/magpie-native/environment")
text = p.read_text(encoding="utf-8")
lines = text.splitlines()
wanted = {
    "MAGPIE_PUBLIC_URL": "https://magpie.cl-ai.app",
    "MAGPIE_WEB_URL": "https://magpie.cl-ai.app",
}
seen = set()
out = []
for line in lines:
    if not line.strip() or line.lstrip().startswith("#") or "=" not in line:
        out.append(line)
        continue
    k, _, _ = line.partition("=")
    k = k.strip()
    if k in wanted:
        out.append(f'{k}="{wanted[k]}"')
        seen.add(k)
    else:
        out.append(line)
for k, v in wanted.items():
    if k not in seen:
        out.append(f'{k}="{v}"')
new = "\n".join(out) + "\n"
p.write_text(new, encoding="utf-8")
p.chmod(0o600)
PY
  log "magpie env public URL set"
}

as_magpie() {
  sudo -u magpie-native env HOME=/srv/magpie-native/home \
    XDG_CONFIG_HOME=/srv/magpie-native/config \
    XDG_CACHE_HOME=/srv/magpie-native/config/cache \
    GIT_TERMINAL_PROMPT=0 \
    "$@"
}

install_papersearch() {
  install -d -o magpie-native -g magpie-native -m 0750 "$PAPER_ROOT"
  if [[ ! -x "$PAPER_ROOT/venv/bin/python" ]]; then
    as_magpie python3 -m venv "$PAPER_ROOT/venv"
  fi
  as_magpie "$PAPER_ROOT/venv/bin/pip" install -U pip setuptools wheel
  if ! as_magpie "$PAPER_ROOT/venv/bin/pip" install \
      "git+https://github.com/openags/paper-search-mcp.git"; then
    log "git install failed; falling back to PyPI paper-search-mcp"
    as_magpie "$PAPER_ROOT/venv/bin/pip" install "paper-search-mcp"
  fi
  as_magpie "$PAPER_ROOT/venv/bin/paper-search-mcp" --help >/tmp/paper-search-help.txt || true
  if [[ ! -x "$PAPER_ROOT/venv/bin/paper-search-mcp" ]]; then
    echo "paper-search-mcp binary missing" >&2
    exit 1
  fi
  log "paper-search-mcp installed"
}

ensure_gateway_key() {
  local list raw
  list="$(as_magpie /srv/magpie-native/bin/magpie gateway-key list 2>/dev/null || true)"
  if echo "$list" | grep -Eq '[[:space:]]mcp[[:space:]]'; then
    log "gateway key mcp already exists"
    if [[ ! -s "$DROP/MAGPIE_MCP_GATEWAY_KEY" ]]; then
      log "warning: mcp key exists in magpie but MAGPIE_MCP_GATEWAY_KEY file is missing; rotate in Magpie Gateway page if you need the secret again"
    fi
    return 0
  fi
  raw="$(mktemp /tmp/mcp-gw.XXXXXX)"
  chmod 600 "$raw"
  as_magpie /srv/magpie-native/bin/magpie gateway-key add mcp >"$raw" 2>&1
  python3 - "$raw" "$DROP/MAGPIE_MCP_GATEWAY_KEY" <<'PY'
from pathlib import Path
import os, pwd, grp, re, sys
raw = Path(sys.argv[1]).read_text(encoding="utf-8", errors="replace")
cands = re.findall(r"\bsk-[A-Za-z0-9._~-]{16,}\b", raw)
if not cands:
    cands = re.findall(r"\b[A-Za-z0-9._~-]{24,}\b", raw)
if not cands:
    Path("/tmp/mcp-gw-parse-failed.flag").write_text("parse-failed\n", encoding="utf-8")
    raise SystemExit("could not parse gateway key from magpie output")
dest = Path(sys.argv[2])
dest.write_text(cands[0] + "\n", encoding="utf-8")
os.chown(dest, pwd.getpwnam("admin").pw_uid, grp.getgrnam("admin").gr_gid)
os.chmod(dest, 0o600)
Path(sys.argv[1]).unlink(missing_ok=True)
PY
  log "gateway key mcp written to $DROP/MAGPIE_MCP_GATEWAY_KEY"
}

verify() {
  python3 - <<'PY'
import json, urllib.request, urllib.error
from pathlib import Path

def req(url, data=None, headers=None, timeout=40):
    h = dict(headers or {})
    body = None
    if data is not None:
        h.setdefault("Content-Type", "application/json")
        h.setdefault("Accept", "application/json, text/event-stream")
        body = json.dumps(data).encode()
    r = urllib.request.Request(url, data=body, headers=h, method="POST" if body is not None else "GET")
    try:
        with urllib.request.urlopen(r, timeout=timeout) as resp:
            return resp.status, resp.read(), dict(resp.headers)
    except urllib.error.HTTPError as e:
        return e.code, e.read(), dict(e.headers)

status, body, _ = req("http://127.0.0.1:3425/v1/magpie/mcp")
print("loopback /v1/magpie/mcp", status)
print(body[:400].decode("utf-8", "replace"))

status, body, _ = req("http://127.0.0.1:3425/mcp/magpie/hub")
print("loopback GET hub", status, body[:180].decode("utf-8", "replace").replace("\n", " "))

init = {
    "jsonrpc": "2.0",
    "id": 1,
    "method": "initialize",
    "params": {
        "protocolVersion": "2024-11-05",
        "capabilities": {},
        "clientInfo": {"name": "mcp-deploy-verify", "version": "1"},
    },
}
status, body, hdrs = req("http://127.0.0.1:3425/mcp/magpie/hub", data=init)
print("loopback POST initialize", status)
print(body.decode("utf-8", "replace")[:500].replace("\n", " "))
session = hdrs.get("Mcp-Session-Id") or hdrs.get("mcp-session-id")
headers = {}
if session:
    headers["Mcp-Session-Id"] = session
    print("session", "yes")
status, body, _ = req(
    "http://127.0.0.1:3425/mcp/magpie/hub",
    data={"jsonrpc": "2.0", "id": 2, "method": "tools/list", "params": {}},
    headers=headers,
    timeout=60,
)
print("loopback tools/list", status)
print(body.decode("utf-8", "replace")[:1200].replace("\n", " "))
PY
}

need_root
backup
install_drop
patch_caddy
patch_magpie_env
install_papersearch
systemctl restart magpie-native.service
sleep 2
systemctl is-active --quiet magpie-native.service
ensure_gateway_key
/usr/local/sbin/mcp-apply-secrets
sleep 2
systemctl is-active --quiet magpie-native.service
# hub flag is in library.json; also try CLI in case this build uses router/hub command
sudo -u magpie-native env HOME=/srv/magpie-native/home XDG_CONFIG_HOME=/srv/magpie-native/config \
  /srv/magpie-native/bin/magpie library mcp router on >/tmp/mcp-router.out 2>&1 || \
sudo -u magpie-native env HOME=/srv/magpie-native/home XDG_CONFIG_HOME=/srv/magpie-native/config \
  /srv/magpie-native/bin/magpie library mcp hub on >/tmp/mcp-hub.out 2>&1 || true
sudo -u magpie-native env HOME=/srv/magpie-native/home XDG_CONFIG_HOME=/srv/magpie-native/config \
  /srv/magpie-native/bin/magpie library >/tmp/mcp-library.out 2>&1 || true
/usr/local/sbin/mcp-apply-secrets --status | tee /tmp/mcp-status.out
verify | tee /tmp/mcp-verify.out
log "deploy done backup=$BACKUP"
