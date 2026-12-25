from __future__ import annotations

import io
import json

import pymupdf as fitz
from fastapi import APIRouter, BackgroundTasks, File, Form, HTTPException, UploadFile
from fastapi.responses import JSONResponse
from pypdf import PdfReader, PdfWriter
from reportlab.lib.utils import ImageReader
from reportlab.pdfgen import canvas

from utils.files import (
    cleanup_dir,
    file_download_response,
    make_work_dir,
    parse_page_selection,
    save_upload,
)

router = APIRouter(prefix="/api", tags=["Edit PDF"])


def _hex_to_rgb01(hex_color: str) -> tuple[float, float, float]:
    raw = (hex_color or "#3525CD").strip().lstrip("#")
    if len(raw) == 6:
        try:
            r = int(raw[0:2], 16) / 255.0
            g = int(raw[2:4], 16) / 255.0
            b = int(raw[4:6], 16) / 255.0
            return (r, g, b)
        except ValueError:
            pass
    return (0.21, 0.15, 0.80)


@router.post("/rotate-pdf")
async def rotate_pdf(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    angle: int = Form(90),
    pages: str = Form("all"),
):
    if angle not in (90, 180, 270):
        raise HTTPException(status_code=400, detail="Angle must be 90, 180, or 270.")

    work_dir = make_work_dir()
    try:
        src = await save_upload(file, work_dir, "input.pdf")
        orig_size = src.stat().st_size
        reader = PdfReader(str(src))
        target_indices = set(parse_page_selection(pages, len(reader.pages)))

        writer = PdfWriter()
        for idx, page in enumerate(reader.pages):
            if idx in target_indices:
                page.rotate(angle)
            writer.add_page(page)

        out_path = work_dir / f"{src.stem}_rotated.pdf"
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
        raise HTTPException(status_code=400, detail=f"Rotate PDF failed: {exc}") from exc


@router.post("/add-page-numbers")
async def add_page_numbers(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    position: str = Form("bottom-center"),
    font_size: int = Form(11),
    start_number: int = Form(1),
):
    work_dir = make_work_dir()
    try:
        src = await save_upload(file, work_dir, "input.pdf")
        orig_size = src.stat().st_size
        writer = PdfWriter(clone_from=str(src))
        clamped_size = max(8, min(32, font_size))

        for idx, page in enumerate(writer.pages):
            width = float(page.mediabox.width)
            height = float(page.mediabox.height)
            buf = io.BytesIO()
            c = canvas.Canvas(buf, pagesize=(width, height))
            c.setFont("Helvetica", clamped_size)
            c.setFillColorRGB(0.27, 0.27, 0.33)

            label = str(start_number + idx)
            margin_x = 36
            margin_y = 24
            pos = position.lower()
            y = height - margin_y - clamped_size if pos.startswith("top") else margin_y

            if pos.endswith("left"):
                c.drawString(margin_x, y, label)
            elif pos.endswith("right"):
                c.drawRightString(width - margin_x, y, label)
            else:
                c.drawCentredString(width / 2.0, y, label)

            c.save()
            buf.seek(0)
            overlay = PdfReader(buf).pages[0]
            page.merge_page(overlay)

        out_path = work_dir / f"{src.stem}_numbered.pdf"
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
        raise HTTPException(
            status_code=400, detail=f"Add page numbers failed: {exc}"
        ) from exc


@router.post("/add-watermark")
async def add_watermark(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    text: str = Form("CONFIDENTIAL"),
    opacity: float = Form(0.25),
    angle: float = Form(45),
    font_size: int = Form(44),
    image: UploadFile | None = File(None),
):
    work_dir = make_work_dir()
    try:
        src = await save_upload(file, work_dir, "input.pdf")
        orig_size = src.stat().st_size
        wm_img_path = (
            await save_upload(image, work_dir, "watermark.png")
            if image is not None and image.filename
            else None
        )

        writer = PdfWriter(clone_from=str(src))
        clamped_opacity = max(0.05, min(1.0, opacity))
        clamped_size = max(12, min(120, font_size))

        for page in writer.pages:
            width = float(page.mediabox.width)
            height = float(page.mediabox.height)
            buf = io.BytesIO()
            c = canvas.Canvas(buf, pagesize=(width, height))
            c.saveState()
            c.translate(width / 2.0, height / 2.0)
            c.rotate(angle)
            c.setFillAlpha(clamped_opacity)
            c.setStrokeAlpha(clamped_opacity)

            if wm_img_path is not None:
                img_reader = ImageReader(str(wm_img_path))
                iw, ih = img_reader.getSize()
                target_w = min(width * 0.55, float(iw))
                target_h = target_w * (ih / max(1, iw))
                c.drawImage(
                    img_reader,
                    -target_w / 2.0,
                    -target_h / 2.0,
                    width=target_w,
                    height=target_h,
                    mask="auto",
                )
            else:
                c.setFont("Helvetica-Bold", clamped_size)
                c.setFillColorRGB(0.21, 0.15, 0.80)
                c.drawCentredString(0, 0, text or "CONFIDENTIAL")

            c.restoreState()
            c.save()
            buf.seek(0)
            overlay = PdfReader(buf).pages[0]
            page.merge_page(overlay)

        out_path = work_dir / f"{src.stem}_watermarked.pdf"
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
        raise HTTPException(
            status_code=400, detail=f"Add watermark failed: {exc}"
        ) from exc


@router.post("/crop-pdf")
async def crop_pdf(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    top: float = Form(24),
    right: float = Form(24),
    bottom: float = Form(24),
    left: float = Form(24),
):
    work_dir = make_work_dir()
    try:
        src = await save_upload(file, work_dir, "input.pdf")
        orig_size = src.stat().st_size
        reader = PdfReader(str(src))
        writer = PdfWriter()

        for page in reader.pages:
            llx = float(page.mediabox.left)
            lly = float(page.mediabox.bottom)
            urx = float(page.mediabox.right)
            ury = float(page.mediabox.top)

            new_llx = llx + max(0.0, left)
            new_lly = lly + max(0.0, bottom)
            new_urx = urx - max(0.0, right)
            new_ury = ury - max(0.0, top)

            if new_urx <= new_llx + 20 or new_ury <= new_lly + 20:
                raise HTTPException(
                    status_code=400,
                    detail="Crop margins exceed page dimensions.",
                )

            page.mediabox.lower_left = (new_llx, new_lly)
            page.mediabox.upper_right = (new_urx, new_ury)
            page.cropbox.lower_left = (new_llx, new_lly)
            page.cropbox.upper_right = (new_urx, new_ury)
            writer.add_page(page)

        out_path = work_dir / f"{src.stem}_cropped.pdf"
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
        raise HTTPException(status_code=400, detail=f"Crop PDF failed: {exc}") from exc


@router.post("/edit-pdf")
async def edit_pdf(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    text: str = Form("Reviewed by OmniDoc AI"),
    page_number: int = Form(1),
    x: float = Form(72),
    y: float = Form(96),
    font_size: int = Form(14),
    color: str = Form("#3525CD"),
):
    work_dir = make_work_dir()
    try:
        src = await save_upload(file, work_dir, "input.pdf")
        orig_size = src.stat().st_size
        doc = fitz.open(str(src))
        if page_number < 1 or page_number > len(doc):
            raise HTTPException(
                status_code=400,
                detail=f"Page {page_number} out of range (1-{len(doc)}).",
            )

        page = doc[page_number - 1]
        rgb = _hex_to_rgb01(color)
        page.insert_text(
            fitz.Point(x, y),
            text or "Edited Annotation",
            fontsize=max(8, min(72, font_size)),
            color=rgb,
        )

        out_path = work_dir / f"{src.stem}_edited.pdf"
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
        raise HTTPException(status_code=400, detail=f"Edit PDF failed: {exc}") from exc


@router.post("/pdf-forms")
async def pdf_forms(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    fields_json: str = Form(""),
    inspect_only: bool = Form(False),
):
    work_dir = make_work_dir()
    try:
        src = await save_upload(file, work_dir, "form.pdf")
        orig_size = src.stat().st_size
        reader = PdfReader(str(src))
        raw_fields = reader.get_fields() or {}

        detected = [
            {
                "name": name,
                "value": str(info.get("/V", "")) if info else "",
                "type": str(info.get("/FT", "/Tx")) if info else "/Tx",
            }
            for name, info in raw_fields.items()
        ]

        if inspect_only or not fields_json.strip():
            cleanup_dir(work_dir)
            return JSONResponse(
                {
                    "field_count": len(detected),
                    "fields": detected,
                    "page_count": len(reader.pages),
                    "message": (
                        f"Detected {len(detected)} AcroForm field(s)."
                        if detected
                        else "No AcroForm fields found in this PDF. You can still submit JSON key/value overrides."
                    ),
                }
            )

        try:
            values = json.loads(fields_json)
            if not isinstance(values, dict):
                raise ValueError("JSON payload must be an object.")
        except Exception as exc:
            raise HTTPException(
                status_code=400, detail=f"Invalid fields_json: {exc}"
            ) from exc

        writer = PdfWriter()
        writer.append(reader)
        str_values = {str(k): str(v) for k, v in values.items()}
        for page in writer.pages:
            writer.update_page_form_field_values(page, str_values)

        out_path = work_dir / f"{src.stem}_filled.pdf"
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
        raise HTTPException(status_code=400, detail=f"PDF forms failed: {exc}") from exc
