from ..extract import ExtractContext
from ..manifest import Manifest

def run_pipeline(extractor: str, ctx: ExtractContext) -> tuple[Manifest, dict]:
    if extractor == "docling":
        from . import docling_pipeline as p
        return p.run(ctx)
    if extractor == "tika":
        from . import tika_pipeline as p
        return p.run(ctx)
    if extractor == "whisper":
        from . import whisper_pipeline as p
        return p.run(ctx)
    if extractor == "ffmpeg-whisper":
        from . import ffmpeg_whisper_pipeline as p
        return p.run(ctx)
    if extractor == "archive":
        from . import archive_pipeline as p
        return p.run(ctx)
    if extractor == "native-text":
        from . import native_pipeline as p
        return p.run(ctx)
    if extractor == "identity":
        from . import identity_pipeline as p
        return p.run(ctx)
    raise NotImplementedError(f"unknown extractor: {extractor}")
