from __future__ import annotations

import os
import re

import pymupdf as fitz
import httpx
import pymupdf4llm
from deep_translator import GoogleTranslator
from fastapi import APIRouter, BackgroundTasks, File, Form, HTTPException, UploadFile
from fastapi.responses import JSONResponse
from pypdf import PdfReader, PdfWriter

from utils.files import cleanup_dir, file_download_response, make_work_dir, save_upload
from utils.pdf_helpers import extract_pages_text_any, render_text_to_pdf

router = APIRouter(prefix="/api", tags=["PDF Intelligence"])


def _split_clean_sentences(raw_text: str) -> list[str]:
    results: list[str] = []
    seen: set[str] = set()
    for block in raw_text.splitlines():
        normalized = re.sub(r"[ \t]+", " ", block).strip()
        if not normalized:
            continue
        candidates = re.split(r"(?<=[.!?])\s+", normalized)
        for s in candidates:
            cleaned = s.strip()
            if len(cleaned) < 35:
                continue
            key = cleaned.lower()
            if key not in seen:
                seen.add(key)
                results.append(cleaned)
    return results


def _extractive_summary(
    text: str,
    page_texts: list[str],
    max_bullets: int,
    is_pdf: bool,
) -> list[dict[str, str]]:
    bullets: list[dict[str, str]] = []
    seen_texts: set[str] = set()

    if is_pdf:
        # Collect distinct substantive sentences per real PDF page with true [p. X] citations
        per_page_pools: list[tuple[int, list[str]]] = []
        for p_idx, p_txt in enumerate(page_texts, start=1):
            sents = _split_clean_sentences(p_txt)
            if sents:
                per_page_pools.append((p_idx, sents))

        # Round-robin pick across real pages until max_bullets filled
        round_idx = 0
        while len(bullets) < max_bullets and per_page_pools:
            progressed = False
            for p_idx, sents in per_page_pools:
                ordered = sorted(sents, key=lambda s: min(len(s), 220), reverse=True)
                if round_idx < len(ordered):
                    cand = ordered[round_idx][:240]
                    if cand.lower() not in seen_texts:
                        seen_texts.add(cand.lower())
                        bullets.append({"text": cand, "citation": f"[p. {p_idx}]"})
                        progressed = True
                        if len(bullets) >= max_bullets:
                            break
            if not progressed:
                break
            round_idx += 1

        if not bullets and text.strip():
            bullets.append({"text": text.strip()[:240], "citation": "[p. 1]"})
        elif not bullets:
            bullets.append(
                {
                    "text": "No embedded text found in this PDF. Run OCR PDF first for scanned pages.",
                    "citation": "",
                }
            )
        return bullets

    # Non-PDF (.docx, .txt, etc.): sample evenly across full document with NO page citations
    all_sents = _split_clean_sentences(text)
    if not all_sents:
        lines = [ln.strip() for ln in text.splitlines() if len(ln.strip()) >= 25]
        for ln in lines[:max_bullets]:
            bullets.append({"text": ln[:240], "citation": ""})
    else:
        if len(all_sents) <= max_bullets:
            picked = all_sents
        else:
            step = len(all_sents) / max_bullets
            picked = [all_sents[min(len(all_sents) - 1, int(i * step))] for i in range(max_bullets)]
        for s in picked:
            snippet = s[:240]
            if snippet.lower() not in seen_texts:
                seen_texts.add(snippet.lower())
                bullets.append({"text": snippet, "citation": ""})

    if not bullets:
        bullets.append(
            {
                "text": "No readable text found inside the uploaded document.",
                "citation": "",
            }
        )
    return bullets


@router.post("/summarize-pdf")
async def summarize_pdf(
    file: UploadFile = File(...),
    max_bullets: int = Form(5),
):
    work_dir = make_work_dir()
    try:
        src = await save_upload(file, work_dir, "input.pdf")
        orig_size = src.stat().st_size
        is_pdf = src.suffix.lower() == ".pdf"
        page_texts = extract_pages_text_any(src)
        page_count = len(page_texts) if is_pdf else 0

        if is_pdf:
            combined = "\n\n".join(
                f"[Page {i + 1}]\n{txt}" for i, txt in enumerate(page_texts) if txt
            )
        else:
            combined = "\n\n".join(txt for txt in page_texts if txt)

        clamped_bullets = max(2, min(10, max_bullets))

        api_key = os.getenv("GEMINI_API_KEY", "").strip()
        model = os.getenv("GEMINI_MODEL", "gemini-2.0-flash").strip() or "gemini-2.0-flash"
        summary_points: list[dict[str, str]] = []
        model_used = "extractive-fallback"

        if api_key and combined.strip():
            if is_pdf:
                prompt = (
                    f"Summarize the following PDF text into {clamped_bullets} concise executive bullet points. "
                    "Include the real page citation at the end of each bullet in the form [p. X] matching the [Page X] markers. "
                    "Use standard ASCII hyphens '-' instead of special dashes. "
                    "Return plain bullet lines starting with '- '.\n\n"
                    f"{combined[:28000]}"
                )
            else:
                prompt = (
                    f"Summarize the following document text into {clamped_bullets} concise executive bullet points. "
                    "Do NOT include page citations or [p. X] labels. "
                    "Use standard ASCII hyphens '-' instead of special dashes. "
                    "Return plain bullet lines starting with '- '.\n\n"
                    f"{combined[:28000]}"
                )

            models_to_try = [model] if model == "gemini-2.0-flash" else [model, "gemini-2.0-flash"]
            for candidate_model in models_to_try:
                url = f"https://generativelanguage.googleapis.com/v1beta/models/{candidate_model}:generateContent"
                try:
                    async with httpx.AsyncClient(timeout=25.0) as client:
                        resp = await client.post(
                            url,
                            params={"key": api_key},
                            json={
                                "contents": [{"parts": [{"text": prompt}]}],
                                "generationConfig": {"temperature": 0.25},
                            },
                        )
                        if resp.status_code == 200:
                            data = resp.json()
                            raw_text = (
                                data.get("candidates", [{}])[0]
                                .get("content", {})
                                .get("parts", [{}])[0]
                                .get("text", "")
                            )
                            parsed_points: list[dict[str, str]] = []
                            for line in raw_text.splitlines():
                                cleaned = line.strip().lstrip("-•* ").strip()
                                if not cleaned:
                                    continue
                                match = re.search(r"(\[p\.?\s*[\d,\-–]+\])\s*$", cleaned, re.I)
                                if is_pdf:
                                    citation = match.group(1) if match else ""
                                    body = cleaned[: match.start()].strip() if match else cleaned
                                else:
                                    citation = ""
                                    body = re.sub(r"\s*\[p\.?\s*[\d,\-–]+\]\s*$", "", cleaned, flags=re.I).strip()
                                if body:
                                    parsed_points.append({"text": body, "citation": citation})
                            if parsed_points:
                                summary_points = parsed_points
                                model_used = f"gemini ({candidate_model})"
                                break
                except Exception:
                    continue

        if not summary_points:
            summary_points = _extractive_summary(
                combined, page_texts, clamped_bullets, is_pdf=is_pdf
            )

        summary_text = "\n".join(
            f"- {p['text']} {p['citation']}".strip() for p in summary_points
        )
        return JSONResponse(
            content={
                "summary_points": summary_points,
                "summary_text": summary_text,
                "model_used": model_used,
                "is_pdf": is_pdf,
                "page_count": page_count if is_pdf else None,
                "original_bytes": orig_size,
                "new_bytes": len(summary_text.encode("utf-8")),
                "output_filename": f"{src.stem}_summary.txt",
            },
            media_type="application/json; charset=utf-8",
        )
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Summarize failed: {exc}") from exc
    finally:
        cleanup_dir(work_dir)


@router.post("/translate-pdf")
async def translate_pdf(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    target_language: str = Form("es"),
):
    lang = (target_language or "es").strip().lower()
    if lang == "original":
        lang = "es"

    work_dir = make_work_dir()
    try:
        src = await save_upload(file, work_dir, "input.pdf")
        orig_size = src.stat().st_size
        page_texts = extract_pages_text_any(src)
        page_count = len(page_texts)

        translator = GoogleTranslator(source="auto", target=lang)
        translated_blocks: list[str] = []

        for idx, page_txt in enumerate(page_texts, start=1):
            if not page_txt:
                continue
            # Split into <=4200 char chunks for GoogleTranslator
            chunks = [page_txt[i : i + 4200] for i in range(0, len(page_txt), 4200)]
            translated_chunks: list[str] = []
            for ch in chunks:
                try:
                    translated_chunks.append(translator.translate(ch) or ch)
                except Exception:
                    translated_chunks.append(ch)
            translated_blocks.append(f"Page {idx}\n" + "\n".join(translated_chunks))

        full_translated = "\n\n".join(translated_blocks) or "No text found to translate."
        out_path = work_dir / f"{src.stem}_{lang}.pdf"
        render_text_to_pdf(
            full_translated,
            out_path,
            heading=f"Translated Document ({lang.upper()}) - {src.name}",
        )

        snippet = full_translated[:320].replace("\n", " ")
        return file_download_response(
            out_path,
            out_path.name,
            "application/pdf",
            background_tasks,
            work_dir,
            original_size=orig_size,
            extra_headers={
                "X-Page-Count": str(page_count),
                "X-Summary-Text": snippet.encode("ascii", "ignore").decode("ascii"),
            },
        )
    except HTTPException:
        cleanup_dir(work_dir)
        raise
    except Exception as exc:
        cleanup_dir(work_dir)
        raise HTTPException(status_code=400, detail=f"Translate PDF failed: {exc}") from exc


@router.post("/pdf-to-markdown")
async def pdf_to_markdown(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
):
    work_dir = make_work_dir()
    try:
        src = await save_upload(file, work_dir, "input.pdf")
        orig_size = src.stat().st_size
        md_text = pymupdf4llm.to_markdown(str(src))
        out_path = work_dir / f"{src.stem}.md"
        out_path.write_text(md_text or "", encoding="utf-8")

        snippet = (md_text or "")[:360].replace("\n", " ")
        return file_download_response(
            out_path,
            out_path.name,
            "text/markdown; charset=utf-8",
            background_tasks,
            work_dir,
            original_size=orig_size,
            extra_headers={
                "X-Summary-Text": snippet.encode("ascii", "ignore").decode("ascii"),
            },
        )
    except HTTPException:
        cleanup_dir(work_dir)
        raise
    except Exception as exc:
        cleanup_dir(work_dir)
        raise HTTPException(
            status_code=400, detail=f"PDF to Markdown failed: {exc}"
        ) from exc


@router.post("/workflow")
async def run_workflow(
    background_tasks: BackgroundTasks,
    files: list[UploadFile] = File(...),
    steps: str = Form("merge-pdf,compress-pdf,summarize-pdf"),
    quality: int = Form(75),
):
    if not files:
        raise HTTPException(status_code=400, detail="Upload at least one PDF for workflow.")

    step_list = [s.strip() for s in steps.split(",") if s.strip()]
    work_dir = make_work_dir()
    try:
        saved_paths = [await save_upload(f, work_dir, f"doc_{i + 1}.pdf") for i, f in enumerate(files)]
        orig_size = sum(p.stat().st_size for p in saved_paths)
        current_pdf = saved_paths[0]

        # Step: Merge if requested or multiple files uploaded
        if len(saved_paths) > 1 or "merge-pdf" in step_list:
            writer = PdfWriter()
            for p in saved_paths:
                reader = PdfReader(str(p))
                for page in reader.pages:
                    writer.add_page(page)
            merged_path = work_dir / "workflow_merged.pdf"
            with merged_path.open("wb") as f:
                writer.write(f)
            current_pdf = merged_path

        # Step: Compress if requested
        if "compress-pdf" in step_list or "compressor" in step_list:
            doc = fitz.open(str(current_pdf))
            compressed_path = work_dir / "workflow_compressed.pdf"
            doc.save(str(compressed_path), garbage=4, deflate=True, clean=True)
            doc.close()
            current_pdf = compressed_path

        doc = fitz.open(str(current_pdf))
        page_count = len(doc)
        snippet = " ".join((p.get_text("text") or "").strip() for p in doc)[:320].replace("\n", " ")
        doc.close()

        return file_download_response(
            current_pdf,
            "workflow_output.pdf",
            "application/pdf",
            background_tasks,
            work_dir,
            original_size=orig_size,
            extra_headers={
                "X-Page-Count": str(page_count),
                "X-Summary-Text": snippet.encode("ascii", "ignore").decode("ascii"),
            },
        )
    except HTTPException:
        cleanup_dir(work_dir)
        raise
    except Exception as exc:
        cleanup_dir(work_dir)
        raise HTTPException(status_code=400, detail=f"Workflow failed: {exc}") from exc
