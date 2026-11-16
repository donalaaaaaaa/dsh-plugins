from pathlib import Path
import sys
from docx import Document
from pypdf import PdfWriter
from pypdf.generic import DictionaryObject,NameObject,DecodedStreamObject
root=Path(sys.argv[1]) if len(sys.argv)>1 else Path(__file__).resolve().parent.parent/'tests'/'fixtures'
root.mkdir(parents=True,exist_ok=True)
(root/'brief.md').write_text('# SQLite document task\nSQLite WAL allows readers and a writer to work concurrently.\nUse official sources and write a concise report.\n',encoding='utf-8')
(root/'brief.txt').write_text('Plain text document test.',encoding='utf-8')
doc=Document();doc.add_heading('文档测试',0);doc.add_paragraph('这是用于验证 Word 文档读取的本地内容。')
doc.add_paragraph('BEFORE_TABLE')
doc.add_table(rows=1,cols=1).cell(0,0).text='TABLE_CONTENT'
doc.add_paragraph('AFTER_TABLE')
doc.save(root/'brief.docx')
writer=PdfWriter();page=writer.add_blank_page(width=500,height=600)
font=DictionaryObject({NameObject('/Type'):NameObject('/Font'),NameObject('/Subtype'):NameObject('/Type1'),NameObject('/BaseFont'):NameObject('/Helvetica')})
page[NameObject('/Resources')]=DictionaryObject({NameObject('/Font'):DictionaryObject({NameObject('/F1'):writer._add_object(font)})})
stream=DecodedStreamObject();stream.set_data(b'BT /F1 12 Tf 40 540 Td (PDF document text for SQLite WAL testing.) Tj ET');page[NameObject('/Contents')]=writer._add_object(stream)
with open(root/'brief.pdf','wb') as output:writer.write(output)
blank=PdfWriter();blank.add_blank_page(width=500,height=600)
with open(root/'scan.pdf','wb') as output:blank.write(output)
print('four document fixtures and OCR refusal fixture created')
