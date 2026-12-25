from __future__ import annotations

import difflib
import html
import io
import json
import os
import re
from collections import Counter
from datetime import datetime
from typing import Any, Dict, List, Literal
from urllib.parse import urlparse

import docx
import fitz  # PyMuPDF
import httpx
from bs4 import BeautifulSoup
from fastapi import APIRouter, File, HTTPException, Request, UploadFile
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.platypus import (
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

router = APIRouter(prefix="/api/plagiarism", tags=["Plagiarism"])


def extract_text(file_bytes: bytes, filename: str) -> str:
    ext = (filename or "file.txt").lower().split(".")[-1]
    try:
        if ext == "pdf":
            doc = fitz.open(stream=file_bytes, filetype="pdf")
            return "\n".join(page.get_text("text") for page in doc)
        elif ext == "docx":
            d = docx.Document(io.BytesIO(file_bytes))
            return "\n".join(p.text for p in d.paragraphs if p.text.strip())
        elif ext == "txt":
            return file_bytes.decode("utf-8", errors="ignore")
        else:
            raise HTTPException(
                status_code=400, detail=f"Unsupported file format: .{ext} (Use PDF, DOCX, or TXT)"
            )
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(
            status_code=400,
            detail=f"Unable to read uploaded file '{filename}': {exc}",
        ) from exc


def split_sentences(text: str, min_words: int = 4) -> List[str]:
    text = re.sub(r"\s+", " ", text).strip()
    if not text:
        return []
    sentences = re.split(r"(?<=[.!?])\s+", text)
    return [s.strip() for s in sentences if len(s.split()) >= min_words]


def _parse_bool(raw: Any, default: bool = False) -> bool:
    if isinstance(raw, bool):
        return raw
    if raw is None:
        return default
    return str(raw).strip().lower() in {"1", "true", "yes", "on"}


def _normalize_domain(url_or_domain: str) -> str:
    val = (url_or_domain or "").strip().lower()
    if not val:
        return ""
    if "://" in val:
        parsed = urlparse(val)
        host = parsed.netloc.lower()
    else:
        host = val.split("/")[0]
    if host.startswith("www."):
        host = host[4:]
    return host.split(":")[0]


def _parse_exclude_urls(raw: Any) -> List[str]:
    if not raw:
        return []
    items: List[str] = []
    if isinstance(raw, list):
        items = [str(x) for x in raw]
    elif isinstance(raw, str):
        trimmed = raw.strip()
        if not trimmed:
            return []
        if trimmed.startswith("["):
            try:
                loaded = json.loads(trimmed)
                if isinstance(loaded, list):
                    items = [str(x) for x in loaded]
            except Exception:
                items = [x.strip() for x in re.split(r"[,\n]+", trimmed)]
        else:
            items = [x.strip() for x in re.split(r"[,\n]+", trimmed)]

    normalized: List[str] = []
    for item in items:
        dom = _normalize_domain(item)
        if dom and dom not in normalized:
            normalized.append(dom)
    return normalized


def _apply_scan_rules(
    text: str,
    exclude_quotes: bool,
    exclude_bibliography: bool,
    scan_mode: str,
    exclude_domains: List[str],
) -> tuple[str, dict[str, Any]]:
    cleaned = text
    excluded_quotes_count = 0
    bibliography_excluded = False
    excluded_url_refs_count = 0

    if exclude_bibliography:
        bib_match = re.search(
            r"(?:^|\n)\s*(?:#+\s*)?(?:references|bibliography|works\s+cited|literature\s+cited)\s*(?:\n|:|\s*$)",
            cleaned,
            flags=re.I,
        )
        if not bib_match:
            bib_match = re.search(
                r"\s+(?:References|Bibliography|Works Cited)\s*:\s+",
                cleaned,
            )
        if bib_match and bib_match.start() >= 40:
            cleaned = cleaned[: bib_match.start()].strip()
            bibliography_excluded = True

    if exclude_quotes:
        quote_pattern = re.compile(r'["“][^"”\n]{2,}["”]')
        matches = quote_pattern.findall(cleaned)
        excluded_quotes_count = len(matches)
        cleaned = quote_pattern.sub(" ", cleaned)

    if exclude_domains:
        for dom in exclude_domains:
            url_pat = re.compile(
                rf"https?://(?:www\.)?{re.escape(dom)}[^\s]*|\b(?:www\.)?{re.escape(dom)}\b",
                re.I,
            )
            found = url_pat.findall(cleaned)
            if found:
                excluded_url_refs_count += len(found)
                cleaned = url_pat.sub(" ", cleaned)

    if scan_mode == "academic":
        # Strip inline parenthetical / bracketed citations so formal citation markers don't skew fuzzing
        cleaned = re.sub(r"\([A-Z][A-Za-z\-]+(?:\s+et\s+al\.?)?,?\s*\d{4}[a-z]?\)", " ", cleaned)
        cleaned = re.sub(r"\[\d+(?:[\s,\-–]+\d+)*\]", " ", cleaned)

    cleaned = re.sub(r"[ \t]+", " ", cleaned)
    cleaned = re.sub(r"\n{3,}", "\n\n", cleaned).strip()

    return cleaned, {
        "excluded_quotes_count": excluded_quotes_count,
        "bibliography_excluded": bibliography_excluded,
        "excluded_url_refs_count": excluded_url_refs_count,
    }


async def _fetch_url_text(target_url: str) -> str:
    raw = (target_url or "").strip()
    if not raw.startswith(("http://", "https://")):
        raw = f"https://{raw}"
    parsed = urlparse(raw)
    if parsed.scheme not in {"http", "https"} or not parsed.netloc:
        raise HTTPException(
            status_code=400, detail="Please enter a valid http:// or https:// URL."
        )

    headers = {
        "User-Agent": (
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
            "(KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36"
        )
    }
    try:
        async with httpx.AsyncClient(timeout=15.0, follow_redirects=True) as client:
            resp = await client.get(raw, headers=headers)
    except Exception as exc:
        raise HTTPException(
            status_code=400, detail=f"Failed to fetch URL content: {exc}"
        ) from exc

    if resp.status_code >= 400:
        raise HTTPException(
            status_code=400,
            detail=f"URL returned HTTP {resp.status_code}; unable to extract text.",
        )

    try:
        soup = BeautifulSoup(resp.text, "lxml")
    except Exception:
        soup = BeautifulSoup(resp.text, "html.parser")
    for tag in soup(["script", "style", "noscript", "svg", "nav", "footer", "header"]):
        tag.decompose()

    blocks = [
        el.get_text(" ", strip=True)
        for el in soup.find_all(["article", "main", "p", "h1", "h2", "h3", "li"])
    ]
    extracted = "\n".join(b for b in blocks if len(b.split()) >= 3)
    if not extracted.strip():
        extracted = soup.get_text(" ", strip=True)

    extracted = re.sub(r"\s+", " ", extracted).strip()
    if not extracted:
        raise HTTPException(
            status_code=400, detail="The target URL returned no readable text content."
        )
    return extracted[:25000]


def _extract_ngrams(text: str, n: int) -> List[str]:
    words = re.findall(r"\b[a-zA-Z0-9']+\b", text.lower())
    if len(words) < n:
        return []
    return [" ".join(words[i : i + n]) for i in range(len(words) - n + 1)]


def _compute_fingerprints(
    primary_text: str, compare_text: str | None, n: int
) -> List[str]:
    p_grams = _extract_ngrams(primary_text, n)
    if not p_grams:
        return []

    if compare_text is not None:
        c_set = set(_extract_ngrams(compare_text, n))
        shared: List[str] = []
        for g in p_grams:
            if g in c_set and g not in shared:
                shared.append(g)
            if len(shared) >= 12:
                break
        return shared

    # Internal n-gram fingerprints repeated >= 2 times within the single document
    counts = Counter(p_grams)
    repeated = [gram for gram, cnt in counts.items() if cnt >= 2]
    return repeated[:12]


@router.post("/compare")
async def compare_documents(
    primary_file: UploadFile = File(...),
    compare_file: UploadFile = File(...),
):
    primary_bytes = await primary_file.read()
    compare_bytes = await compare_file.read()

    primary_text = extract_text(primary_bytes, primary_file.filename or "primary.txt")
    compare_text = extract_text(compare_bytes, compare_file.filename or "compare.txt")

    if not primary_text.strip() or not compare_text.strip():
        raise HTTPException(
            status_code=400, detail="One or both files contain no readable text."
        )

    # 1. Overall Lexical Similarity (TF-IDF + Cosine)
    vectorizer = TfidfVectorizer(stop_words="english")
    tfidf_matrix = vectorizer.fit_transform([primary_text, compare_text])
    cosine_score = float(cosine_similarity(tfidf_matrix[0:1], tfidf_matrix[1:2])[0][0])

    # 2. Sentence-level Fuzzy Matching
    primary_sents = split_sentences(primary_text)
    compare_sents = split_sentences(compare_text)

    matches: List[Dict[str, Any]] = []
    matched_count = 0

    for p_sent in primary_sents:
        best_ratio = 0.0
        best_match = ""
        for c_sent in compare_sents:
            ratio = difflib.SequenceMatcher(None, p_sent.lower(), c_sent.lower()).ratio()
            if ratio > best_ratio:
                best_ratio = ratio
                best_match = c_sent

        if best_ratio >= 0.65:
            matched_count += 1
            match_type = "Exact" if best_ratio >= 0.88 else "Similar"
            matches.append(
                {
                    "primary_sentence": p_sent,
                    "matched_sentence": best_match,
                    "similarity": round(best_ratio * 100, 1),
                    "type": match_type,
                }
            )

    sentence_score = (matched_count / len(primary_sents)) if primary_sents else 0.0
    overall_score = round(((cosine_score * 0.5) + (sentence_score * 0.5)) * 100, 1)

    return {
        "primary_file": primary_file.filename,
        "compare_file": compare_file.filename,
        "overall_similarity": overall_score,
        "cosine_similarity": round(cosine_score * 100, 1),
        "sentence_match_percentage": round(sentence_score * 100, 1),
        "total_sentences": len(primary_sents),
        "matched_sentences_count": matched_count,
        "word_count": len(primary_text.split()),
        "matches": sorted(matches, key=lambda x: x["similarity"], reverse=True),
        "checked_at": datetime.now().strftime("%d %b %Y, %I:%M %p"),
    }


@router.post("/analyze")
async def analyze_plagiarism(request: Request):
    try:
        return await _analyze_plagiarism_impl(request)
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e)) from e


async def _analyze_plagiarism_impl(request: Request):
    content_type = request.headers.get("content-type", "").lower()

    raw_text = ""
    target_url = ""
    primary_upload: UploadFile | None = None
    compare_upload: UploadFile | None = None
    exclude_quotes = False
    exclude_bibliography = False
    ai_detection = False
    fingerprint = False
    scan_mode = "normal"
    exclude_urls_raw: Any = []

    if "application/json" in content_type:
        try:
            body = await request.json()
        except Exception as exc:
            raise HTTPException(status_code=400, detail="Invalid JSON request body.") from exc
        if not isinstance(body, dict):
            raise HTTPException(status_code=400, detail="JSON body must be an object.")
        raw_text = str(body.get("text") or "")
        target_url = str(body.get("target_url") or "")
        exclude_quotes = _parse_bool(body.get("exclude_quotes"), False)
        exclude_bibliography = _parse_bool(body.get("exclude_bibliography"), False)
        ai_detection = _parse_bool(body.get("ai_detection"), False)
        fingerprint = _parse_bool(body.get("fingerprint"), False)
        scan_mode = str(body.get("scan_mode") or "normal").strip().lower()
        exclude_urls_raw = body.get("exclude_urls") or []
    else:
        form = await request.form()
        raw_text = str(form.get("text") or "")
        target_url = str(form.get("target_url") or "")
        p_item = form.get("primary_file")
        c_item = form.get("compare_file")
        if p_item is not None and hasattr(p_item, "read"):
            primary_upload = p_item  # type: ignore[assignment]
        if c_item is not None and hasattr(c_item, "read"):
            compare_upload = c_item  # type: ignore[assignment]
        exclude_quotes = _parse_bool(form.get("exclude_quotes"), False)
        exclude_bibliography = _parse_bool(form.get("exclude_bibliography"), False)
        ai_detection = _parse_bool(form.get("ai_detection"), False)
        fingerprint = _parse_bool(form.get("fingerprint"), False)
        scan_mode = str(form.get("scan_mode") or "normal").strip().lower()
        all_excl = form.getlist("exclude_urls")
        exclude_urls_raw = all_excl if len(all_excl) > 1 else form.get("exclude_urls")

    if scan_mode not in {"normal", "deep", "academic"}:
        scan_mode = "normal"

    exclude_domains = _parse_exclude_urls(exclude_urls_raw)

    # Resolve Primary Content & Optional Comparison Content
    primary_text = ""
    primary_label = "Direct Text Input"
    compare_text: str | None = None
    compare_label = "Internal Corpus & N-Gram Fingerprints"

    if primary_upload is not None:
        p_bytes = await primary_upload.read()
        if p_bytes:
            primary_label = primary_upload.filename or "primary_document.txt"
            primary_text = extract_text(p_bytes, primary_label)

    if not primary_text.strip() and raw_text.strip():
        primary_text = raw_text.strip()
        primary_label = (
            primary_upload.filename
            if primary_upload is not None and primary_upload.filename
            else "Direct Text Input"
        )

    if target_url.strip():
        url_host = _normalize_domain(target_url)
        if url_host and url_host in exclude_domains:
            raise HTTPException(
                status_code=400,
                detail=f"Target URL domain '{url_host}' is listed under Excluded URLs.",
            )
        fetched_url_text = await _fetch_url_text(target_url.strip())
        if primary_text.strip():
            # Compare pasted text / primary file directly against the URL text
            compare_text = fetched_url_text
            compare_label = target_url.strip()
        else:
            primary_text = fetched_url_text
            primary_label = target_url.strip()

    if compare_upload is not None:
        c_bytes = await compare_upload.read()
        if c_bytes:
            compare_label = compare_upload.filename or "compare_document.txt"
            compare_text = extract_text(c_bytes, compare_label)

    if not primary_text.strip():
        raise HTTPException(
            status_code=400,
            detail="Please provide text, upload a document, or enter a URL to check for plagiarism.",
        )

    if len(primary_text.strip()) > 250000:
        primary_text = primary_text[:250000]

    # Apply Scan Rules
    cleaned_primary, rule_stats = _apply_scan_rules(
        primary_text,
        exclude_quotes=exclude_quotes,
        exclude_bibliography=exclude_bibliography,
        scan_mode=scan_mode,
        exclude_domains=exclude_domains,
    )
    if not cleaned_primary.strip():
        raise HTTPException(
            status_code=400,
            detail="No body text remained after Exclude Quotes / Exclude Bibliography filtering.",
        )

    cleaned_compare: str | None = None
    if compare_text is not None:
        cleaned_compare, _ = _apply_scan_rules(
            compare_text,
            exclude_quotes=exclude_quotes,
            exclude_bibliography=exclude_bibliography,
            scan_mode=scan_mode,
            exclude_domains=exclude_domains,
        )
        if not cleaned_compare.strip():
            cleaned_compare = compare_text.strip()

    # Configure scan_mode sensitivity
    if scan_mode == "deep":
        sim_threshold, exact_threshold, min_sent_words, ngram_n = 0.52, 0.82, 3, 4
    elif scan_mode == "academic":
        sim_threshold, exact_threshold, min_sent_words, ngram_n = 0.58, 0.85, 5, 5
    else:
        sim_threshold, exact_threshold, min_sent_words, ngram_n = 0.65, 0.88, 4, 5

    primary_sents = split_sentences(cleaned_primary, min_words=min_sent_words)
    if not primary_sents and cleaned_primary.strip():
        primary_sents = [cleaned_primary.strip()]

    matches: List[Dict[str, Any]] = []
    matched_count = 0
    cosine_score = 0.0

    if cleaned_compare is not None:
        # Two-source similarity analysis (TF-IDF + Sentence Fuzzy + optional Fingerprints)
        try:
            vec = TfidfVectorizer(stop_words="english")
            mat = vec.fit_transform([cleaned_primary, cleaned_compare])
            cosine_score = float(cosine_similarity(mat[0:1], mat[1:2])[0][0])
        except ValueError:
            try:
                vec_plain = TfidfVectorizer()
                mat = vec_plain.fit_transform([cleaned_primary, cleaned_compare])
                cosine_score = float(cosine_similarity(mat[0:1], mat[1:2])[0][0])
            except ValueError:
                cosine_score = 0.0

        compare_sents = split_sentences(cleaned_compare, min_words=min_sent_words)
        if not compare_sents and cleaned_compare.strip():
            compare_sents = [cleaned_compare.strip()]

        for p_sent in primary_sents:
            best_ratio = 0.0
            best_match = ""
            for c_sent in compare_sents:
                ratio = difflib.SequenceMatcher(None, p_sent.lower(), c_sent.lower()).ratio()
                if ratio > best_ratio:
                    best_ratio = ratio
                    best_match = c_sent

            if best_ratio >= sim_threshold:
                matched_count += 1
                match_type = "Exact" if best_ratio >= exact_threshold else "Similar"
                matches.append(
                    {
                        "primary_sentence": p_sent,
                        "matched_sentence": best_match,
                        "similarity": round(best_ratio * 100, 1),
                        "type": match_type,
                    }
                )

        sentence_score = (matched_count / len(primary_sents)) if primary_sents else 0.0
        overall_score = round(((cosine_score * 0.5) + (sentence_score * 0.5)) * 100, 1)
    else:
        # Single-source internal duplication + n-gram fingerprint + lexical redundancy scan
        fingerprints = _compute_fingerprints(cleaned_primary, None, n=ngram_n)
        for idx_i in range(len(primary_sents)):
            p_sent = primary_sents[idx_i]
            best_ratio = 0.0
            best_other = ""
            for idx_j in range(len(primary_sents)):
                if idx_i == idx_j:
                    continue
                ratio = difflib.SequenceMatcher(
                    None, p_sent.lower(), primary_sents[idx_j].lower()
                ).ratio()
                if ratio > best_ratio:
                    best_ratio = ratio
                    best_other = primary_sents[idx_j]

            has_fp = any(fp in p_sent.lower() for fp in fingerprints) if fingerprint else False
            effective_ratio = max(best_ratio, 0.86 if has_fp else 0.0)
            if effective_ratio >= sim_threshold:
                matched_count += 1
                match_type = "Exact" if effective_ratio >= exact_threshold else "Similar"
                matches.append(
                    {
                        "primary_sentence": p_sent,
                        "matched_sentence": best_other or f"Repeated {ngram_n}-gram phrase fingerprint",
                        "similarity": round(effective_ratio * 100, 1),
                        "type": match_type,
                    }
                )

        all_ngrams = _extract_ngrams(cleaned_primary, n=ngram_n)
        repeated_gram_ratio = (
            sum(cnt - 1 for cnt in Counter(all_ngrams).values() if cnt > 1) / len(all_ngrams)
            if all_ngrams
            else 0.0
        )
        words = re.findall(r"\b[a-zA-Z]+\b", cleaned_primary.lower())
        lexical_repetition = (
            max(0.0, 1.0 - (len(set(words)) / len(words))) if len(words) >= 15 else 0.0
        )
        cosine_score = min(1.0, (repeated_gram_ratio * 1.4) + (lexical_repetition * 0.45))
        sentence_score = (matched_count / len(primary_sents)) if primary_sents else 0.0
        overall_score = round(((cosine_score * 0.4) + (sentence_score * 0.6)) * 100, 1)

    fingerprint_matches = (
        _compute_fingerprints(cleaned_primary, cleaned_compare, n=ngram_n)
        if fingerprint
        else []
    )
    if fingerprint and fingerprint_matches and cleaned_compare is None and overall_score < 12.0:
        overall_score = round(min(100.0, overall_score + len(fingerprint_matches) * 6.5), 1)

    # Optional AI Detection via Academic Pipeline (stylometric burstiness + Gemini)
    ai_result: Dict[str, Any] | None = None
    if ai_detection:
        if len(cleaned_primary.strip()) >= 10:
            try:
                from routers.academic_pipeline import AcademicTextRequest, detect_ai_patterns

                ai_result = await detect_ai_patterns(AcademicTextRequest(text=cleaned_primary))
            except Exception as ai_exc:
                ai_result = {
                    "ai_probability": 0.0,
                    "human_probability": 100.0,
                    "verdict": "Unavailable",
                    "burstiness_std_dev": 0.0,
                    "ai_transition_markers": 0,
                    "lexical_diversity": 0.0,
                    "explanation": f"AI detection skipped gracefully: {ai_exc}",
                    "model_used": "fallback-safe",
                }
        else:
            ai_result = {
                "ai_probability": 0.0,
                "human_probability": 100.0,
                "verdict": "Insufficient Text (< 10 chars)",
                "burstiness_std_dev": 0.0,
                "ai_transition_markers": 0,
                "lexical_diversity": 0.0,
                "explanation": "Provide at least 10 characters for reliable AI burstiness scoring.",
                "model_used": "stylometric",
            }

    return {
        "primary_file": primary_label,
        "compare_file": compare_label,
        "overall_similarity": overall_score,
        "cosine_similarity": round(cosine_score * 100, 1),
        "sentence_match_percentage": round(sentence_score * 100, 1),
        "total_sentences": len(primary_sents),
        "matched_sentences_count": matched_count,
        "word_count": len(cleaned_primary.split()),
        "matches": sorted(matches, key=lambda x: x["similarity"], reverse=True),
        "checked_at": datetime.now().strftime("%d %b %Y, %I:%M %p"),
        "scan_mode": scan_mode,
        "exclude_quotes": exclude_quotes,
        "exclude_bibliography": exclude_bibliography,
        "fingerprint": fingerprint,
        "fingerprint_matches": fingerprint_matches,
        "excluded_urls": exclude_domains,
        "rule_stats": rule_stats,
        "ai_detection": ai_result,
        "scanned_text": cleaned_primary[:15000],
    }


class GrammarRequest(BaseModel):
    text: str = Field(..., min_length=1, description="Text to proofread for grammar and spelling")


_COMMON_TYPOS: dict[str, tuple[str, str]] = {
    "teh": ("the", "Common letter transposition typo."),
    "recieve": ("receive", "Spelling rule: 'i' before 'e' except after 'c'."),
    "recieved": ("received", "Spelling rule: 'i' before 'e' except after 'c'."),
    "seperate": ("separate", "Spelling correction: 'separate' uses 'a' after 'p'."),
    "seperated": ("separated", "Spelling correction: 'separated' uses 'a' after 'p'."),
    "occured": ("occurred", "Double the 'r' before '-ed' in 'occurred'."),
    "occuring": ("occurring", "Double the 'r' before '-ing' in 'occurring'."),
    "definately": ("definitely", "Spelling correction: derived from 'finite'."),
    "untill": ("until", "'Until' uses a single 'l'."),
    "accomodate": ("accommodate", "'Accommodate' takes double 'c' and double 'm'."),
    "wich": ("which", "Spelling correction: add 'h' in 'which'."),
    "becuase": ("because", "Spelling correction: swap 'u' and 'a' in 'because'."),
    "thier": ("their", "Spelling correction: 'their' places 'e' before 'i'."),
    "alot": ("a lot", "'A lot' is written as two separate words."),
    "enviroment": ("environment", "Include 'n' before 'm' in 'environment'."),
    "goverment": ("government", "Include 'n' after 'r' in 'government'."),
    "independant": ("independent", "Use '-ent' rather than '-ant' in 'independent'."),
    "refered": ("referred", "Double the 'r' in 'referred'."),
    "reasearch": ("research", "Spelling correction: remove extra 'a' in 'research'."),
    "anaylsis": ("analysis", "Spelling correction: 'analysis' places 'ly' before 'sis'."),
}


def _fallback_grammar_check(text: str) -> dict[str, Any]:
    corrected = text
    issues: list[dict[str, str]] = []

    # 1. Typos
    for typo, (fix, explanation) in _COMMON_TYPOS.items():
        pat = re.compile(rf"\b{re.escape(typo)}\b", re.I)
        for m in pat.finditer(corrected):
            orig = m.group(0)
            rep = fix.capitalize() if orig[0].isupper() else fix
            issues.append(
                {
                    "original": orig,
                    "suggestion": rep,
                    "type": "Spelling",
                    "explanation": explanation,
                }
            )
        corrected = pat.sub(
            lambda m, r=fix: r.capitalize() if m.group(0)[0].isupper() else r,
            corrected,
        )

    # 2. Repeated consecutive words ("the the")
    dup_pat = re.compile(r"\b(\w+)\s+\1\b", re.I)
    for m in dup_pat.finditer(corrected):
        issues.append(
            {
                "original": m.group(0),
                "suggestion": m.group(1),
                "type": "Grammar",
                "explanation": f"Removed accidental repeated word '{m.group(1)}'.",
            }
        )
    corrected = dup_pat.sub(r"\1", corrected)

    # 3. Standalone lowercase pronoun 'i'
    i_pat = re.compile(r"(?<=[\s(\n])i(?=[’'\s,.;:!?])|^i(?=[’'\s,.;:!?])")
    if i_pat.search(corrected):
        issues.append(
            {
                "original": "i",
                "suggestion": "I",
                "type": "Grammar",
                "explanation": "Capitalize the first-person pronoun 'I'.",
            }
        )
        corrected = i_pat.sub("I", corrected)

    # 4. Double spaces or missing space after sentence punctuation
    if re.search(r"[ \t]{2,}", corrected):
        issues.append(
            {
                "original": "extra spaces",
                "suggestion": "single space",
                "type": "Formatting",
                "explanation": "Normalized extra inline spaces to single spaces.",
            }
        )
        corrected = re.sub(r"[ \t]{2,}", " ", corrected)

    # 5. Lowercase letter at start of text
    if corrected and corrected[0].islower():
        first = corrected[0]
        issues.append(
            {
                "original": first,
                "suggestion": first.upper(),
                "type": "Punctuation",
                "explanation": "Capitalize the first letter of the sentence.",
            }
        )
        corrected = first.upper() + corrected[1:]

    return {
        "original_text": text,
        "corrected_text": corrected,
        "issue_count": len(issues),
        "issues": issues,
        "model_used": "grammar-fallback",
    }


@router.post("/grammar")
async def check_grammar(payload: GrammarRequest):
    try:
        clean_text = (payload.text or "").strip()
        if len(clean_text) < 3:
            raise HTTPException(
                status_code=400, detail="Please enter at least 3 characters to check grammar."
            )

        from routers.academic_pipeline import GEMINI_MODEL, _call_gemini_json

        prompt = (
            "You are a meticulous academic copyeditor. Proofread the text below for spelling, grammar, "
            "punctuation, and clarity issues while preserving the author's voice.\n"
            "Return strict JSON with exact keys:\n"
            "- \"corrected_text\": full corrected version of the passage\n"
            "- \"issues\": array of objects, each having keys \"original\", \"suggestion\", "
            "\"type\" (\"Spelling\" | \"Grammar\" | \"Punctuation\" | \"Style\"), and \"explanation\".\n\n"
            f"Text:\n{clean_text[:12000]}"
        )

        ai_data = await _call_gemini_json(prompt, temperature=0.15)
        if ai_data and isinstance(ai_data.get("corrected_text"), str) and ai_data["corrected_text"].strip():
            raw_issues = ai_data.get("issues") if isinstance(ai_data.get("issues"), list) else []
            normalized_issues: list[dict[str, str]] = []
            for item in raw_issues[:25]:
                if not isinstance(item, dict):
                    continue
                normalized_issues.append(
                    {
                        "original": str(item.get("original") or "").strip(),
                        "suggestion": str(item.get("suggestion") or "").strip(),
                        "type": str(item.get("type") or "Grammar").strip(),
                        "explanation": str(item.get("explanation") or "").strip(),
                    }
                )
            corrected_str = ai_data["corrected_text"].strip()
            return {
                "original_text": clean_text,
                "corrected_text": corrected_str,
                "issue_count": len(normalized_issues),
                "issues": normalized_issues,
                "model_used": GEMINI_MODEL,
            }

        return _fallback_grammar_check(clean_text)
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e)) from e


class MatchItem(BaseModel):
    primary_sentence: str
    matched_sentence: str
    similarity: float
    type: str


class ReportPayload(BaseModel):
    primary_file: str
    compare_file: str
    overall_similarity: float
    cosine_similarity: float
    sentence_match_percentage: float
    total_sentences: int
    matched_sentences_count: int
    word_count: int
    matches: List[MatchItem]
    checked_at: str


@router.post("/report")
async def generate_pdf_report(payload: ReportPayload):
    buffer = io.BytesIO()
    doc = SimpleDocTemplate(
        buffer, pagesize=A4, rightMargin=40, leftMargin=40, topMargin=40, bottomMargin=40
    )
    styles = getSampleStyleSheet()
    elements = []

    # Header
    title_style = ParagraphStyle(
        "TitleStyle",
        parent=styles["Heading1"],
        fontSize=20,
        textColor=colors.HexColor("#1E1B4B"),
        spaceAfter=6,
    )
    sub_style = ParagraphStyle(
        "SubStyle",
        parent=styles["Normal"],
        fontSize=10,
        textColor=colors.HexColor("#64748B"),
        spaceAfter=16,
    )
    elements.append(Paragraph("OmniDoc AI - Plagiarism Analysis Report", title_style))
    elements.append(Paragraph(f"Generated on: {html.escape(payload.checked_at)}", sub_style))

    # Summary Table
    score_color = (
        colors.HexColor("#DC2626")
        if payload.overall_similarity >= 40
        else colors.HexColor("#D97706")
        if payload.overall_similarity >= 20
        else colors.HexColor("#16A34A")
    )

    summary_data = [
        ["Primary Document", payload.primary_file],
        ["Compared Against", payload.compare_file],
        ["Overall Similarity", f"{payload.overall_similarity}%"],
        ["Lexical (TF-IDF) Score", f"{payload.cosine_similarity}%"],
        ["Matched Sentences", f"{payload.matched_sentences_count} / {payload.total_sentences}"],
        ["Total Word Count", str(payload.word_count)],
    ]

    table = Table(summary_data, colWidths=[170, 340])
    table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (0, -1), colors.HexColor("#EEF2FF")),
                ("TEXTCOLOR", (0, 0), (0, -1), colors.HexColor("#312E81")),
                ("TEXTCOLOR", (1, 2), (1, 2), score_color),
                ("FONTNAME", (0, 0), (0, -1), "Helvetica-Bold"),
                ("FONTNAME", (1, 2), (1, 2), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, -1), 10),
                ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#CBD5E1")),
                ("PADDING", (0, 0), (-1, -1), 8),
            ]
        )
    )
    elements.append(table)
    elements.append(Spacer(1, 20))

    # Matched Passages
    elements.append(Paragraph("Highlighted Matched Passages", styles["Heading2"]))
    elements.append(Spacer(1, 8))

    if not payload.matches:
        elements.append(
            Paragraph("No significant matching passages were detected.", styles["Normal"])
        )
    else:
        for idx, m in enumerate(payload.matches[:25], start=1):
            badge_color = "#FEE2E2" if m.type == "Exact" else "#FEF3C7"
            match_box = Table(
                [
                    [
                        Paragraph(
                            f"<b>#{idx} [{html.escape(m.type)} Match — {m.similarity}%]</b><br/>"
                            f"<b>Primary:</b> {html.escape(m.primary_sentence)}<br/>"
                            f"<b>Source:</b> {html.escape(m.matched_sentence)}",
                            styles["Normal"],
                        )
                    ]
                ],
                colWidths=[510],
            )
            match_box.setStyle(
                TableStyle(
                    [
                        ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor(badge_color)),
                        ("BOX", (0, 0), (-1, -1), 0.5, colors.HexColor("#E2E8F0")),
                        ("PADDING", (0, 0), (-1, -1), 8),
                    ]
                )
            )
            elements.append(match_box)
            elements.append(Spacer(1, 8))

    doc.build(elements)
    buffer.seek(0)

    return StreamingResponse(
        buffer,
        media_type="application/pdf",
        headers={
            "Content-Disposition": "attachment; filename=plagiarism_report.pdf"
        },
    )
