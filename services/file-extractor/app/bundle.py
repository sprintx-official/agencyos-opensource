"""Bundle layout helpers: maps attachmentId → R2 keys for extracted artifacts."""

def bundle_root(attachment_id: str) -> str:
    return f"extractions/{attachment_id}/"

def key_for(attachment_id: str, relative: str) -> str:
    if relative.startswith("/"):
        relative = relative[1:]
    return f"{bundle_root(attachment_id)}{relative}"

def main_md_key(attachment_id: str) -> str:
    return key_for(attachment_id, "main.md")

def structured_json_key(attachment_id: str) -> str:
    return key_for(attachment_id, "structured.json")

def transcript_md_key(attachment_id: str) -> str:
    return key_for(attachment_id, "transcript.md")

def figure_key(attachment_id: str, figure_id: str, ext: str = "png") -> str:
    return key_for(attachment_id, f"figures/{figure_id}.{ext}")

def frame_key(attachment_id: str, ts_seconds: int, ext: str = "jpg") -> str:
    return key_for(attachment_id, f"frames/frame-{ts_seconds:06d}.{ext}")
