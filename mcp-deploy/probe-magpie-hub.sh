#!/usr/bin/env bash
set -euo pipefail
KEY=$(tr -d '\r\n' < /c/Users/c8588/.ssh/magpie-mcp.key)
UA='Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36'
INIT='{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2024-11-05","capabilities":{},"clientInfo":{"name":"dsh-probe","version":"0"}}}'
probe() {
  local path="$1"
  local code body
  body=$(mktemp)
  code=$(curl -sS -o "$body" -w '%{http_code}' \
    --http1.1 \
    -A "$UA" \
    -H "Authorization: Bearer ${KEY}" \
    -H "Content-Type: application/json" \
    -H "Accept: application/json, text/event-stream" \
    --data "$INIT" \
    "https://magpie.cl-ai.app${path}")
  local snippet
  snippet=$(python3 - "$body" <<'PY'
import json,sys
raw=open(sys.argv[1],encoding='utf-8',errors='replace').read()
payload=raw
if raw.startswith('event:') or 'data:' in raw[:80]:
    lines=[ln[5:].strip() for ln in raw.splitlines() if ln.startswith('data:')]
    payload=lines[0] if lines else raw
try:
    data=json.loads(payload)
    info=(data.get('result') or {}).get('serverInfo') or {}
    print(f"json name={info.get('name')} ver={info.get('version')}")
except Exception:
    print('body=' + raw[:80].replace('\n',' '))
PY
)
  echo "$path HTTP $code $snippet"
  rm -f "$body"
}
probe /mcp/magpie/hub
probe /mcp/context7
probe /mcp/exa
probe /mcp/github
probe /mcp/papersearch
probe /mcp/magpie/context7
probe /mcp/magpie/exa
probe /mcp/magpie/github
probe /mcp/magpie/papersearch
probe /mcp/magpie/hub/context7
probe /mcp/magpie/web-search
probe /mcp/magpie/vision
probe /mcp/magpie/image
