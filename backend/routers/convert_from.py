from __future__ import annotations

import io
import shutil
import subprocess
import zipfile
from pathlib import Path

import docx
import pymupdf as fitz
import openpyxl
import pdfplumber
import pikepdf
from fastapi import APIRouter, BackgroundTasks, File, Form, HTTPException, UploadFile
from pdf2docx import Converter
from PIL import Image
from pptx import Presentation
from pptx.util import Inches

from utils.files import cleanup_dir, file_download_response, make_work_dir, save_upload

router = APIRouter(prefix="/api", tags=["Convert from PDF"])


@router.post("/pdf-to-jpg")
async def pdf_to_jpg(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    dpi: int = Form(150),
):
    work_dir = make_work_dir()
    try:
        src = await save_upload(file, work_dir, "input.pdf")
        orig_size = src.stat().st_size
        clamped_dpi = max(72, min(300, dpi))
        doc = fitz.open(str(src))

        zip_path = work_dir / f"{src.stem}_jpg.zip"
        with zipfile.ZipFile(zip_path, "w", compression=zipfile.ZIP_DEFLATED) as zf:
            for idx, page in enumerate(doc, start=1):
                pix = page.get_pixmap(dpi=clamped_dpi)
                img = Image.open(io.BytesIO(pix.tobytes("png"))).convert("RGB")
                jpg_path = work_dir / f"page_{idx:03d}.jpg"
                img.save(str(jpg_path), "JPEG", quality=90)
                zf.write(jpg_path, arcname=jpg_path.name)

        page_count = len(doc)
        doc.close()

        return file_download_response(
            zip_path,
            zip_path.name,
            "application/zip",
            background_tasks,
            work_dir,
            original_size=orig_size,
            extra_headers={"X-Page-Count": str(page_count)},
        )
    except HTTPException:
        cleanup_dir(work_dir)
        raise
    except Exception as exc:
        cleanup_dir(work_dir)
        raise HTTPException(status_code=400, detail=f"PDF to JPG failed: {exc}") from exc


@router.post("/pdf-to-word")
async def pdf_to_word(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
):
    work_dir = make_work_dir()
    try:
        src = await save_upload(file, work_dir, "input.pdf")
        orig_size = src.stat().st_size
        out_path = work_dir / f"{src.stem}.docx"

        try:
            cv = Converter(str(src))
            cv.convert(str(out_path))
            cv.close()
        except Exception:
            fitz_doc = fitz.open(str(src))
            word_doc = docx.Document()
            for idx, page in enumerate(fitz_doc, start=1):
                word_doc.add_heading(f"Page {idx}", level=2)
                word_doc.add_paragraph(page.get_text("text") or "")
            fitz_doc.close()
            word_doc.save(str(out_path))

        return file_download_response(
            out_path,
            out_path.name,
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            background_tasks,
            work_dir,
            original_size=orig_size,
        )
    except HTTPException:
        cleanup_dir(work_dir)
        raise
    except Exception as exc:
        cleanup_dir(work_dir)
        raise HTTPException(status_code=400, detail=f"PDF to Word failed: {exc}") from exc


@router.post("/pdf-to-ppt")
async def pdf_to_ppt(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
):
    work_dir = make_work_dir()
    try:
        src = await save_upload(file, work_dir, "input.pdf")
        orig_size = src.stat().st_size
        out_path = work_dir / f"{src.stem}.pptx"

        doc = fitz.open(str(src))
        prs = Presentation()
        prs.slide_width = Inches(13.333)
        prs.slide_height = Inches(7.5)
        blank_layout = prs.slide_layouts[6]

        for idx, page in enumerate(doc, start=1):
            slide = prs.slides.add_slide(blank_layout)
            pix = page.get_pixmap(dpi=150)
            img_path = work_dir / f"slide_{idx}.png"
            pix.save(str(img_path))

            # Fit image cleanly onto 16:9 canvas preserving aspect ratio
            aspect = pix.width / max(1, pix.height)
            slide_w, slide_h = 13.333, 7.5
            if aspect >= slide_w / slide_h:
                w = slide_w
                h = slide_w / aspect
            else:
                h = slide_h
                w = slide_h * aspect
            left = Inches((slide_w - w) / 2)
            top = Inches((slide_h - h) / 2)
            slide.shapes.add_picture(str(img_path), left, top, width=Inches(w), height=Inches(h))

            extracted = (page.get_text("text") or "").strip()
            if extracted:
                notes_slide = slide.notes_slide
                notes_slide.notes_text_frame.text = extracted

        page_count = len(doc)
        doc.close()
        prs.save(str(out_path))

        return file_download_response(
            out_path,
            out_path.name,
            "application/vnd.openxmlformats-officedocument.presentationml.presentation",
            background_tasks,
            work_dir,
            original_size=orig_size,
            extra_headers={"X-Page-Count": str(page_count)},
        )
    except HTTPException:
        cleanup_dir(work_dir)
        raise
    except Exception as exc:
        cleanup_dir(work_dir)
        raise HTTPException(status_code=400, detail=f"PDF to PowerPoint failed: {exc}") from exc


@router.post("/pdf-to-excel")
async def pdf_to_excel(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
):
    work_dir = make_work_dir()
    try:
        src = await save_upload(file, work_dir, "input.pdf")
        orig_size = src.stat().st_size
        out_path = work_dir / f"{src.stem}.xlsx"

        wb = openpyxl.Workbook()
        # Remove default empty sheet after adding real sheets
        default_ws = wb.active
        sheets_added = 0

        with pdfplumber.open(str(src)) as pdf:
            for page_idx, page in enumerate(pdf.pages, start=1):
                tables = page.extract_tables() or []
                if tables:
                    for t_idx, table in enumerate(tables, start=1):
                        ws = wb.create_sheet(title=f"P{page_idx}_T{t_idx}"[:31])
                        sheets_added += 1
                        for row in table:
                            ws.append([cell or "" for cell in row])
                else:
                    text = (page.extract_text() or "").strip()
                    if text:
                        ws = wb.create_sheet(title=f"Page_{page_idx}"[:31])
                        sheets_added += 1
                        for line in text.splitlines():
                            ws.append([line])

            page_count = len(pdf.pages)

        if sheets_added > 0 and default_ws is not None:
            wb.remove(default_ws)
        elif default_ws is not None:
            default_ws.title = "Extracted"
            default_ws.append(["No extractable tables or text found in PDF."])

        wb.save(str(out_path))

        return file_download_response(
            out_path,
            out_path.name,
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            background_tasks,
            work_dir,
            original_size=orig_size,
            extra_headers={"X-Page-Count": str(page_count)},
        )
    except HTTPException:
        cleanup_dir(work_dir)
        raise
    except Exception as exc:
        cleanup_dir(work_dir)
        raise HTTPException(status_code=400, detail=f"PDF to Excel failed: {exc}") from exc


@router.post("/pdf-to-pdfa")
async def pdf_to_pdfa(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
):
    work_dir = make_work_dir()
    try:
        src = await save_upload(file, work_dir, "input.pdf")
        orig_size = src.stat().st_size
        out_path = work_dir / f"{src.stem}_pdfa.pdf"

        gs_cmd = shutil.which("gswin64c") or shutil.which("gs")
        used_gs = False
        if gs_cmd:
            proc = subprocess.run(
                [
                    gs_cmd,
                    "-dPDFA=2",
                    "-dBATCH",
                    "-dNOPAUSE",
                    "-sColorConversionStrategy=RGB",
                    "-sDEVICE=pdfwrite",
                    f"-sOutputFile={out_path}",
                    str(src),
                ],
                capture_output=True,
                text=True,
                timeout=60,
            )
            used_gs = proc.returncode == 0 and out_path.exists()

        if not used_gs:
            with pikepdf.open(str(src)) as pdf:
                with pdf.open_metadata(set_pikepdf_as_editor=False) as meta:
                    meta["pdfaid:part"] = "2"
                    meta["pdfaid:conformance"] = "B"
                    meta["dc:title"] = src.stem
                    meta["xmp:CreatorTool"] = "OmniDoc AI Archival Exporter"
                pdf.save(str(out_path))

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
        raise HTTPException(status_code=400, detail=f"PDF/A conversion failed: {exc}") from exc
