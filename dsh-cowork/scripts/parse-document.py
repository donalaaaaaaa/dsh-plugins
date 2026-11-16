"""Local, bounded extraction. Explicit pages can reach beyond the overview limit."""
import json
import math
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile


def extract(path, ext, options):
    limit = 200000
    page = options.get("page")
    segments = []
    truncated = False
    unit = "segment"
    if ext in (".txt", ".md"):
        text = path.read_bytes().decode("utf-8-sig")
        chunks = [text[i:i + 10000] for i in range(0, len(text), 10000)] or [""]
        total = len(chunks)
        get_text = lambda index: chunks[index]
    elif ext == ".docx":
        from docx import Document
        from docx.table import Table
        chunks = []
        # python-docx 1.2 iter_inner_content preserves paragraph/table order.
        for block in Document(path).iter_inner_content():
            text = "\n".join(" | ".join(cell.text for cell in row.cells) for row in block.rows) if isinstance(block, Table) else block.text
            if text.strip():
                chunks.extend(text[i:i + 10000] for i in range(0, len(text), 10000))
        chunks = chunks or [""]
        total = len(chunks)
        get_text = lambda index: chunks[index]
    elif ext == ".pdf":
        from pypdf import PdfReader
        reader = PdfReader(path)
        if reader.is_encrypted:
            raise ValueError("Encrypted PDF is not supported")
        unit = "page"
        total = len(reader.pages)
        get_text = lambda index: reader.pages[index].extract_text() or ""
    else:
        return {"status": "unsupported", "text": "", "segments": []}
    if page is not None and (not isinstance(page, int) or not 1 <= page <= total):
        raise ValueError("Page or segment is outside the document")
    if options.get("ocr"):
        if ext != ".pdf":
            raise ValueError("OCR is supported for PDF pages")
        if not shutil.which("pdftoppm") or not shutil.which("tesseract"):
            raise ValueError("OCR dependencies missing: install poppler-utils and tesseract")
        page = page or 1
        with tempfile.TemporaryDirectory(prefix="cowork-ocr-") as temporary:
            prefix = str(Path(temporary) / "page")
            subprocess.run(["pdftoppm", "-f", str(page), "-l", str(page), "-r", "180",
                            "-scale-to", "2600", "-singlefile", "-png", str(path), prefix],
                           check=True, capture_output=True, timeout=45)
            result = subprocess.run(["tesseract", prefix + ".png", "stdout", "-l",
                                     os.environ.get("COWORK_OCR_LANG", "chi_sim+eng"), "--psm", "3"],
                                    check=True, capture_output=True, text=True, timeout=45)
            text = result.stdout[:limit]
            return {"status": "ready" if text.strip() else "needs-ocr", "text": text,
                    "segments": [{"kind": "page", "index": page, "text": text}],
                    "totalPages": total, "page": page, "unit": unit, "ocr": True,
                    "truncated": len(result.stdout) > limit}
    indices = [page - 1] if page else range(min(total, 200))
    count = 0
    for index in indices:
        original = get_text(index)
        text = original[:max(0, limit - count)]
        truncated = truncated or len(text) < len(original)
        segments.append({"kind": unit, "index": index + 1, "text": text})
        count += len(text)
        if count >= limit:
            break
    if not page and len(segments) < total:
        truncated = True
    text = "\n\n".join(segment["text"] for segment in segments)
    return {"status": "needs-ocr" if ext == ".pdf" and not text.strip() else "ready",
            "text": text, "segments": segments, "truncated": truncated,
            "totalPages": total, "page": page, "unit": unit}


if __name__ == "__main__":
    try:
        result = extract(Path(sys.argv[1]), sys.argv[2].lower(),
                         json.loads(sys.argv[3]) if len(sys.argv) > 3 else {})
    except Exception as error:
        result = {"status": "error", "error": str(error)[:300], "text": "", "segments": []}
    print(json.dumps(result, ensure_ascii=False))
