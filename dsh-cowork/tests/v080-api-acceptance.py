"""Exercise the isolated plugin API with generated documents; no browser automation."""
from pathlib import Path
import hashlib
import http.cookiejar
import io
import json
import os
import subprocess
import sys
import time
import urllib.request
import uuid
import zipfile

from docx import Document
from docx.shared import Inches, Pt
from pypdf import PdfReader

base = sys.argv[1] if len(sys.argv) > 1 else os.environ.get("COWORK_TEST_URL", "http://127.0.0.1:8121")
evidence = Path(sys.argv[2] if len(sys.argv) > 2 else os.environ.get("COWORK_EVIDENCE_DIR", "artifacts/v080")).resolve()
evidence.mkdir(parents=True, exist_ok=True)
suffix = uuid.uuid4().hex[:8]
fixtures = evidence / ("documents-" + suffix)
fixtures.mkdir()
jar = http.cookiejar.CookieJar()
client = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(jar))
client.open(base + "/launch", timeout=30).read()
report = {"base": base, "startedAt": time.time(), "fixtureDirectory": str(fixtures)}


def call(path, data=None):
    request = urllib.request.Request(
        base + "/api/cowork/" + path,
        data=None if data is None else json.dumps(data).encode(),
        headers={"Content-Type": "application/json"},
    )
    return json.load(client.open(request, timeout=120))


def upload(name, content):
    boundary = "cowork-" + uuid.uuid4().hex
    body = (
        f'--{boundary}\r\nContent-Disposition: form-data; name="file"; filename="{name}"\r\n'
        "Content-Type: application/octet-stream\r\n\r\n"
    ).encode() + content + f"\r\n--{boundary}--\r\n".encode()
    request = urllib.request.Request(
        base + "/api/cowork/file", data=body,
        headers={"Content-Type": "multipart/form-data; boundary=" + boundary},
    )
    return json.load(client.open(request, timeout=30))


def convert(source):
    subprocess.run(
        ["soffice", "-env:UserInstallation=" + (fixtures / "lo-profile").as_uri(),
         "--headless", "--convert-to", "pdf", "--outdir", str(fixtures), str(source)],
        check=True, capture_output=True, timeout=60,
    )
    output = source.with_suffix(".pdf")
    assert output.exists(), "LibreOffice did not produce the document render"
    return output


long_text = upload("long-" + suffix + ".md", ("first " * 35000 + "THE_END").encode())
overview = call("document?id=" + long_text["id"])
assert overview["truncated"] is True
last = call("document?id=" + long_text["id"] + "&page=" + str(overview["totalPages"]))
assert "THE_END" in last["text"]
report["longDocument"] = {"id": long_text["id"], "segments": overview["totalPages"], "laterSegmentReadable": True}

markdown = """# Cowork 文档导出验收

中文报告的段落、表格和来源链接应完整保留。

| 项目 | 状态 |
| --- | --- |
| 云端恢复 | 已完成 |
| 文档导出 | 待校验 |

- 输入资料与任务关联
- 中断后继续工作

[Node 子进程文档](https://nodejs.org/docs/latest-v24.x/api/child_process.html)
"""
source = upload("report-" + suffix + ".md", markdown.encode())
exported = call("document", {"action": "export-docx", "id": source["id"]})
assert exported["sourceDocumentId"] == source["id"]
download = client.open(base + "/api/cowork/document?id=" + exported["id"] + "&download=1").read()
docx_path = fixtures / "exported-report.docx"
docx_path.write_bytes(download)
with zipfile.ZipFile(io.BytesIO(download)) as archive:
    xml = archive.read("word/document.xml").decode()
assert "<w:tbl>" in xml and "云端恢复" in xml and "child_process.html" in xml
rendered = convert(docx_path)
render_text = "\n".join(page.extract_text() for page in PdfReader(rendered).pages)
assert "Cowork" in render_text and "云端恢复" in render_text and "child_process.html" in render_text
subprocess.run(["pdftoppm", "-r", "110", "-png", "-singlefile", str(rendered), str(fixtures / "exported-report")], check=True, capture_output=True, timeout=30)
report["docx"] = {"sourceId": source["id"], "resultId": exported["id"], "path": str(docx_path), "render": str(rendered), "pages": len(PdfReader(rendered).pages), "tablesAndSourcesPreserved": True}

# Produce an image-only PDF from a rendered page, rather than a blank PDF.
ocr_doc = Document()
ocr_doc.styles["Normal"].font.size = Pt(18)
ocr_doc.add_heading("COWORK OCR CHECK 2026", 1)
ocr_doc.add_paragraph("Scanned document text must be readable.")
ocr_doc.add_paragraph("中文扫描文档识别测试。")
ocr_source = fixtures / "ocr-source.docx"
ocr_doc.save(ocr_source)
ocr_pdf = convert(ocr_source)
subprocess.run(["pdftoppm", "-r", "180", "-png", "-singlefile", str(ocr_pdf), str(fixtures / "ocr-page")], check=True, capture_output=True, timeout=30)
scan_doc = Document()
scan_doc.add_picture(str(fixtures / "ocr-page.png"), width=Inches(5.8))
scan_path = fixtures / "scanned.docx"
scan_doc.save(scan_path)
scan_pdf = convert(scan_path)
assert not any(page.extract_text().strip() for page in PdfReader(scan_pdf).pages)
scanned = upload("scanned-" + suffix + ".pdf", scan_pdf.read_bytes())
before = call("document?id=" + scanned["id"])
assert before["status"] == "needs-ocr"
recognized = call("document", {"action": "ocr", "id": scanned["id"], "page": 1})
assert recognized["status"] == "ready" and "COWORK" in recognized["text"] and "2026" in recognized["text"]
reference = call("document", {"action": "reference", "id": scanned["id"], "page": 1, "ocr": True})
assert reference["textPath"] and reference["page"] == 1
report["ocr"] = {"id": scanned["id"], "statusBefore": before["status"], "statusAfter": recognized["status"], "text": recognized["text"], "pageReference": True, "originalSha256": hashlib.sha256(scan_pdf.read_bytes()).hexdigest()}
assert hashlib.sha256(client.open(base + "/api/cowork/document?id=" + scanned["id"] + "&download=1").read()).hexdigest() == report["ocr"]["originalSha256"]

report["completedAt"] = time.time()
(evidence / "document-acceptance.json").write_text(json.dumps(report, ensure_ascii=False, indent=2))
print(json.dumps({"longDocument": True, "docxRendered": True, "scannedPdfOCR": True, "evidence": str(evidence / "document-acceptance.json")}))
