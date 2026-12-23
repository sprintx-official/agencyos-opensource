"""File-based cancellation flag. The API writes a flag file; the worker
checks it periodically and bails cleanly. Avoids an in-memory store that
wouldn't survive restarts."""
import os
from .config import Config

def flag_path(cfg: Config, job_id: str) -> str:
    safe = job_id.replace("/", "_")
    return os.path.join(cfg.work_dir, f"cancel-{safe}.flag")

def mark_cancelled(cfg: Config, job_id: str) -> None:
    os.makedirs(cfg.work_dir, exist_ok=True)
    with open(flag_path(cfg, job_id), "w") as f:
        f.write("cancelled")

def is_cancelled(cfg: Config, job_id: str) -> bool:
    return os.path.exists(flag_path(cfg, job_id))

def clear(cfg: Config, job_id: str) -> None:
    p = flag_path(cfg, job_id)
    if os.path.exists(p):
        os.unlink(p)

class Cancelled(Exception):
    """Raised inside pipelines when the cancellation flag is set."""
