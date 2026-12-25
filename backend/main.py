from __future__ import annotations

import os
import sys
from pathlib import Path

from dotenv import load_dotenv
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

# Ensure `backend/` is on sys.path whether started from repo root or `backend/`
BACKEND_DIR = Path(__file__).resolve().parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

load_dotenv(BACKEND_DIR / ".env")
load_dotenv(BACKEND_DIR.parent / ".env")

from routers import (
    academic_pipeline,
    convert_from,
    convert_to,
    edit,
    feedback,
    intelligence,
    optimize,
    organize,
    plagiarism,
    security,
)

app = FastAPI(
    title="OmniDoc AI Backend",
    version="1.0.0",
    description="Modular FastAPI PDF processing & AI intelligence backend for OmniDoc AI.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=[
        "X-Original-Size",
        "X-New-Size",
        "X-Reduction-Percent",
        "X-Page-Count",
        "X-Summary-Text",
        "X-Redacted-Count",
        "Content-Disposition",
    ],
)


@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    return JSONResponse(
        status_code=500,
        content={"detail": f"Internal server error: {exc}"},
        headers={"Access-Control-Allow-Origin": "*"},
    )

app.include_router(organize.router)
app.include_router(optimize.router)
app.include_router(convert_to.router)
app.include_router(convert_from.router)
app.include_router(edit.router)
app.include_router(security.router)
app.include_router(intelligence.router)
app.include_router(plagiarism.router)
app.include_router(academic_pipeline.router)
app.include_router(feedback.router)


def _collect_api_paths(routes: list[object]) -> list[str]:
    paths: list[str] = []
    for r in routes:
        path = getattr(r, "path", None)
        if isinstance(path, str) and path.startswith("/api/"):
            paths.append(path)
        nested = getattr(r, "original_router", None)
        if nested is not None:
            paths.extend(_collect_api_paths(getattr(nested, "routes", [])))
    return paths


@app.get("/health")
async def health():
    api_routes = sorted(set(_collect_api_paths(app.routes)))
    return {
        "status": "ok",
        "endpoint_count": len(api_routes),
        "endpoints": api_routes,
    }

@app.get("/")
async def root():
    return {"message": "OmniDoc AI Backend is running"}
