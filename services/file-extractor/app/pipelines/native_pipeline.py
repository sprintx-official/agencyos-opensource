"""Passthrough for already-text formats: text/*, JSON, XML, YAML, SVG."""
import os
from ..manifest import Manifest, strip_nul
from ..r2 import upload_bytes
from ..bundle import main_md_key
from ..extract import ExtractContext

def run(ctx: ExtractContext) -> tuple[Manifest, dict]:
    local = os.path.join(ctx.work_dir, "input")
    ctx.s3.download_file(ctx.cfg.r2_bucket, ctx.storage_key, local)
    with open(local, "rb") as f:
        raw = f.read()
    text = strip_nul(raw.decode("utf-8", errors="replace")) or ""

    # Wrap as markdown so the surface is uniform.
    md = f"```\n{text}\n```\n" if not _looks_like_markdown(ctx.mime_type) else text
    upload_bytes(ctx.s3, ctx.cfg.r2_bucket, main_md_key(ctx.attachment_id),
                 md.encode("utf-8"), "text/markdown; charset=utf-8")

    word_count = len(text.split())
    summary = strip_nul(text[:2000])
    manifest = Manifest(main="main.md", summary=summary)
    return manifest, {
        "extractorVer": "native-1",
        "wordCount": word_count,
        "detectedLang": None,
    }

def _looks_like_markdown(mime: str) -> bool:
    return mime in ("text/markdown", "text/x-markdown")
