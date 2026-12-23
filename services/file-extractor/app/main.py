import logging
from fastapi import FastAPI, HTTPException
from .config import load_config

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s — %(message)s")
log = logging.getLogger("file-extractor")

config = load_config()
app = FastAPI(title="AgencyOS File Extractor", version="0.1.0")

def require_auth(x_extractor_secret: str | None) -> None:
    if x_extractor_secret != config.extractor_shared_secret:
        raise HTTPException(status_code=401, detail="invalid shared secret")

@app.get("/health")
def health():
    return {"ok": True, "version": "0.1.0"}

@app.get("/version")
def version():
    return {
        "extractorVersion": "0.1.0",
        "doclingVersion": "2.5.x",
        "tikaVersion": "3.0.0",
        "whisperModel": config.whisper_model,
        "ocrLanguages": config.ocr_languages,
    }

from .extract import router as extract_router
from .cancel import router as cancel_router
app.include_router(extract_router)
app.include_router(cancel_router)
