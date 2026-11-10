#!/bin/bash
set -euo pipefail
DROP="/home/admin/mcp-secrets"
PAPER_BIN="/srv/magpie-native/mcp/paper-search/venv/bin/paper-search-mcp"

as_magpie() {
  sudo -u magpie-native env HOME=/srv/magpie-native/home \
    XDG_CONFIG_HOME=/srv/magpie-native/config \
    XDG_CACHE_HOME=/srv/magpie-native/config/cache \
    GIT_TERMINAL_PROMPT=0 \
    "$@"
}

test -x "$PAPER_BIN"
(cd /srv/magpie-native/mcp/paper-search && as_magpie "$PAPER_BIN" --help >/tmp/paper-search-help.txt) || true
echo "paper-search help exit=$? lines=$(wc -l </tmp/paper-search-help.txt 2>/dev/null || echo 0)"

systemctl restart magpie-native.service
sleep 3
systemctl is-active --quiet magpie-native.service
echo "magpie-native active"

# gateway key
list="$(as_magpie /srv/magpie-native/bin/magpie gateway-key list 2>/dev/null || true)"
if echo "$list" | grep -Eq '[[:space:]]mcp[[:space:]]'; then
  echo "gateway key mcp already exists"
else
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
    Path("/tmp/mcp-gw-parse-failed.flag").write_text(raw, encoding="utf-8")
    raise SystemExit("could not parse gateway key")
dest = Path(sys.argv[2])
dest.write_text(cands[0] + "\n", encoding="utf-8")
os.chown(dest, pwd.getpwnam("admin").pw_uid, grp.getgrnam("admin").gr_gid)
os.chmod(dest, 0o600)
Path(sys.argv[1]).unlink(missing_ok=True)
print("gateway key written")
PY
fi

/usr/local/sbin/mcp-apply-secrets
sleep 2
systemctl is-active --quiet magpie-native.service

as_magpie /srv/magpie-native/bin/magpie library mcp router on >/tmp/mcp-router.out 2>&1 || \
as_magpie /srv/magpie-native/bin/magpie library mcp hub on >/tmp/mcp-hub.out 2>&1 || true
as_magpie /srv/magpie-native/bin/magpie library >/tmp/mcp-library.out 2>&1 || true
echo "=== library ==="
cat /tmp/mcp-library.out
echo "=== router/hub cli ==="
cat /tmp/mcp-router.out 2>/dev/null || true
cat /tmp/mcp-hub.out 2>/dev/null || true
echo "=== status ==="
/usr/local/sbin/mcp-apply-secrets --status

python3 - <<'PY'
import json, urllib.request, urllib.error

def req(url, data=None, headers=None, timeout=60):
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
print(body[:500].decode("utf-8", "replace"))

status, body, _ = req("http://127.0.0.1:3425/mcp/magpie/hub")
print("loopback GET hub", status, body[:200].decode("utf-8", "replace").replace("\n", " "))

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
print(body.decode("utf-8", "replace")[:600].replace("\n", " "))
session = hdrs.get("Mcp-Session-Id") or hdrs.get("mcp-session-id")
headers = {}
if session:
    headers["Mcp-Session-Id"] = session
    print("session yes")
status, body, _ = req(
    "http://127.0.0.1:3425/mcp/magpie/hub",
    data={"jsonrpc": "2.0", "id": 2, "method": "tools/list", "params": {}},
    headers=headers,
    timeout=90,
)
print("loopback tools/list", status)
print(body.decode("utf-8", "replace")[:2000].replace("\n", " "))
PY
