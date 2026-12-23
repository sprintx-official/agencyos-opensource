"""For images and unsupported binaries: don't extract. Manifest just points
to the original. AI uses MCP image blocks for images via the API layer."""
from ..manifest import Manifest
from ..extract import ExtractContext

def run(ctx: ExtractContext) -> tuple[Manifest, dict]:
    is_image = ctx.mime_type.startswith("image/")
    manifest = Manifest(
        main=None,
        summary=f"({ctx.mime_type})" if not is_image else "(image)",
    )
    return manifest, {
        "extractorVer": "identity-1",
        "wordCount": 0,
        "detectedLang": None,
    }
