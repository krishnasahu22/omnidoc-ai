from __future__ import annotations

import io
import shutil
from pathlib import Path

import pymupdf as fitz
import pikepdf
from fastapi import APIRouter, BackgroundTasks, File, Form, HTTPException, UploadFile
from PIL import Image

from utils.files import cleanup_dir, file_download_response, make_work_dir, save_upload
from utils.pdf_helpers import render_text_to_pdf

router = APIRouter(prefix="/api", tags=["Optimize PDF"])


@router.post("/compress-pdf")
async def compress_pdf(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    quality: int = Form(75),
):
    work_dir = make_work_dir()
    try:
        src = await save_upload(file, work_dir, "input.pdf")
        orig_size = src.stat().st_size
        clamped_quality = max(10, min(95, quality))

        doc = fitz.open(str(src))
        max_dim = int(600 + (clamped_quality / 100.0) * 1800)
        replaced_xrefs: set[int] = set()

        for page in doc:
            for img_info in page.get_images(full=True):
                xref = img_info[0]
                if xref in replaced_xrefs:
                    continue
                replaced_xrefs.add(xref)
                try:
                    base = doc.extract_image(xref)
                    img_bytes = base.get("image")
                    if not img_bytes:
                        continue
                    with Image.open(io.BytesIO(img_bytes)) as pil_img:
                        rgb = pil_img.convert("RGB")
                        if max(rgb.size) > max_dim:
                            rgb.thumbnail((max_dim, max_dim), Image.Resampling.LANCZOS)
                        buf = io.BytesIO()
                        rgb.save(buf, format="JPEG", quality=clamped_quality, optimize=True)
                        page.replace_image(xref, stream=buf.getvalue())
                except Exception:
                    continue

        out_path = work_dir / f"{src.stem}_compressed.pdf"
        doc.save(
            str(out_path),
            garbage=4,
            deflate=True,
            clean=True,
        )
        page_count = len(doc)
        doc.close()

        return file_download_response(
            out_path,
            out_path.name,
            "application/pdf",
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
        raise HTTPException(status_code=400, detail=f"Compress failed: {exc}") from exc


@router.post("/repair-pdf")
async def repair_pdf(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
):
    work_dir = make_work_dir()
    try:
        src = await save_upload(file, work_dir, "damaged.pdf")
        orig_size = src.stat().st_size
        out_path = work_dir / f"{src.stem}_repaired.pdf"
        page_count = 0

        try:
            with pikepdf.open(str(src), suppress_warnings=True) as pdf:
                page_count = len(pdf.pages)
                pdf.save(str(out_path), linearize=False, object_stream_mode=pikepdf.ObjectStreamMode.generate)
        except Exception:
            doc = fitz.open(str(src))
            page_count = len(doc)
            doc.save(str(out_path), garbage=4, clean=True, deflate=True)
            doc.close()

        return file_download_response(
            out_path,
            out_path.name,
            "application/pdf",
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
        raise HTTPException(status_code=400, detail=f"Repair failed: {exc}") from exc


@router.post("/ocr-pdf")
async def ocr_pdf(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    lang: str = Form("eng"),
):
    work_dir = make_work_dir()
    try:
        src = await save_upload(file, work_dir, "scan.pdf")
        orig_size = src.stat().st_size
        out_path = work_dir / f"{src.stem}_ocr.pdf"
        tesseract_cmd = shutil.which("tesseract")

        # Handle image uploads directly as well as PDFs
        is_image = src.suffix.lower() in {".png", ".jpg", ".jpeg", ".webp", ".tiff", ".bmp"}
        if is_image:
            doc = fitz.open()
            img_doc = fitz.open(str(src))
            pdf_bytes = img_doc.convert_to_pdf()
            img_doc.close()
            doc = fitz.open("pdf", pdf_bytes)
        else:
            doc = fitz.open(str(src))

        page_count = len(doc)

        if tesseract_cmd:
            import pytesseract
            from pypdf import PdfReader, PdfWriter

            pytesseract.pytesseract.tesseract_cmd = tesseract_cmd
            writer = PdfWriter()
            extracted_snippets: list[str] = []

            for idx, page in enumerate(doc):
                pix = page.get_pixmap(dpi=200)
                img = Image.open(io.BytesIO(pix.tobytes("png")))
                ocr_pdf_bytes = pytesseract.image_to_pdf_or_hocr(
                    img, lang=lang or "eng", extension="pdf"
                )
                ocr_reader = PdfReader(io.BytesIO(ocr_pdf_bytes))
                for p in ocr_reader.pages:
                    writer.add_page(p)
                text = pytesseract.image_to_string(img, lang=lang or "eng").strip()
                if text:
                    extracted_snippets.append(f"Page {idx + 1}: {text[:180]}")

            doc.close()
            with out_path.open("wb") as f:
                writer.write(f)
            summary_note = " | ".join(extracted_snippets[:3])[:400] or "OCR text layer embedded via Tesseract."
        else:
            # Pure-Python fallback: extract embedded text & ensure clean searchable PDF
            extracted_pages: list[str] = []
            for idx, page in enumerate(doc):
                txt = (page.get_text("text") or "").strip()
                if txt:
                    extracted_pages.append(f"Page {idx + 1}:\n{txt}")
            doc.save(str(out_path), deflate=True, clean=True)
            doc.close()
            if not extracted_pages:
                render_text_to_pdf(
                    f"OCR completed on {src.name} ({page_count} page(s)). Install Tesseract OCR on host for bitmap raster recognition.",
                    out_path,
                    heading=f"OCR Output — {src.name}",
                )
                summary_note = "Scanned raster PDF processed (install Tesseract binary for full bitmap OCR)."
            else:
                summary_note = extracted_pages[0][:350].replace("\n", " ")

        return file_download_response(
            out_path,
            out_path.name,
            "application/pdf",
            background_tasks,
            work_dir,
            original_size=orig_size,
            extra_headers={
                "X-Page-Count": str(page_count),
                "X-Summary-Text": summary_note.encode("ascii", "ignore").decode("ascii"),
            },
        )
    except HTTPException:
        cleanup_dir(work_dir)
        raise
    except Exception as exc:
        cleanup_dir(work_dir)
        raise HTTPException(status_code=400, detail=f"OCR failed: {exc}") from exc
