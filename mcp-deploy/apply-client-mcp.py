#!/usr/bin/env python3
"""Apply Magpie hub + Colab MCP to Claude Code without printing secrets."""
from __future__ import annotations

import json
import os
import stat
from datetime import datetime, timezone
from pathlib import Path

KEY_PATH = Path(r"C:\Users\c8588\.ssh\magpie-mcp.key")
CLAUDE_JSON = Path(r"C:\Users\c8588\.claude.json")
CLAUDE_SETTINGS = Path(r"C:\Users\c8588\.claude\settings.json")
BACKUP_DIR = Path(r"D:\.agent\.deepseek\mcp-deploy\backups")
HUB_URL = "https://magpie.cl-ai.app/mcp/magpie/hub"
WSL = r"C:\Windows\System32\wsl.exe"
COLAB_ARGS = ["-d", "Ubuntu-24.04", "--", "/home/c8588/.local/bin/colab-mcp-serve"]


def backup(path: Path) -> None:
    if not path.is_file():
        return
    BACKUP_DIR.mkdir(parents=True, exist_ok=True)
    stamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    dest = BACKUP_DIR / f"{path.name}.{stamp}.bak"
    dest.write_bytes(path.read_bytes())
    print(f"backup {path.name} -> {dest.name}")


def load_json(path: Path) -> dict:
    return json.loads(path.read_text(encoding="utf-8"))


def dump_json(path: Path, data: dict) -> None:
    text = json.dumps(data, ensure_ascii=False, indent=2)
    if not text.endswith("\n"):
        text += "\n"
    path.write_text(text, encoding="utf-8")


def main() -> int:
    key = KEY_PATH.read_text(encoding="utf-8").strip()
    if not key or len(key) < 20:
        print("missing_key")
        return 1
    try:
        os.chmod(KEY_PATH, stat.S_IRUSR | stat.S_IWUSR)
    except OSError:
        pass

    backup(CLAUDE_JSON)
    claude = load_json(CLAUDE_JSON)
    servers = claude.get("mcpServers")
    if not isinstance(servers, dict):
        servers = {}
    servers["magpie-hub"] = {
        "type": "http",
        "url": HUB_URL,
        "headers": {"Authorization": f"Bearer {key}"},
        "alwaysLoad": False,
    }
    servers["colab"] = {
        "command": WSL,
        "args": COLAB_ARGS,
        "alwaysLoad": False,
    }
    claude["mcpServers"] = servers
    dump_json(CLAUDE_JSON, claude)
    print("claude.json mcpServers", sorted(servers.keys()), "alwaysLoad=false")

    backup(CLAUDE_SETTINGS)
    settings = load_json(CLAUDE_SETTINGS)
    env = settings.get("env")
    if not isinstance(env, dict):
        env = {}
    env["ENABLE_TOOL_SEARCH"] = "true"
    env["MCP_DISCOVERY_CACHE"] = "1"
    settings["env"] = env
    dump_json(CLAUDE_SETTINGS, settings)
    print("settings env ENABLE_TOOL_SEARCH MCP_DISCOVERY_CACHE")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
