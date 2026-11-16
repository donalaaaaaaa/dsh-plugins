"""Start the isolated development host using the existing host's in-memory settings."""
from pathlib import Path
import argparse
import os
import signal
import shutil
import socket
import subprocess
import time

root = Path("/data/claude/dsh-cowork-v080")
logs = Path("/data/claude/dsh-v080-logs")
logs.mkdir(mode=0o700, exist_ok=True)
arguments=argparse.ArgumentParser()
arguments.add_argument("--restart",action="store_true")
options=arguments.parse_args()
if options.restart:
    for name, expected in [("bridge",str(root/"scripts/ui-bridge.mjs")),("web","8120")]:
        saved=logs/(name+".pid")
        if not saved.exists():
            continue
        pid=int(saved.read_text())
        proc=Path("/proc")/str(pid)
        if not proc.exists():
            continue
        args=(proc/"cmdline").read_bytes().split(b"\0")
        assert (proc/"cwd").resolve()==root and expected.encode() in args, "Candidate PID ownership changed"
        log=logs/(name+".stdout.log")
        if log.exists():
            shutil.copy2(log,logs/(name+"."+str(time.time_ns())+".previous.log"))
        os.kill(pid,signal.SIGTERM)
        for _ in range(100):
            if not proc.exists() or (proc/"stat").read_text().split()[2]=="Z":
                break
            time.sleep(.1)
        else:
            raise RuntimeError("Candidate did not stop gracefully")
owners = []
for proc in Path("/proc").iterdir():
    if not proc.name.isdigit():
        continue
    try:
        args = (proc / "cmdline").read_bytes().split(b"\0")
        if (proc / "cwd").resolve() == Path("/data/claude/dsh-cowork-prototype") and b"8100" in args:
            owners.append(proc)
    except (PermissionError, FileNotFoundError, ProcessLookupError):
        pass
assert len(owners) == 1, "Expected one existing DSH host"
runtime = dict(part.split("=", 1) for part in (owners[0] / "environ").read_text().split("\0") if "=" in part)
runtime.update(DSH_HOME="/data/claude/dsh-v080", COWORK_DOCUMENTS_ROOT=str(root / "workspace"),
               COWORK_DSH_CLI="/data/claude/tools/cowork-runtime/node_modules/@deepseek-ai/dsh/lib/bin.js",
               COWORK_PYTHON="/data/claude/tools/cowork-python-v080/bin/python",
               COWORK_WEB_LOG=str(logs / "web.stdout.log"), COWORK_WEB_PORT="8120", COWORK_BRIDGE_PORT="8121")
node = "/data/claude/tools/node-v24.22.3-linux-x64/bin/node"
runtime["PATH"] = str(Path(node).parent) + ":" + runtime["PATH"]
for port in (8120, 8121):
    with socket.socket() as probe:
        assert probe.connect_ex(("127.0.0.1", port)) != 0, f"Port {port} already in use"
with (logs / "install.log").open("w") as log:
    result = subprocess.run([node, runtime["COWORK_DSH_CLI"], "plugin", "--profile", "web",
                             "add", "file:" + str(root)], cwd=root, env=runtime, stdout=log, stderr=log)
assert result.returncode == 0, "Candidate plugin installation failed; see private install.log"
for name, args in [
    ("web", [runtime["COWORK_DSH_CLI"], "--profile", "web", "--host", "127.0.0.1", "--port", "8120", "--no-open"]),
    ("bridge", [str(root / "scripts/ui-bridge.mjs")]),
]:
    path = logs / (name + ".stdout.log")
    fd = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, "w") as out:
        child = subprocess.Popen([node, *args], cwd=root, env=runtime, stdin=subprocess.DEVNULL,
                                 stdout=out, stderr=out, start_new_session=True)
    (logs / (name + ".pid")).write_text(str(child.pid))
    print(name + "_pid=" + str(child.pid))
