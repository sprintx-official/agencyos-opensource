import os
import tempfile
import logging
from dataclasses import dataclass
from fastapi import APIRouter, Header, HTTPException
from pydantic import BaseModel, Field
from .config import Config
from .r2 import make_s3_client
from .manifest import Manifest, manifest_to_jsonable
from .cancellation import Cancelled, clear as clear_cancellation

log = logging.getLogger("file-extractor.extract")
router = APIRouter()

class ExtractRequest(BaseModel):
    attachment_id: str = Field(alias="attachmentId")
    storage_key: str = Field(alias="storageKey")
    mime_type: str = Field(alias="mimeType")
    job_id: str = Field(alias="jobId")
    options: dict = Field(default_factory=dict)
    class Config:
        populate_by_name = True

class ExtractResponse(BaseModel):
    extractor: str
    extractor_ver: str
    pages: int | None = None
    duration_sec: int | None = None
    word_count: int | None = None
    detected_lang: str | None = None
    detected_lang_conf: float | None = None
    manifest: dict
    bundle_root: str

@dataclass
class ExtractContext:
    attachment_id: str
    storage_key: str
    mime_type: str
    job_id: str
    options: dict
    work_dir: str
    s3: object
    cfg: Config

def route_for(mime: str) -> str:
    """Returns a stable extractor name for the given mime type."""
    m = mime.lower()
    if m in (
        "application/pdf",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "application/vnd.openxmlformats-officedocument.presentationml.presentation",
        "text/html",
    ):
        return "docling"
    if m in (
        "application/msword",
        "application/vnd.ms-excel",
        "application/vnd.ms-powerpoint",
        "application/rtf",
        "message/rfc822",
        "application/vnd.ms-outlook",
        "application/epub+zip",
    ) or m.startswith("application/vnd.oasis.opendocument."):
        return "tika"
    if m.startswith("audio/"):
        return "whisper"
    if m.startswith("video/"):
        return "ffmpeg-whisper"
    if m in ("application/zip", "application/gzip", "application/x-tar"):
        return "archive"
    if m.startswith("text/") or m in (
        "application/json", "application/xml", "application/yaml", "image/svg+xml",
    ):
        return "native-text"
    if m.startswith("image/"):
        return "identity"
    return "identity"  # falls through to UNSUPPORTED status

@router.post("/extract", response_model=ExtractResponse)
def extract(req: ExtractRequest, x_extractor_secret: str | None = Header(default=None)):
    from .main import require_auth, config  # avoid circular at import-time
    require_auth(x_extractor_secret)

    extractor = route_for(req.mime_type)
    log.info(
        "extract start",
        extra={"attachment_id": req.attachment_id, "mime": req.mime_type, "extractor": extractor},
    )

    # Clear any stale cancel flag from a prior run sharing the same deterministic jobId.
    # Without this, retry/reextract after a cancel would immediately bail again.
    clear_cancellation(config, req.job_id)

    work = tempfile.mkdtemp(prefix=f"x-{req.job_id[:8]}-", dir=config.work_dir)
    s3 = make_s3_client(config)
    ctx = ExtractContext(
        attachment_id=req.attachment_id,
        storage_key=req.storage_key,
        mime_type=req.mime_type,
        job_id=req.job_id,
        options=req.options,
        work_dir=work,
        s3=s3,
        cfg=config,
    )

    try:
        from .pipelines import run_pipeline
        manifest, meta = run_pipeline(extractor, ctx)
    except Cancelled:
        raise HTTPException(status_code=499, detail="cancelled")
    except NotImplementedError as e:
        raise HTTPException(status_code=501, detail=str(e))
    except Exception as e:
        log.exception("extract failed", extra={"attachment_id": req.attachment_id})
        raise HTTPException(status_code=500, detail=f"extractor_crashed: {e}")

    return ExtractResponse(
        extractor=extractor,
        extractor_ver=meta.get("extractorVer", "unknown"),
        pages=meta.get("pages"),
        duration_sec=meta.get("durationSec"),
        word_count=meta.get("wordCount"),
        detected_lang=meta.get("detectedLang"),
        detected_lang_conf=meta.get("detectedLangConf"),
        manifest=manifest_to_jsonable(manifest),
        bundle_root=f"extractions/{req.attachment_id}/",
    )
