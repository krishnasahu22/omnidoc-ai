from __future__ import annotations

import base64
import difflib
from pathlib import Path

import pymupdf as fitz
from fastapi import APIRouter, BackgroundTasks, File, Form, HTTPException, UploadFile
from fastapi.responses import JSONResponse
from PIL import Image, ImageDraw
from pypdf import PdfReader, PdfWriter

from utils.files import cleanup_dir, file_download_response, make_work_dir, save_upload

router = APIRouter(prefix="/api", tags=["PDF Security"])


def _build_default_signature_png(dest: Path) -> Path:
    img = Image.new("RGBA", (360, 110), (255, 255, 255, 0))
    draw = ImageDraw.Draw(img)
    draw.line(
        [(24, 72), (65, 32), (96, 74), (138, 36), (175, 68), (235, 58), (320, 62)],
        fill=(53, 37, 205, 235),
        width=4,
    )
    img.save(str(dest), "PNG")
    return dest


@router.post("/unlock-pdf")
async def unlock_pdf(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    password: str = Form(""),
):
    work_dir = make_work_dir()
    try:
        src = await save_upload(file, work_dir, "locked.pdf")
        orig_size = src.stat().st_size
        reader = PdfReader(str(src))

        if reader.is_encrypted:
            result = reader.decrypt(password)
            if result == 0:
                raise HTTPException(
                    status_code=400, detail="Incorrect PDF password provided."
                )

        writer = PdfWriter()
        for page in reader.pages:
            writer.add_page(page)

        out_path = work_dir / f"{src.stem}_unlocked.pdf"
        with out_path.open("wb") as f:
            writer.write(f)

        return file_download_response(
            out_path,
            out_path.name,
            "application/pdf",
            background_tasks,
            work_dir,
            original_size=orig_size,
            extra_headers={"X-Page-Count": str(len(writer.pages))},
        )
    except HTTPException:
        cleanup_dir(work_dir)
        raise
    except Exception as exc:
        cleanup_dir(work_dir)
        raise HTTPException(status_code=400, detail=f"Unlock PDF failed: {exc}") from exc


@router.post("/protect-pdf")
async def protect_pdf(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    password: str = Form(...),
):
    if not password.strip():
        raise HTTPException(status_code=400, detail="Password cannot be empty.")

    work_dir = make_work_dir()
    try:
        src = await save_upload(file, work_dir, "input.pdf")
        orig_size = src.stat().st_size
        reader = PdfReader(str(src))
        writer = PdfWriter()
        for page in reader.pages:
            writer.add_page(page)

        writer.encrypt(password, algorithm="AES-256")
        out_path = work_dir / f"{src.stem}_protected.pdf"
        with out_path.open("wb") as f:
            writer.write(f)

        return file_download_response(
            out_path,
            out_path.name,
            "application/pdf",
            background_tasks,
            work_dir,
            original_size=orig_size,
            extra_headers={"X-Page-Count": str(len(writer.pages))},
        )
    except HTTPException:
        cleanup_dir(work_dir)
        raise
    except Exception as exc:
        cleanup_dir(work_dir)
        raise HTTPException(status_code=400, detail=f"Protect PDF failed: {exc}") from exc


@router.post("/sign-pdf")
async def sign_pdf(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    signature: UploadFile | None = File(None),
    signature_data_url: str = Form(""),
    page_number: int = Form(1),
    x: float = Form(360),
    y: float = Form(660),
    width: float = Form(160),
):
    work_dir = make_work_dir()
    try:
        src = await save_upload(file, work_dir, "input.pdf")
        orig_size = src.stat().st_size
        sig_path = work_dir / "signature.png"

        if signature is not None and signature.filename:
            sig_path = await save_upload(signature, work_dir, "signature.png")
        elif signature_data_url.strip().startswith("data:image"):
            _, b64_part = signature_data_url.split(",", 1)
            sig_path.write_bytes(base64.b64decode(b64_part))
        else:
            _build_default_signature_png(sig_path)

        with Image.open(sig_path) as im:
            sw, sh = im.size
        aspect = sh / max(1, sw)
        sig_w = max(40.0, min(400.0, width))
        sig_h = sig_w * aspect

        doc = fitz.open(str(src))
        if page_number < 1 or page_number > len(doc):
            raise HTTPException(
                status_code=400,
                detail=f"Page {page_number} out of range (1-{len(doc)}).",
            )

        page = doc[page_number - 1]
        rect = fitz.Rect(x, y, x + sig_w, y + sig_h)
        page.insert_image(rect, filename=str(sig_path), keep_proportion=True)

        out_path = work_dir / f"{src.stem}_signed.pdf"
        doc.save(str(out_path))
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
        raise HTTPException(status_code=400, detail=f"Sign PDF failed: {exc}") from exc


@router.post("/redact-pdf")
async def redact_pdf(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    keywords: str = Form("CONFIDENTIAL"),
):
    terms = [t.strip() for t in keywords.split(",") if t.strip()]
    if not terms:
        raise HTTPException(status_code=400, detail="Provide at least one keyword to redact.")

    work_dir = make_work_dir()
    try:
        src = await save_upload(file, work_dir, "input.pdf")
        orig_size = src.stat().st_size
        doc = fitz.open(str(src))
        redacted_hits = 0

        for page in doc:
            page_hits = 0
            for term in terms:
                rects = page.search_for(term)
                for r in rects:
                    page.add_redact_annot(r, fill=(0, 0, 0))
                    page_hits += 1
                    redacted_hits += 1
            if page_hits > 0:
                page.apply_redactions()

        out_path = work_dir / f"{src.stem}_redacted.pdf"
        doc.save(str(out_path), garbage=4, deflate=True)
        page_count = len(doc)
        doc.close()

        return file_download_response(
            out_path,
            out_path.name,
            "application/pdf",
            background_tasks,
            work_dir,
            original_size=orig_size,
            extra_headers={
                "X-Page-Count": str(page_count),
                "X-Redacted-Count": str(redacted_hits),
            },
        )
    except HTTPException:
        cleanup_dir(work_dir)
        raise
    except Exception as exc:
        cleanup_dir(work_dir)
        raise HTTPException(status_code=400, detail=f"Redact PDF failed: {exc}") from exc


@router.post("/remove-watermark")
async def remove_watermark(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    keywords: str = Form("CONFIDENTIAL,DRAFT,WATERMARK,SAMPLE"),
):
    terms = [t.strip() for t in keywords.split(",") if t.strip()]
    work_dir = make_work_dir()
    try:
        src = await save_upload(file, work_dir, "input.pdf")
        orig_size = src.stat().st_size
        if src.suffix.lower() in {".png", ".jpg", ".jpeg", ".webp", ".bmp", ".tiff"}:
            img_doc = fitz.open(str(src))
            pdf_bytes = img_doc.convert_to_pdf()
            img_doc.close()
            doc = fitz.open("pdf", pdf_bytes)
        else:
            doc = fitz.open(str(src))
        removed = 0

        for page in doc:
            # Remove watermark-style stamp annotations if present
            annots = list(page.annots() or [])
            for annot in annots:
                if annot.type[0] in (12, 13, 25):  # Stamp / Watermark
                    page.delete_annot(annot)
                    removed += 1

            # Lift matching watermark text blocks with clean white background fill
            hits = 0
            for term in terms:
                for r in page.search_for(term):
                    page.add_redact_annot(r, fill=(1, 1, 1))
                    hits += 1
                    removed += 1
            if hits > 0:
                page.apply_redactions()

        out_path = work_dir / f"{src.stem}_clean.pdf"
        doc.save(str(out_path), garbage=4, deflate=True, clean=True)
        page_count = len(doc)
        doc.close()

        return file_download_response(
            out_path,
            out_path.name,
            "application/pdf",
            background_tasks,
            work_dir,
            original_size=orig_size,
            extra_headers={
                "X-Page-Count": str(page_count),
                "X-Redacted-Count": str(removed),
            },
        )
    except HTTPException:
        cleanup_dir(work_dir)
        raise
    except Exception as exc:
        cleanup_dir(work_dir)
        raise HTTPException(
            status_code=400, detail=f"Watermark removal failed: {exc}"
        ) from exc


@router.post("/compare-pdf")
async def compare_pdf(
    file1: UploadFile = File(...),
    file2: UploadFile = File(...),
):
    work_dir = make_work_dir()
    try:
        src1 = await save_upload(file1, work_dir, "original.pdf")
        src2 = await save_upload(file2, work_dir, "revised.pdf")

        doc1 = fitz.open(str(src1))
        doc2 = fitz.open(str(src2))
        text1 = "\n".join((p.get_text("text") or "") for p in doc1)
        text2 = "\n".join((p.get_text("text") or "") for p in doc2)
        pages1, pages2 = len(doc1), len(doc2)
        doc1.close()
        doc2.close()

        lines1 = text1.splitlines()
        lines2 = text2.splitlines()
        diff_lines = list(
            difflib.unified_diff(
                lines1,
                lines2,
                fromfile=src1.name,
                tofile=src2.name,
                lineterm="",
            )
        )
        added = sum(1 for ln in diff_lines if ln.startswith("+") and not ln.startswith("+++"))
        removed = sum(1 for ln in diff_lines if ln.startswith("-") and not ln.startswith("---"))
        similarity = round(difflib.SequenceMatcher(None, text1, text2).ratio() * 100, 1)

        summary_points = [
            {
                "text": f"Similarity score between {src1.name} and {src2.name}: {similarity}%.",
                "citation": "[Overview]",
            },
            {
                "text": f"Detected {added} added line(s) and {removed} removed line(s) across {pages1} vs {pages2} pages.",
                "citation": "[Diff Stats]",
            },
        ]
        for ln in diff_lines[:6]:
            if ln.startswith(("+", "-")) and not ln.startswith(("+++", "---")):
                summary_points.append({"text": ln[:180], "citation": "[Line Diff]"})

        return JSONResponse(
            {
                "similarity_percent": similarity,
                "added_lines": added,
                "removed_lines": removed,
                "page_counts": {"file1": pages1, "file2": pages2},
                "diff_text": "\n".join(diff_lines) or "No text differences detected.",
                "summary_points": summary_points,
                "original_bytes": src1.stat().st_size,
                "new_bytes": len("\n".join(diff_lines).encode("utf-8")),
                "output_filename": f"{src1.stem}_vs_{src2.stem}_diff.txt",
            }
        )
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Compare PDF failed: {exc}") from exc
    finally:
        cleanup_dir(work_dir)
