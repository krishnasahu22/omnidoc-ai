from __future__ import annotations

import json
import threading
import uuid
from datetime import datetime, timezone
from pathlib import Path

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

router = APIRouter(prefix="/api", tags=["Feedback"])

BACKEND_DIR = Path(__file__).resolve().parent.parent
SUBMISSIONS_FILE = BACKEND_DIR / "feedback_submissions.json"
_WRITE_LOCK = threading.Lock()


class FeedbackSubmission(BaseModel):
    name: str = Field(..., min_length=1, max_length=120)
    email: str = Field(..., min_length=3, max_length=254)
    topic: str = Field(default="General Feedback", min_length=1, max_length=80)
    message: str = Field(..., min_length=1, max_length=5000)


def _load_submissions() -> list[dict]:
    if not SUBMISSIONS_FILE.exists():
        return []
    raw = SUBMISSIONS_FILE.read_text(encoding="utf-8").strip()
    if not raw:
        return []
    data = json.loads(raw)
    return data if isinstance(data, list) else []


@router.post("/feedback")
async def submit_feedback(payload: FeedbackSubmission):
    """Append a user support/feedback submission to backend/feedback_submissions.json."""
    try:
        name = payload.name.strip()
        email = payload.email.strip()
        topic = payload.topic.strip() or "General Feedback"
        message = payload.message.strip()

        if not name or not email or not message:
            raise HTTPException(
                status_code=400,
                detail="Name, email, and message are required.",
            )
        if "@" not in email or "." not in email.split("@")[-1]:
            raise HTTPException(
                status_code=400,
                detail="Please enter a valid email address.",
            )

        entry = {
            "id": uuid.uuid4().hex[:12],
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "name": name,
            "email": email,
            "topic": topic,
            "message": message,
        }

        with _WRITE_LOCK:
            try:
                submissions = _load_submissions()
            except json.JSONDecodeError:
                submissions = []
            submissions.append(entry)
            SUBMISSIONS_FILE.write_text(
                json.dumps(submissions, indent=2, ensure_ascii=False),
                encoding="utf-8",
            )

        return {
            "status": "ok",
            "message": "Thanks! Your message has been received. I'll review it shortly.",
            "submission": entry,
        }
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc
