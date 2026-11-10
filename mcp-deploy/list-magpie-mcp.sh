#!/usr/bin/env bash
set -euo pipefail
ssh -i /c/Users/c8588/.ssh/cli.pem -o StrictHostKeyChecking=accept-new admin@8.220.222.141 'sudo python3 -' <<'PY'
import json
from pathlib import Path
from urllib.parse import urlparse
p = Path("/srv/magpie-native/config/magpie/library.json")
d = json.loads(p.read_text())
print("mcpHub", d.get("mcpHub"))
mcp = d.get("mcp") or []
print("count", len(mcp))
secret_keys = {"env", "headers", "token", "apiKey", "api_key", "authorization"}
for x in mcp:
    if not isinstance(x, dict):
        print(type(x).__name__, str(x)[:80])
        continue
    y = {}
    for k, v in x.items():
        lk = k.lower()
        if lk in secret_keys or any(s in lk for s in ("key", "secret", "token", "password", "auth")):
            continue
        y[k] = v
    if isinstance(y.get("url"), str) and "://" in y["url"]:
        u = urlparse(y["url"])
        y["url"] = f"{u.scheme}://{u.netloc}{u.path}"
    print(json.dumps(y, ensure_ascii=False)[:500])
PY
