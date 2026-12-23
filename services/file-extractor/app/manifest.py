from dataclasses import dataclass, field, asdict
from typing import Optional


def strip_nul(s: str | None) -> str | None:
    """Postgres text columns reject NUL (\\x00). Strip at source."""
    if s is None:
        return None
    return s.replace("\x00", "")

@dataclass
class Figure:
    id: str
    path: str
    page: Optional[int] = None
    caption: Optional[str] = None
    ocr_text: Optional[str] = None

@dataclass
class Frame:
    timestamp_sec: int
    path: str

@dataclass
class Entry:
    child_attachment_id: str
    file_name: str
    mime_type: str
    byte_size: int = 0
    storage_key: str = ""  # absolute R2 key where the entry's bytes live

@dataclass
class Manifest:
    main: Optional[str] = None
    structured: Optional[str] = None
    transcript: Optional[str] = None
    figures: list[Figure] = field(default_factory=list)
    frames: list[Frame] = field(default_factory=list)
    entries: list[Entry] = field(default_factory=list)
    main_heading_text: Optional[str] = None
    summary: Optional[str] = None

def manifest_to_jsonable(m: Manifest) -> dict:
    d = asdict(m)
    # Camel-case for the API consumer
    return {
        "main": d["main"],
        "structured": d["structured"],
        "transcript": d["transcript"],
        "figures": [
            {"id": f["id"], "path": f["path"], "page": f["page"],
             "caption": f["caption"], "ocrText": f["ocr_text"]} for f in d["figures"]
        ],
        "frames": [{"timestampSec": f["timestamp_sec"], "path": f["path"]} for f in d["frames"]],
        "entries": [
            {
                "childAttachmentId": e["child_attachment_id"],
                "fileName": e["file_name"],
                "mimeType": e["mime_type"],
                "byteSize": e["byte_size"],
                "storageKey": e["storage_key"],
            }
            for e in d["entries"]
        ],
        "mainHeadingText": d["main_heading_text"],
        "summary": d["summary"],
    }
