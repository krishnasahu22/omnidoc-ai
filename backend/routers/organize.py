from __future__ import annotations

import zipfile
from pathlib import Path

from fastapi import APIRouter, BackgroundTasks, File, Form, HTTPException, UploadFile
from PIL import Image, ImageEnhance, ImageOps
from pypdf import PdfReader, PdfWriter

from utils.files import (
    cleanup_dir,
    file_download_response,
    make_work_dir,
    parse_page_order,
    parse_page_selection,
    parse_split_groups,
    save_upload,
)

router = APIRouter(prefix="/api", tags=["Organize PDF"])


@router.post("/merge-pdf")
async def merge_pdf(
    background_tasks: BackgroundTasks,
    files: list[UploadFile] = File(...),
):
    if len(files) < 1:
        raise HTTPException(status_code=400, detail="Upload at least one PDF to merge.")

    work_dir = make_work_dir()
    try:
        writer = PdfWriter()
        total_orig = 0
        for upload in files:
            src = await save_upload(upload, work_dir, "part.pdf")
            total_orig += src.stat().st_size
            reader = PdfReader(str(src))
            for page in reader.pages:
                writer.add_page(page)

        out_path = work_dir / "merged.pdf"
        with out_path.open("wb") as f:
            writer.write(f)

        return file_download_response(
            out_path,
            "merged_document.pdf",
            "application/pdf",
            background_tasks,
            work_dir,
            original_size=total_orig,
            extra_headers={"X-Page-Count": str(len(writer.pages))},
        )
    except HTTPException:
        cleanup_dir(work_dir)
        raise
    except Exception as exc:
        cleanup_dir(work_dir)
        raise HTTPException(status_code=400, detail=f"Merge failed: {exc}") from exc


@router.post("/split-pdf")
async def split_pdf(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    ranges: str = Form("all"),
):
    work_dir = make_work_dir()
    try:
        src = await save_upload(file, work_dir, "input.pdf")
        orig_size = src.stat().st_size
        reader = PdfReader(str(src))
        groups = parse_split_groups(ranges, len(reader.pages))

        zip_path = work_dir / "split_pages.zip"
        with zipfile.ZipFile(zip_path, "w", compression=zipfile.ZIP_DEFLATED) as zf:
            for label, indices in groups:
                writer = PdfWriter()
                for page_idx in indices:
                    writer.add_page(reader.pages[page_idx])
                part_path = work_dir / f"{label}.pdf"
                with part_path.open("wb") as pf:
                    writer.write(pf)
                zf.write(part_path, arcname=f"{label}.pdf")

        return file_download_response(
            zip_path,
            f"{src.stem}_split.zip",
            "application/zip",
            background_tasks,
            work_dir,
            original_size=orig_size,
            extra_headers={"X-Page-Count": str(len(reader.pages))},
        )
    except HTTPException:
        cleanup_dir(work_dir)
        raise
    except Exception as exc:
        cleanup_dir(work_dir)
        raise HTTPException(status_code=400, detail=f"Split failed: {exc}") from exc


@router.post("/remove-pages")
async def remove_pages(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    pages: str = Form(...),
):
    work_dir = make_work_dir()
    try:
        src = await save_upload(file, work_dir, "input.pdf")
        orig_size = src.stat().st_size
        reader = PdfReader(str(src))
        total = len(reader.pages)
        to_remove = set(parse_page_selection(pages, total))
        if len(to_remove) >= total:
            raise HTTPException(
                status_code=400,
                detail="Cannot remove every page from the PDF.",
            )

        writer = PdfWriter()
        for idx, page in enumerate(reader.pages):
            if idx not in to_remove:
                writer.add_page(page)

        out_path = work_dir / f"{src.stem}_trimmed.pdf"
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
        raise HTTPException(status_code=400, detail=f"Remove pages failed: {exc}") from exc


@router.post("/extract-pages")
async def extract_pages(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    pages: str = Form(...),
):
    work_dir = make_work_dir()
    try:
        src = await save_upload(file, work_dir, "input.pdf")
        orig_size = src.stat().st_size
        reader = PdfReader(str(src))
        indices = parse_page_selection(pages, len(reader.pages))

        writer = PdfWriter()
        for idx in indices:
            writer.add_page(reader.pages[idx])

        out_path = work_dir / f"{src.stem}_extracted.pdf"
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
        raise HTTPException(status_code=400, detail=f"Extract pages failed: {exc}") from exc


@router.post("/organize-pdf")
async def organize_pdf(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    order: str = Form(""),
):
    work_dir = make_work_dir()
    try:
        src = await save_upload(file, work_dir, "input.pdf")
        orig_size = src.stat().st_size
        reader = PdfReader(str(src))
        indices = parse_page_order(order, len(reader.pages))

        writer = PdfWriter()
        for idx in indices:
            writer.add_page(reader.pages[idx])

        out_path = work_dir / f"{src.stem}_organized.pdf"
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
        raise HTTPException(status_code=400, detail=f"Organize PDF failed: {exc}") from exc


@router.post("/scan-to-pdf")
async def scan_to_pdf(
    background_tasks: BackgroundTasks,
    files: list[UploadFile] = File(...),
    contrast: float = Form(1.35),
):
    if not files:
        raise HTTPException(status_code=400, detail="Upload at least one scan image.")

    work_dir = make_work_dir()
    try:
        processed_images: list[Image.Image] = []
        total_orig = 0
        clamped_contrast = max(0.8, min(2.5, contrast))

        for upload in files:
            src = await save_upload(upload, work_dir, "scan.png")
            total_orig += src.stat().st_size
            with Image.open(src) as img:
                rgb = ImageOps.exif_transpose(img).convert("RGB")
                enhanced = ImageOps.autocontrast(rgb, cutoff=1)
                enhanced = ImageEnhance.Contrast(enhanced).enhance(clamped_contrast)
                enhanced = ImageEnhance.Sharpness(enhanced).enhance(1.25)
                processed_images.append(enhanced.copy())

        out_path = work_dir / "scanned_document.pdf"
        first, rest = processed_images[0], processed_images[1:]
        first.save(
            str(out_path),
            "PDF",
            resolution=150.0,
            save_all=True,
            append_images=rest,
        )

        return file_download_response(
            out_path,
            out_path.name,
            "application/pdf",
            background_tasks,
            work_dir,
            original_size=total_orig,
            extra_headers={"X-Page-Count": str(len(processed_images))},
        )
    except HTTPException:
        cleanup_dir(work_dir)
        raise
    except Exception as exc:
        cleanup_dir(work_dir)
        raise HTTPException(status_code=400, detail=f"Scan to PDF failed: {exc}") from exc
