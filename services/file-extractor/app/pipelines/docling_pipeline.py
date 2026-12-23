"""Docling-based extraction for modern Office + PDFs.

Outputs:
  main.md — structured markdown with tables preserved
  structured.json — full DoclingDocument JSON
  figures/fig-NNN.png — every embedded figure (page render, chart, image)
"""
import os
import json
import io
import logging
import threading
from typing import Iterable
from PIL import Image

from docling.document_converter import DocumentConverter, PdfFormatOption
from docling.datamodel.base_models import InputFormat
from docling.datamodel.pipeline_options import PdfPipelineOptions, TesseractCliOcrOptions
from docling_core.types.doc import DoclingDocument

from langdetect import detect, detect_langs

from ..manifest import Manifest, Figure, strip_nul
from ..r2 import upload_bytes
from ..bundle import main_md_key, structured_json_key, figure_key
from ..extract import ExtractContext
from ..cancellation import is_cancelled, Cancelled
from ..output_options import should_write_rich_artifacts

log = logging.getLogger("file-extractor.docling")

def _make_converter(cfg) -> DocumentConverter:
    # Docling 2.x requires options wrapped in PdfFormatOption (so the converter
    # can pick the right backend); plain PdfPipelineOptions instances no longer
    # carry a `backend` attribute and crash with AttributeError.
    pdf_opts = PdfPipelineOptions()
    pdf_opts.do_ocr = True
    pdf_opts.do_table_structure = True
    pdf_opts.ocr_options = TesseractCliOcrOptions(lang=cfg.ocr_languages.split("+"))
    return DocumentConverter(
        format_options={InputFormat.PDF: PdfFormatOption(pipeline_options=pdf_opts)}
    )

# The converter loads Docling's layout, table-structure, and OCR models into
# RAM. Rebuilding it per request reloaded those models every time, and
# PyTorch's allocator never hands that memory back to the OS — so RSS ratcheted
# upward with every document (it reached ~9 GB in production before this).
# Build it once and reuse it. _CONVERT_LOCK serializes conversions because a
# single DocumentConverter is not safe to run concurrently, and serializing
# also stops two heavy extractions from spiking memory at the same moment.
_CONVERTER_INIT_LOCK = threading.Lock()
_CONVERT_LOCK = threading.Lock()
_converter: DocumentConverter | None = None


def _get_converter(cfg) -> DocumentConverter:
    global _converter
    with _CONVERTER_INIT_LOCK:
        if _converter is None:
            log.info("building docling converter (ocr=%s)", cfg.ocr_languages)
            _converter = _make_converter(cfg)
    return _converter


MAX_DOCLING_PAGES = int(os.environ.get("DOCLING_MAX_PAGES", "80"))


def _too_many_pages(path: str, mime_type: str | None) -> bool:
    if mime_type != "application/pdf":
        return False
    try:
        import pypdfium2
        pdf = pypdfium2.PdfDocument(path)
        try:
            return len(pdf) > MAX_DOCLING_PAGES
        finally:
            pdf.close()
    except Exception as e:  # noqa: BLE001 - an unreadable PDF is left for Docling/Tika to report
        log.warning("pdf page count failed: %s", e)
        return False


def run(ctx: ExtractContext) -> tuple[Manifest, dict]:
    local = os.path.join(ctx.work_dir, "input")
    ctx.s3.download_file(ctx.cfg.r2_bucket, ctx.storage_key, local)

    if is_cancelled(ctx.cfg, ctx.job_id):
        raise Cancelled()

    if _too_many_pages(local, ctx.mime_type):
        log.info("pdf over %s pages, using tika to stay within memory", MAX_DOCLING_PAGES)
        from . import tika_pipeline
        return tika_pipeline.run(ctx)

    conv = _get_converter(ctx.cfg)
    try:
        with _CONVERT_LOCK:
            result = conv.convert(local)
    except RuntimeError as e:
        # Docling raises ConversionError (a RuntimeError) for malformed or unsupported
        # input; Tika is more permissive, so every conversion failure falls back to it.
        if is_cancelled(ctx.cfg, ctx.job_id):
            raise Cancelled()
        log.warning("docling failed, falling back to tika: %s", e)
        from . import tika_pipeline
        return tika_pipeline.run(ctx)
    if is_cancelled(ctx.cfg, ctx.job_id):
        raise Cancelled()

    doc: DoclingDocument = result.document
    md = strip_nul(doc.export_to_markdown()) or ""
    rich = should_write_rich_artifacts(ctx.options)
    structured = doc.export_to_dict() if rich else None

    upload_bytes(ctx.s3, ctx.cfg.r2_bucket, main_md_key(ctx.attachment_id),
                 md.encode("utf-8"), "text/markdown; charset=utf-8")
    if rich:
        upload_bytes(ctx.s3, ctx.cfg.r2_bucket, structured_json_key(ctx.attachment_id),
                     json.dumps(structured, ensure_ascii=False, indent=None).encode("utf-8"),
                     "application/json")

    figures: list[Figure] = []
    if rich:
        for idx, pic in enumerate(_iter_pictures(doc), start=1):
            if is_cancelled(ctx.cfg, ctx.job_id):
                raise Cancelled()
            fig_id = f"fig-{idx:03d}"
            png_bytes = _picture_to_png(pic)
            if png_bytes is None:
                continue
            rel_path = f"figures/{fig_id}.png"
            upload_bytes(ctx.s3, ctx.cfg.r2_bucket, figure_key(ctx.attachment_id, fig_id),
                         png_bytes, "image/png")
            figures.append(Figure(
                id=fig_id, path=rel_path,
                page=_safe_int(pic, ("page_no", "page")),
                caption=strip_nul(_safe_str(pic, ("caption_text",))),
                ocr_text=None,
            ))

    # Language detection from the markdown body
    lang, conf = _detect_lang(md)

    headings = strip_nul(_collect_headings(doc))
    summary = strip_nul(md[:2000].strip())
    manifest = Manifest(
        main="main.md",
        structured="structured.json" if rich else None,
        figures=figures,
        main_heading_text=headings,
        summary=summary,
    )
    return manifest, {
        "extractorVer": _docling_version(),
        "pages": _page_count(doc),
        "wordCount": len(md.split()),
        "detectedLang": lang,
        "detectedLangConf": conf,
    }

def _safe_int(obj, names: tuple[str, ...]) -> int | None:
    # Docling 2.x exposes some fields as methods (e.g. caption_text(doc)) and
    # some as ints/properties. Anything that comes back callable can't be
    # serialized into the manifest — Pydantic blows up at JSON time.
    for n in names:
        v = getattr(obj, n, None)
        if v is None or callable(v):
            continue
        try:
            return int(v)
        except (TypeError, ValueError):
            continue
    return None

def _safe_str(obj, names: tuple[str, ...]) -> str | None:
    for n in names:
        v = getattr(obj, n, None)
        if v is None or callable(v):
            continue
        s = str(v).strip()
        if s:
            return s
    return None

def _iter_pictures(doc: DoclingDocument) -> Iterable:
    for pic in getattr(doc, "pictures", []) or []:
        yield pic

def _picture_to_png(pic) -> bytes | None:
    img = getattr(pic, "image", None)
    if img is None:
        return None
    try:
        # Docling pictures expose a PIL.Image via .image.pil_image
        pil = getattr(img, "pil_image", None)
        if pil is None and hasattr(img, "image"):
            pil = img.image
        if pil is None:
            return None
        buf = io.BytesIO()
        pil.save(buf, format="PNG", optimize=True)
        return buf.getvalue()
    except (OSError, ValueError, AttributeError) as e:
        log.warning("figure failed: %s", e)
        return None

def _collect_headings(doc: DoclingDocument) -> str:
    parts: list[str] = []
    for item in getattr(doc, "texts", []) or []:
        label = getattr(item, "label", None)
        if label and ("title" in str(label).lower() or "section_header" in str(label).lower()):
            text = _safe_str(item, ("text",))
            if text:
                parts.append(text)
    return " | ".join(parts[:50])

def _page_count(doc: DoclingDocument) -> int | None:
    pages = getattr(doc, "pages", None)
    if pages is None:
        return None
    try:
        return len(pages)
    except TypeError:
        return None

def _detect_lang(text: str) -> tuple[str | None, float | None]:
    sample = text[:4000].strip()
    if len(sample) < 30:
        return None, None
    try:
        scored = detect_langs(sample)
        if not scored:
            return None, None
        top = scored[0]
        return str(top.lang), float(top.prob)
    except (ValueError, LookupError):
        return None, None

def _docling_version() -> str:
    try:
        import docling
        return getattr(docling, "__version__", "unknown")
    except ImportError:
        return "unknown"
