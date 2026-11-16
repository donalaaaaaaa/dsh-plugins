"""Export readable Markdown reports using the existing python-docx dependency."""
from pathlib import Path
import re
import sys
from docx import Document
from docx.shared import Inches, Pt

source, target = map(Path, sys.argv[1:3])
text = source.read_text(encoding="utf-8-sig")
doc = Document()
section = doc.sections[0]
section.top_margin = section.bottom_margin = Inches(.8)
section.left_margin = section.right_margin = Inches(.85)
normal = doc.styles["Normal"]
normal.font.name = "Noto Sans CJK SC"
normal.font.size = Pt(10.5)
normal.paragraph_format.space_after = Pt(7)
doc.core_properties.title = source.stem
doc.core_properties.subject = "Cowork Markdown report"
lines = text.splitlines()
code = False


def visible(value):
    value = re.sub(r"\[([^\]]+)\]\((https?://[^)\s]+)\)", r"\1 (\2)", value)
    return re.sub(r"(\*\*|__)(.*?)\1", r"\2", value)


index = 0
while index < len(lines):
    line = lines[index]
    if line.startswith("```"):
        code = not code
    elif code:
        run = doc.add_paragraph().add_run(line)
        run.font.name = "DejaVu Sans Mono"
        run.font.size = Pt(9)
    elif index + 1 < len(lines) and "|" in line and re.match(r"^\s*\|?[\s:|-]+\|\s*$", lines[index + 1]):
        rows = [[cell.strip() for cell in line.strip().strip("|").split("|")]]
        index += 2
        while index < len(lines) and "|" in lines[index] and lines[index].strip():
            rows.append([cell.strip() for cell in lines[index].strip().strip("|").split("|")])
            index += 1
        table = doc.add_table(rows=len(rows), cols=max(map(len, rows)))
        table.style = "Table Grid"
        for row_index, row in enumerate(rows):
            for column, cell in enumerate(row):
                table.cell(row_index, column).text = visible(cell)
        continue
    elif re.match(r"^#{1,6}\s", line):
        level = len(line) - len(line.lstrip("#"))
        doc.add_heading(visible(line[level:].strip()), level=min(level, 6))
    elif re.match(r"^\s*[-*+]\s", line):
        doc.add_paragraph(visible(re.sub(r"^\s*[-*+]\s+", "", line)), style="List Bullet")
    elif re.match(r"^\s*\d+\.\s", line):
        doc.add_paragraph(visible(re.sub(r"^\s*\d+\.\s+", "", line)), style="List Number")
    elif line.strip():
        doc.add_paragraph(visible(line.lstrip("> ")))
    index += 1
doc.save(target)
