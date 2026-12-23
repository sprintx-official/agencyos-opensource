"""Tika-based extraction for legacy and email formats."""
import os
import logging
import httpx
from langdetect import detect_langs

from ..manifest import Manifest, strip_nul
from ..r2 import upload_bytes
from ..bundle import main_md_key
from ..extract import ExtractContext
from ..cancellation import is_cancelled, Cancelled
from ..tika_runner import ensure_started

log = logging.getLogger("file-extractor.tika")

def run(ctx: ExtractContext) -> tuple[Manifest, dict]:
    port = ensure_started()
    local = os.path.join(ctx.work_dir, "input")
    ctx.s3.download_file(ctx.cfg.r2_bucket, ctx.storage_key, local)

    if is_cancelled(ctx.cfg, ctx.job_id):
        raise Cancelled()

    with open(local, "rb") as f:
        body = f.read()

    headers = {
        "Content-Type": ctx.mime_type or "application/octet-stream",
        "Accept": "text/plain",
    }
    with httpx.Client(timeout=600) as client:
        r = client.put(f"http://127.0.0.1:{port}/tika", content=body, headers=headers)
    if r.status_code >= 400:
        raise RuntimeError(f"tika returned {r.status_code}: {r.text[:200]}")

    text = strip_nul(r.text) or ""
    md = _to_markdown(text)
    upload_bytes(ctx.s3, ctx.cfg.r2_bucket, main_md_key(ctx.attachment_id),
                 md.encode("utf-8"), "text/markdown; charset=utf-8")

    lang, conf = _detect_lang(text)
    summary = strip_nul(md[:2000].strip())
    manifest = Manifest(
        main="main.md",
        summary=summary,
        main_heading_text=strip_nul(_first_lines(text)),
    )
    return manifest, {
        "extractorVer": "tika-3",
        "wordCount": len(text.split()),
        "detectedLang": lang,
        "detectedLangConf": conf,
    }

def _to_markdown(text: str) -> str:
    # Tika returns flat text. Wrap with a fence for verbatim preservation.
    return text.strip() + "\n"

def _first_lines(text: str, n: int = 20) -> str:
    return " | ".join(line.strip() for line in text.splitlines()[:n] if line.strip())[:1000]

def _detect_lang(text: str) -> tuple[str | None, float | None]:
    sample = text[:4000].strip()
    if len(sample) < 30:
        return None, None
    try:
        scored = detect_langs(sample)
        if not scored:
            return None, None
        return str(scored[0].lang), float(scored[0].prob)
    except (ValueError, LookupError):
        return None, None
