"""faster-whisper transcription for audio files. Auto-detects language
and stores both detected language + confidence in the manifest."""
import os
import time
import logging

from ..manifest import Manifest, strip_nul
from ..r2 import upload_bytes
from ..bundle import transcript_md_key, main_md_key
from ..extract import ExtractContext
from ..cancellation import is_cancelled, Cancelled
from ..whisper_model import get_model, fmt_ts, transcription_deadline_seconds, iterate_with_deadline

log = logging.getLogger("file-extractor.whisper")


def run(ctx: ExtractContext) -> tuple[Manifest, dict]:
    local = os.path.join(ctx.work_dir, "input")
    ctx.s3.download_file(ctx.cfg.r2_bucket, ctx.storage_key, local)

    if is_cancelled(ctx.cfg, ctx.job_id):
        raise Cancelled()

    forced_lang = ctx.options.get("language")
    initial_prompt = ctx.options.get("initialPrompt")
    model = get_model(ctx.cfg.whisper_model, ctx.cfg.whisper_compute_type)

    segments_iter, info = model.transcribe(
        local,
        language=forced_lang,
        vad_filter=True,
        beam_size=5,
        initial_prompt=initial_prompt,
    )

    budget = transcription_deadline_seconds(info.duration)
    deadline = time.monotonic() + budget
    md_lines: list[str] = []
    word_count = 0
    for seg in iterate_with_deadline(segments_iter, deadline):
        if is_cancelled(ctx.cfg, ctx.job_id):
            raise Cancelled()
        ts = fmt_ts(seg.start)
        text = strip_nul(seg.text.strip()) or ""
        md_lines.append(f"[{ts}] {text}")
        word_count += len(text.split())

    transcript_md = strip_nul("\n".join(md_lines) + "\n") or ""
    upload_bytes(ctx.s3, ctx.cfg.r2_bucket, transcript_md_key(ctx.attachment_id),
                 transcript_md.encode("utf-8"), "text/markdown; charset=utf-8")
    upload_bytes(ctx.s3, ctx.cfg.r2_bucket, main_md_key(ctx.attachment_id),
                 transcript_md.encode("utf-8"), "text/markdown; charset=utf-8")

    summary = strip_nul(transcript_md[:2000])
    manifest = Manifest(
        main="main.md",
        transcript="transcript.md",
        summary=summary,
        main_heading_text=strip_nul((summary or "")[:200]),
    )
    return manifest, {
        "extractorVer": f"faster-whisper-{ctx.cfg.whisper_model}-{ctx.cfg.whisper_compute_type}",
        "durationSec": int(info.duration) if info.duration else None,
        "wordCount": word_count,
        "detectedLang": info.language,
        "detectedLangConf": float(info.language_probability) if info.language_probability else None,
    }
