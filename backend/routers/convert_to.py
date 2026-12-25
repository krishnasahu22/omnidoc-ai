from __future__ import annotations

import contextlib
import io
import shutil
import subprocess
from pathlib import Path

import docx
import httpx
import img2pdf
import openpyxl
from fastapi import APIRouter, BackgroundTasks, File, Form, HTTPException, UploadFile
from PIL import Image, ImageOps
from pptx import Presentation

from utils.files import cleanup_dir, file_download_response, make_work_dir, save_upload
from utils.pdf_helpers import render_html_to_pdf_with_fitz, render_text_to_pdf

router = APIRouter(prefix="/api", tags=["Convert to PDF"])


def _find_libreoffice() -> str | None:
    found = shutil.which("soffice") or shutil.which("libreoffice")
    if found:
        return found
    for candidate in (
        r"C:\Program Files\LibreOffice\program\soffice.exe",
        r"C:\Program Files (x86)\LibreOffice\program\soffice.exe",
    ):
        if Path(candidate).exists():
            return candidate
    return None


@router.post("/jpg-to-pdf")
async def jpg_to_pdf(
    background_tasks: BackgroundTasks,
    files: list[UploadFile] = File(...),
):
    if not files:
        raise HTTPException(status_code=400, detail="Upload at least one image file.")

    work_dir = make_work_dir()
    try:
        normalized_paths: list[str] = []
        total_orig = 0

        for idx, upload in enumerate(files):
            src = await save_upload(upload, work_dir, f"image_{idx + 1}.jpg")
            total_orig += src.stat().st_size
            with Image.open(src) as img:
                rgb = ImageOps.exif_transpose(img).convert("RGB")
                norm_path = work_dir / f"norm_{idx + 1}.jpg"
                rgb.save(str(norm_path), "JPEG", quality=92)
                normalized_paths.append(str(norm_path))

        out_path = work_dir / "images_converted.pdf"
        out_path.write_bytes(img2pdf.convert(normalized_paths))

        return file_download_response(
            out_path,
            out_path.name,
            "application/pdf",
            background_tasks,
            work_dir,
            original_size=total_orig,
            extra_headers={"X-Page-Count": str(len(normalized_paths))},
        )
    except HTTPException:
        cleanup_dir(work_dir)
        raise
    except Exception as exc:
        cleanup_dir(work_dir)
        raise HTTPException(status_code=400, detail=f"Image to PDF failed: {exc}") from exc


@router.post("/office-to-pdf")
async def office_to_pdf(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
):
    work_dir = make_work_dir()
    try:
        src = await save_upload(file, work_dir, "office_doc.docx")
        orig_size = src.stat().st_size
        out_path = work_dir / f"{src.stem}.pdf"

        soffice = _find_libreoffice()
        if soffice:
            proc = subprocess.run(
                [soffice, "--headless", "--convert-to", "pdf", "--outdir", str(work_dir), str(src)],
                capture_output=True,
                text=True,
                timeout=60,
            )
            if proc.returncode == 0 and out_path.exists():
                return file_download_response(
                    out_path,
                    out_path.name,
                    "application/pdf",
                    background_tasks,
                    work_dir,
                    original_size=orig_size,
                )

        # In-process fallback when LibreOffice isn't installed
        ext = src.suffix.lower()
        extracted_lines: list[str] = []
        if ext == ".docx":
            doc = docx.Document(str(src))
            for para in doc.paragraphs:
                if para.text.strip():
                    extracted_lines.append(para.text.strip())
            for table in doc.tables:
                for row in table.rows:
                    extracted_lines.append(" | ".join(c.text.strip() for c in row.cells))
        elif ext == ".pptx":
            prs = Presentation(str(src))
            for slide_num, slide in enumerate(prs.slides, start=1):
                extracted_lines.append(f"--- Slide {slide_num} ---")
                for shape in slide.shapes:
                    if getattr(shape, "has_text_frame", False):
                        txt = shape.text_frame.text.strip()
                        if txt:
                            extracted_lines.append(txt)
        elif ext == ".xlsx":
            wb = openpyxl.load_workbook(str(src), data_only=True)
            for sheet_name in wb.sheetnames:
                ws = wb[sheet_name]
                extracted_lines.append(f"=== Sheet: {sheet_name} ===")
                for row in ws.iter_rows(values_only=True):
                    vals = [str(v) if v is not None else "" for v in row]
                    if any(vals):
                        extracted_lines.append(" | ".join(vals))
        else:
            extracted_lines = src.read_text(encoding="utf-8", errors="replace").splitlines()

        render_text_to_pdf(
            "\n".join(extracted_lines) or f"Converted {src.name} to PDF.",
            out_path,
            heading=f"Office Conversion — {src.name}",
        )

        return file_download_response(
            out_path,
            out_path.name,
            "application/pdf",
            background_tasks,
            work_dir,
            original_size=orig_size,
        )
    except HTTPException:
        cleanup_dir(work_dir)
        raise
    except Exception as exc:
        cleanup_dir(work_dir)
        raise HTTPException(status_code=400, detail=f"Office to PDF failed: {exc}") from exc


@router.post("/html-to-pdf")
async def html_to_pdf(
    background_tasks: BackgroundTasks,
    file: UploadFile | None = File(None),
    html: str = Form(""),
    url: str = Form(""),
):
    work_dir = make_work_dir()
    try:
        orig_size = 0
        raw_html = html.strip()
        filename_stem = "webpage"

        if file is not None and file.filename:
            src = await save_upload(file, work_dir, "page.html")
            orig_size = src.stat().st_size
            filename_stem = src.stem
            raw_html = src.read_text(encoding="utf-8", errors="replace")
        elif url.strip():
            async with httpx.AsyncClient(timeout=12.0, follow_redirects=True) as client:
                resp = await client.get(url.strip())
                resp.raise_for_status()
                raw_html = resp.text
                orig_size = len(raw_html.encode("utf-8"))
        elif raw_html:
            orig_size = len(raw_html.encode("utf-8"))
        else:
            raise HTTPException(
                status_code=400,
                detail="Provide an HTML file, raw HTML content, or a URL.",
            )

        out_path = work_dir / f"{filename_stem}.pdf"

        rendered = False
        try:
            with contextlib.redirect_stdout(io.StringIO()), contextlib.redirect_stderr(io.StringIO()):
                import weasyprint  # type: ignore

                weasyprint.HTML(string=raw_html).write_pdf(str(out_path))
                rendered = out_path.exists()
        except Exception:
            rendered = False

        if not rendered:
            try:
                import pdfkit  # type: ignore

                if shutil.which("wkhtmltopdf"):
                    pdfkit.from_string(raw_html, str(out_path))
                    rendered = out_path.exists()
            except Exception:
                rendered = False

        if not rendered:
            render_html_to_pdf_with_fitz(raw_html, out_path)

        return file_download_response(
            out_path,
            out_path.name,
            "application/pdf",
            background_tasks,
            work_dir,
            original_size=orig_size,
        )
    except HTTPException:
        cleanup_dir(work_dir)
        raise
    except Exception as exc:
        cleanup_dir(work_dir)
        raise HTTPException(status_code=400, detail=f"HTML to PDF failed: {exc}") from exc
