from __future__ import annotations

import shutil
import tempfile
from pathlib import Path
from typing import Iterable

from fastapi import BackgroundTasks, HTTPException, UploadFile
from fastapi.responses import FileResponse


def make_work_dir() -> Path:
    return Path(tempfile.mkdtemp(prefix="omnidoc_"))


def cleanup_dir(path: Path) -> None:
    shutil.rmtree(path, ignore_errors=True)


def safe_filename(filename: str | None, fallback: str = "document.pdf") -> str:
    raw = Path(filename or fallback).name
    cleaned = "".join(ch if ch.isalnum() or ch in "._- " else "_" for ch in raw).strip()
    return cleaned or fallback


async def save_upload(
    upload: UploadFile, dest_dir: Path, fallback_name: str = "input.bin"
) -> Path:
    name = safe_filename(upload.filename, fallback_name)
    target = dest_dir / name
    # Avoid collision if multiple files share the same name
    counter = 1
    while target.exists():
        stem = Path(name).stem
        suffix = Path(name).suffix
        target = dest_dir / f"{stem}_{counter}{suffix}"
        counter += 1

    data = await upload.read()
    if not data:
        raise HTTPException(status_code=400, detail=f"Uploaded file '{name}' is empty.")
    target.write_bytes(data)
    return target


def parse_page_selection(spec: str, total_pages: int) -> list[int]:
    """Parse 1-based page numbers/ranges like '1,3,5-7' into unique 0-based indices."""
    if total_pages <= 0:
        raise HTTPException(status_code=400, detail="PDF contains zero pages.")

    cleaned = (spec or "").strip().lower()
    if not cleaned or cleaned == "all":
        return list(range(total_pages))

    selected: list[int] = []
    seen: set[int] = set()
    for token in cleaned.split(","):
        part = token.strip()
        if not part:
            continue
        if "-" in part:
            bounds = part.split("-", 1)
            try:
                start = int(bounds[0].strip())
                end = int(bounds[1].strip())
            except ValueError as exc:
                raise HTTPException(
                    status_code=400, detail=f"Invalid page range: '{part}'"
                ) from exc
            if start < 1 or end < start or end > total_pages:
                raise HTTPException(
                    status_code=400,
                    detail=f"Page range '{part}' is out of bounds (1-{total_pages}).",
                )
            for p in range(start - 1, end):
                if p not in seen:
                    seen.add(p)
                    selected.append(p)
        else:
            try:
                num = int(part)
            except ValueError as exc:
                raise HTTPException(
                    status_code=400, detail=f"Invalid page number: '{part}'"
                ) from exc
            if num < 1 or num > total_pages:
                raise HTTPException(
                    status_code=400,
                    detail=f"Page {num} is out of bounds (1-{total_pages}).",
                )
            idx = num - 1
            if idx not in seen:
                seen.add(idx)
                selected.append(idx)

    if not selected:
        raise HTTPException(status_code=400, detail="No valid pages specified.")
    return selected


def parse_page_order(spec: str, total_pages: int) -> list[int]:
    """Parse explicit 1-based page ordering like '3,1,2' into 0-based indices."""
    cleaned = (spec or "").strip()
    if not cleaned:
        return list(range(total_pages))

    order: list[int] = []
    for token in cleaned.split(","):
        part = token.strip()
        if not part:
            continue
        try:
            num = int(part)
        except ValueError as exc:
            raise HTTPException(
                status_code=400, detail=f"Invalid page number in order: '{part}'"
            ) from exc
        if num < 1 or num > total_pages:
            raise HTTPException(
                status_code=400,
                detail=f"Page {num} is out of bounds (1-{total_pages}).",
            )
        order.append(num - 1)

    if not order:
        raise HTTPException(status_code=400, detail="Page order cannot be empty.")
    return order


def parse_split_groups(spec: str, total_pages: int) -> list[tuple[str, list[int]]]:
    """Parse split specification ('all' or '1-2,3,4-6') into labeled page-index groups."""
    cleaned = (spec or "").strip().lower()
    if not cleaned or cleaned == "all":
        return [(f"page_{i + 1}", [i]) for i in range(total_pages)]

    groups: list[tuple[str, list[int]]] = []
    for idx, token in enumerate(cleaned.split(","), start=1):
        part = token.strip()
        if not part:
            continue
        indices = parse_page_selection(part, total_pages)
        safe_label = part.replace("-", "_to_")
        groups.append((f"part_{idx}_pages_{safe_label}", indices))

    if not groups:
        raise HTTPException(status_code=400, detail="No valid split ranges provided.")
    return groups


def file_download_response(
    file_path: Path,
    download_name: str,
    media_type: str,
    background_tasks: BackgroundTasks,
    work_dir: Path,
    original_size: int | None = None,
    extra_headers: dict[str, str] | None = None,
) -> FileResponse:
    new_size = file_path.stat().st_size
    headers: dict[str, str] = {
        "X-New-Size": str(new_size),
    }
    if original_size is not None and original_size > 0:
        headers["X-Original-Size"] = str(original_size)
        reduction = max(0, round((1 - (new_size / original_size)) * 100))
        headers["X-Reduction-Percent"] = str(reduction)
    if extra_headers:
        headers.update({k: str(v) for k, v in extra_headers.items()})

    background_tasks.add_task(cleanup_dir, work_dir)
    return FileResponse(
        path=str(file_path),
        filename=download_name,
        media_type=media_type,
        headers=headers,
    )


def ensure_nonempty_iterable(items: Iterable[object], message: str) -> None:
    if not list(items):
        raise HTTPException(status_code=400, detail=message)
