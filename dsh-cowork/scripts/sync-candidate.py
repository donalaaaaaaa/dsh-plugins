"""Copy owned source files to the isolated candidate; never copy workspace data."""
from pathlib import Path
import base64
import io
import subprocess
import zipfile

root = Path(__file__).resolve().parent.parent
buffer = io.BytesIO()
with zipfile.ZipFile(buffer, "w", zipfile.ZIP_DEFLATED) as archive:
    for folder in ("lib", "tests", "scripts", "src"):
        if (root / folder).exists():
            for path in (root / folder).rglob("*"):
                if path.is_file() and "__pycache__" not in path.parts:
                    archive.write(path, path.relative_to(root))
    for name in ("package.json", "requirements.lock", "cordis.patch.yml", "README.md", "VERIFICATION.md", "MOTION.md", "LICENSE"):
        archive.write(root / name, name)
payload = base64.b64encode(buffer.getvalue()).decode()
remote = """import base64,io,zipfile,os
from pathlib import Path
root=Path('/data/claude/dsh-cowork-v080').resolve()
assert root==Path('/data/claude/dsh-cowork-v080') and root.is_dir()
with zipfile.ZipFile(io.BytesIO(base64.b64decode(PAYLOAD))) as z:
 for name in z.namelist():
  p=(root/name).resolve()
  assert p.is_relative_to(root) and 'workspace' not in Path(name).parts
  p.parent.mkdir(parents=True,exist_ok=True)
  temp=p.with_name(p.name+'.sync-tmp')
  temp.write_bytes(z.read(name));os.replace(temp,p)
print('candidate_source_synced')
""".replace("PAYLOAD", repr(payload))
subprocess.run(["ssh", "instabox-cl", "python3 -"], input=remote, text=True, check=True)
