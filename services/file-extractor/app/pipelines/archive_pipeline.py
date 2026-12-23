"""ZIP/TAR archive listing. The sidecar lists entries and uploads each entry's
bytes to a per-attachment work area in R2, returning a manifest the API can
walk. The API creates child Attachments and enqueues extraction per entry."""
import os
import shutil
import zipfile
import tarfile
import logging

from ..manifest import Manifest, Entry
from ..r2 import upload_file
from ..bundle import key_for
from ..extract import ExtractContext
from ..cancellation import is_cancelled, Cancelled

log = logging.getLogger("file-extractor.archive")

MAX_ENTRIES = 500
MAX_DEPTH = 5

def run(ctx: ExtractContext) -> tuple[Manifest, dict]:
    local = os.path.join(ctx.work_dir, "input")
    ctx.s3.download_file(ctx.cfg.r2_bucket, ctx.storage_key, local)
    if is_cancelled(ctx.cfg, ctx.job_id):
        raise Cancelled()

    extract_dir = os.path.join(ctx.work_dir, "archive")
    os.makedirs(extract_dir, exist_ok=True)

    if zipfile.is_zipfile(local):
        entries = _extract_zip(local, extract_dir)
    elif tarfile.is_tarfile(local):
        entries = _extract_tar(local, extract_dir)
    else:
        raise RuntimeError(f"unsupported archive: {ctx.mime_type}")

    if len(entries) > MAX_ENTRIES:
        entries = entries[:MAX_ENTRIES]

    # Stage each entry under raw-entries/<index>/<filename> in R2. The synthetic
    # id is replaced by the API worker when it creates real child Attachments.
    entry_records: list[Entry] = []
    for idx, (rel_name, local_path, mime) in enumerate(entries, start=1):
        if is_cancelled(ctx.cfg, ctx.job_id):
            raise Cancelled()
        synthetic_id = f"entry-{idx:04d}"
        target_key = key_for(ctx.attachment_id, f"raw-entries/{synthetic_id}/{rel_name}")
        upload_file(ctx.s3, ctx.cfg.r2_bucket, target_key, local_path, mime)
        entry_records.append(Entry(
            child_attachment_id=synthetic_id,
            file_name=rel_name,
            mime_type=mime,
            byte_size=os.path.getsize(local_path),
            storage_key=target_key,
        ))

    manifest = Manifest(
        entries=entry_records,
        summary=f"Archive with {len(entry_records)} entries",
        main_heading_text=f"{len(entry_records)} entries",
    )
    return manifest, {
        "extractorVer": "archive-1",
        "wordCount": 0,
        "detectedLang": None,
    }

def _is_macos_metadata(name: str) -> bool:
    # macOS adds __MACOSX/ + per-file ._<name> resource forks when zipping. They
    # contain HFS extended attributes — binary garbage to anyone outside Finder
    # — and always crash the native-text pipeline on NUL bytes. Filter at source.
    parts = name.replace("\\", "/").split("/")
    return any(p == "__MACOSX" or p.startswith("._") for p in parts if p)

def _safe_join(dest: str, name: str) -> str | None:
    # Reject zip-slip: absolute paths, parent traversal, or anything resolving outside dest.
    if not name or name.startswith(("/", "\\")) or ".." in name.replace("\\", "/").split("/"):
        return None
    # Count depth using the original archive entry name so symlink trickery can't bypass it.
    if name.replace("\\", "/").count("/") >= MAX_DEPTH:
        log.warning("archive entry exceeds max depth (%d): %s", MAX_DEPTH, name)
        return None
    target = os.path.realpath(os.path.join(dest, name))
    root = os.path.realpath(dest) + os.sep
    if not target.startswith(root):
        return None
    return target

def _extract_zip(path: str, dest: str) -> list[tuple[str, str, str]]:
    out: list[tuple[str, str, str]] = []
    with zipfile.ZipFile(path) as zf:
        for info in zf.infolist():
            if info.is_dir():
                continue
            if _is_macos_metadata(info.filename):
                continue
            target = _safe_join(dest, info.filename)
            if target is None:
                log.warning("zip entry skipped (unsafe path): %s", info.filename)
                continue
            os.makedirs(os.path.dirname(target), exist_ok=True)
            with zf.open(info) as src, open(target, "wb") as dst:
                shutil.copyfileobj(src, dst, length=1 << 20)
            out.append((info.filename, target, _guess_mime(info.filename)))
    return out

def _extract_tar(path: str, dest: str) -> list[tuple[str, str, str]]:
    out: list[tuple[str, str, str]] = []
    with tarfile.open(path) as tf:
        # Python 3.12 default; explicit assignment guards against future versions changing it.
        tf.extraction_filter = tarfile.data_filter
        for member in tf.getmembers():
            if not member.isfile():
                continue
            if _is_macos_metadata(member.name):
                continue
            target = _safe_join(dest, member.name)
            if target is None:
                log.warning("tar entry skipped (unsafe path): %s", member.name)
                continue
            os.makedirs(os.path.dirname(target), exist_ok=True)
            extracted = tf.extractfile(member)
            if extracted is None:
                continue
            with open(target, "wb") as dst:
                shutil.copyfileobj(extracted, dst, length=1 << 20)
            out.append((member.name, target, _guess_mime(member.name)))
    return out

def _guess_mime(filename: str) -> str:
    import mimetypes
    return mimetypes.guess_type(filename)[0] or "application/octet-stream"
