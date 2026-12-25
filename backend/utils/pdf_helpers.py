from __future__ import annotations

import html
import shutil
from pathlib import Path

import docx
import openpyxl
import pymupdf as fitz
from pptx import Presentation


def extract_pages_text_any(src: Path) -> list[str]:
    """Extract readable text blocks from PDF, DOCX, XLSX, PPTX, HTML, TXT, or Image."""
    ext = src.suffix.lower()

    if ext == ".pdf":
        doc = fitz.open(str(src))
        pages = [(p.get_text("text") or "").strip() for p in doc]
        doc.close()
        return pages

    if ext == ".docx":
        d = docx.Document(str(src))
        lines = [p.text.strip() for p in d.paragraphs if p.text.strip()]
        for table in d.tables:
            for row in table.rows:
                row_txt = " | ".join(c.text.strip() for c in row.cells if c.text.strip())
                if row_txt:
                    lines.append(row_txt)
        return ["\n".join(lines)] if lines else [""]

    if ext == ".xlsx":
        wb = openpyxl.load_workbook(str(src), data_only=True)
        sheets: list[str] = []
        for name in wb.sheetnames:
            ws = wb[name]
            rows = [
                " | ".join(str(v) for v in row if v is not None)
                for row in ws.iter_rows(values_only=True)
            ]
            non_empty = [r for r in rows if r.strip()]
            if non_empty:
                sheets.append(f"Sheet {name}:\n" + "\n".join(non_empty))
        return sheets or [""]

    if ext == ".pptx":
        prs = Presentation(str(src))
        slides: list[str] = []
        for slide in prs.slides:
            parts: list[str] = []
            for shape in slide.shapes:
                if getattr(shape, "has_text_frame", False):
                    txt = shape.text_frame.text.strip()
                    if txt:
                        parts.append(txt)
            slides.append("\n".join(parts))
        return slides or [""]

    if ext in {".png", ".jpg", ".jpeg", ".webp", ".bmp", ".tiff"}:
        tesseract_cmd = shutil.which("tesseract")
        if tesseract_cmd:
            import pytesseract
            from PIL import Image

            pytesseract.pytesseract.tesseract_cmd = tesseract_cmd
            with Image.open(src) as img:
                txt = (pytesseract.image_to_string(img) or "").strip()
                return [txt] if txt else [f"Image uploaded ({src.name})."]
        return [f"Image document ({src.name}). Install Tesseract OCR on host for bitmap text extraction."]

    return [src.read_text(encoding="utf-8", errors="replace").strip()]


def render_html_to_pdf_with_fitz(html_content: str, output_pdf: Path) -> Path:
    """Render HTML/CSS to a paginated A4 PDF using PyMuPDF's built-in Story engine."""
    story = fitz.Story(html=html_content)
    writer = fitz.DocumentWriter(str(output_pdf))
    mediabox = fitz.paper_rect("a4")
    where = mediabox + (36, 36, -36, -36)

    more = True
    while more:
        dev = writer.begin_page(mediabox)
        more, _ = story.place(where)
        story.draw(dev, None)
        writer.end_page()
    writer.close()
    return output_pdf


def render_text_to_pdf(
    text: str, output_pdf: Path, heading: str | None = None
) -> Path:
    """Render plain/Unicode text cleanly into a multi-page A4 PDF."""
    paragraphs = [
        f"<p style='margin: 0 0 10px 0; line-height: 1.55; font-size: 11pt; color: #1B1B24;'>{html.escape(line)}</p>"
        for line in text.splitlines()
        if line.strip()
    ]
    if not paragraphs:
        paragraphs = [
            "<p style='font-size: 11pt; color: #464555;'>(No text content extracted.)</p>"
        ]

    header_html = (
        f"<h1 style='font-size: 16pt; color: #3525CD; margin: 0 0 14px 0; border-bottom: 1px solid #C7D2FE; padding-bottom: 8px;'>{html.escape(heading)}</h1>"
        if heading
        else ""
    )
    html_doc = f"""
    <html>
      <body style="font-family: sans-serif; color: #1B1B24;">
        {header_html}
        {''.join(paragraphs)}
      </body>
    </html>
    """
    return render_html_to_pdf_with_fitz(html_doc, output_pdf)
