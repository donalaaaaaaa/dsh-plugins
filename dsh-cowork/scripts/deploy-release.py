"""Deploy the verified candidate to this host, preserving data and a source/profile rollback."""
from pathlib import Path
import hashlib
import http.cookiejar
import json
import os
import re
import shutil
import signal
import subprocess
import time
import urllib.request

source=Path("/data/claude/dsh-cowork-v080").resolve()
target=Path("/data/claude/dsh-cowork-prototype").resolve()
evidence=Path("/data/claude/cowork-v080-evidence")
home=Path("/data/claude/dsh-isolated")
assert source==Path("/data/claude/dsh-cowork-v080") and target==Path("/data/claude/dsh-cowork-prototype")
assert json.loads((source/"package.json").read_text())["version"]=="0.8.0"
baseline=json.loads((evidence/"takeover-baseline.json").read_text())
for name,digest in baseline["mainSource"].items():
    path=target/name
    assert path.is_file() and hashlib.sha256(path.read_bytes()).hexdigest()==digest, "Main source changed: "+name
owners=[]
for proc in Path("/proc").iterdir():
    if not proc.name.isdigit():
        continue
    try:
        args=(proc/"cmdline").read_bytes().split(b"\0")
        if (proc/"cwd").resolve()==target and b"8100" in args:
            owners.append(proc)
    except (FileNotFoundError,PermissionError,ProcessLookupError):
        pass
assert len(owners)==1, "Expected one running main host"
owner=owners[0]
runtime=dict(x.split("=",1) for x in (owner/"environ").read_text().split("\0") if "=" in x)
node=str((owner/"exe").resolve())
log=(owner/"fd/1").resolve()
assert runtime.get("DSH_HOME")==str(home) and log==Path("/data/claude/dsh-logs/web.stdout.log")
original_args=[part.decode() for part in (owner/"cmdline").read_bytes().split(b"\0") if part][1:]


def status():
    token=re.findall(r"token=([A-Za-z0-9_-]+)",log.read_text())[-1]
    jar=http.cookiejar.CookieJar()
    client=urllib.request.build_opener(urllib.request.HTTPCookieProcessor(jar))
    client.open("http://127.0.0.1:8100/?token="+token,timeout=10).read()
    return json.load(client.open("http://127.0.0.1:8100/api/cowork/status",timeout=45))


before=status()
if "defaultModel" not in before["runtime"]:
    # The old 0.6 API does not publish the native default; read its owning profile entry.
    lines=(home/"profiles/web/cordis.patch.yml").read_text().splitlines()
    start=next(i for i,line in enumerate(lines) if re.match(r"^- id:\s*agent-default-model\s*$",line))
    selection={}
    for line in lines[start+1:]:
        if line.startswith("- "):
            break
        match=re.match(r"^\s+(provider|model|reasoningEffort):\s*(.+)$",line)
        if match:
            selection[match[1]]=match[2].strip().strip("'\"")
    assert selection.get("provider") and selection.get("model"), "Native model profile could not be read"
    before["runtime"]["defaultModel"]=selection
assert before["runtime"]["idle"], "Main host has an active task"
assert not any(job["state"] in ["snapshotting","uploading","downloading","verifying","migrating","starting"] for job in before["jobs"]), "Wait for the active main job"
before_documents={str(p.relative_to(target/"workspace")):hashlib.sha256(p.read_bytes()).hexdigest() for p in (target/"workspace").rglob("*") if p.is_file()}
backup=Path("/data/claude")/("cowork-release-backup-0.6.0-"+str(time.time_ns()))
backup.mkdir(mode=0o700)
shutil.copytree(target,backup/"source",ignore=shutil.ignore_patterns("workspace","node_modules","__pycache__"))
shutil.copytree(home/"profiles",backup/"profiles")
shutil.copytree(home/"cowork-jobs",backup/"cowork-jobs")
shutil.copy2(log,backup/"main-startup.log")
(backup/"predeployment-state.json").write_text(json.dumps({"defaultModel":before["runtime"]["defaultModel"],"sessions":before["runtime"]["storedSessions"],"documents":before_documents},indent=2))
old_sources=[]
files=[]
for directory in ["lib","scripts","tests"]:
    files.extend(p for p in (source/directory).rglob("*") if p.is_file() and "__pycache__" not in p.parts)
files.extend(source/name for name in ["package.json","requirements.lock","cordis.patch.yml","README.md","VERIFICATION.md","MOTION.md","LICENSE"])
for path in files:
    name=path.relative_to(source)
    destination=(target/name).resolve()
    assert destination.is_relative_to(target), "Destination escaped the owned source"
    if destination.exists():
        assert str(name) in baseline["mainSource"], "An unrelated main file would be overwritten: "+str(name)
        old_sources.append(name)


def launch(args,environment):
    fd=os.open(log,os.O_WRONLY|os.O_CREAT|os.O_TRUNC,0o600)
    with os.fdopen(fd,"w") as output:
        return subprocess.Popen([node,*args],cwd=target,env=environment,stdin=subprocess.DEVNULL,
                                stdout=output,stderr=output,start_new_session=True)


os.kill(int(owner.name),signal.SIGTERM)
for _ in range(450):
    if not owner.exists() or (owner/"stat").read_text().split()[2]=="Z":
        break
    time.sleep(.1)
else:
    # The task and job admission checks above establish an idle, persisted host.
    assert (owner/"cwd").resolve()==target, "Main PID ownership changed"
    os.kill(int(owner.name),signal.SIGKILL)
    for _ in range(100):
        if not owner.exists() or (owner/"stat").read_text().split()[2]=="Z":
            break
        time.sleep(.1)
    else:
        raise RuntimeError("Main host could not be stopped")
child=None
try:
    for path in files:
        destination=target/path.relative_to(source)
        destination.parent.mkdir(parents=True,exist_ok=True)
        temporary=destination.with_name(destination.name+".deploy-tmp")
        shutil.copy2(path,temporary)
        os.replace(temporary,destination)
    updated={**runtime,
             "COWORK_PYTHON":"/data/claude/tools/cowork-python-v080/bin/python",
             "COWORK_DSH_CLI":"/data/claude/tools/cowork-runtime/node_modules/@deepseek-ai/dsh/lib/bin.js"}
    cli=updated["COWORK_DSH_CLI"]
    with (backup/"installation.log").open("w") as output:
        subprocess.run([node,cli,"plugin","--profile","web","add","file:"+str(target)],cwd=target,
                       env=updated,stdout=output,stderr=output,check=True,timeout=120)
    child=launch([cli,"--profile","web","--host","127.0.0.1","--port","8100","--no-open"],updated)
    for _ in range(60):
        assert child.poll() is None, "Updated main host exited"
        try:
            after=status()
            break
        except (OSError,ValueError,IndexError):
            time.sleep(.5)
    else:
        raise RuntimeError("Updated main host did not become ready")
    assert before["runtime"]["defaultModel"]==after["runtime"]["defaultModel"], "Main default model changed"
    assert {s["id"] for s in before["runtime"]["storedSessions"]}<={s["id"] for s in after["runtime"]["storedSessions"]}, "An original Session is missing"
    # Reconciliation may update documents.json; originals and results must keep their bytes.
    for name,digest in before_documents.items():
        if name=="documents.json":
            continue
        assert hashlib.sha256((target/"workspace"/name).read_bytes()).hexdigest()==digest, "User document changed: "+name
    result={"version":"0.8.0","pid":child.pid,"backup":str(backup),"port":8100,
            "defaultModel":after["runtime"]["defaultModel"],"originalSessionsPreserved":True,
            "originalDocumentsPreserved":True,"sessionCount":len(after["runtime"]["storedSessions"]),
            "documentCount":len(after["documents"]),
            "sourceHashes":{str(path.relative_to(source)):hashlib.sha256(path.read_bytes()).hexdigest() for path in files}}
    (evidence/"deployment.json").write_text(json.dumps(result,indent=2))
    print(json.dumps({key:value for key,value in result.items() if key!="sourceHashes"}))
except Exception:
    if child and child.poll() is None:
        child.terminate()
        child.wait(timeout=15)
    for name in old_sources:
        shutil.copy2(backup/"source"/name,target/name)
    for path in (backup/"profiles").rglob("*"):
        if path.is_file():
            destination=home/"profiles"/path.relative_to(backup/"profiles")
            destination.parent.mkdir(parents=True,exist_ok=True)
            shutil.copy2(path,destination)
    recovered=launch(original_args,runtime)
    print(json.dumps({"rolledBack":True,"pid":recovered.pid,"backup":str(backup)}))
    raise
