import os
from dataclasses import dataclass

@dataclass(frozen=True)
class Config:
    r2_endpoint: str
    r2_bucket: str
    r2_access_key: str
    r2_secret_key: str
    extractor_shared_secret: str
    whisper_model: str
    whisper_compute_type: str
    ocr_languages: str
    work_dir: str

def load_config() -> Config:
    def req(name: str) -> str:
        v = os.environ.get(name)
        if not v:
            raise RuntimeError(f"Missing required env var: {name}")
        return v
    return Config(
        r2_endpoint=req("R2_ENDPOINT"),
        r2_bucket=req("R2_BUCKET_NAME"),
        r2_access_key=req("R2_ACCESS_KEY_ID"),
        r2_secret_key=req("R2_SECRET_ACCESS_KEY"),
        extractor_shared_secret=req("EXTRACTOR_SHARED_SECRET"),
        whisper_model=os.environ.get("WHISPER_MODEL", "medium"),
        whisper_compute_type=os.environ.get("WHISPER_COMPUTE_TYPE", "int8"),
        ocr_languages=os.environ.get(
            "OCR_LANGUAGES",
            "eng+spa+por+fra+deu+ita+nld+chi_sim+chi_tra+jpn+kor+ara+rus+hin+vie+tha",
        ),
        work_dir=os.environ.get("EXTRACTOR_WORK_DIR", "/tmp/extractor"),
    )
