"""Shared Whisper model loader. Both audio and video pipelines use the same
model instance — loading it twice would double peak RAM (~4 GB for medium INT8)."""
import concurrent.futures
import threading
import time
import logging
from typing import Iterator, TypeVar
from faster_whisper import WhisperModel

log = logging.getLogger("file-extractor.whisper_model")

_MODEL_LOCK = threading.Lock()
_model: WhisperModel | None = None


def get_model(whisper_model: str, compute_type: str) -> WhisperModel:
    global _model
    with _MODEL_LOCK:
        if _model is None:
            log.info("loading whisper model %s (%s)", whisper_model, compute_type)
            _model = WhisperModel(whisper_model, device="cpu", compute_type=compute_type)
    return _model


def fmt_ts(t: float) -> str:
    """Format seconds as HH:MM:SS for transcript lines."""
    h = int(t // 3600)
    m = int((t % 3600) // 60)
    s = int(t % 60)
    return f"{h:02d}:{m:02d}:{s:02d}"


MIN_TRANSCRIBE_BUDGET_SEC = 600
MAX_TRANSCRIBE_BUDGET_SEC = 4 * 60 * 60


def transcription_deadline_seconds(duration_sec: float | None) -> float:
    """Wall-clock budget for one transcription run, scaled to audio length.

    faster-whisper decoding happens lazily as the segment generator is iterated,
    so nothing else bounds it on CPU — a stalled or pathologically slow decode
    would otherwise hang the job (and the UI) forever instead of failing cleanly.
    """
    if not duration_sec:
        return MIN_TRANSCRIBE_BUDGET_SEC
    return min(max(duration_sec * 6, MIN_TRANSCRIBE_BUDGET_SEC), MAX_TRANSCRIBE_BUDGET_SEC)


T = TypeVar("T")


def iterate_with_deadline(iterator: Iterator[T], deadline: float) -> Iterator[T]:
    """Yields from `iterator`, enforcing an absolute `time.monotonic()` deadline that
    also catches a stall *inside* a single item's decode, not just between yields.

    faster-whisper's decode runs synchronously inside each `next()` call, so a check
    placed between yielded segments never sees a stall mid-segment. Timing each
    individual `next()` from a worker thread does. Python has no safe way to kill a
    stuck thread, so on timeout we simply stop waiting and let the caller fail the
    job — the worker thread is abandoned (not joined), which costs one leaked thread
    per timeout rather than hanging the response.
    """
    executor = concurrent.futures.ThreadPoolExecutor(max_workers=1)
    try:
        while True:
            remaining = deadline - time.monotonic()
            if remaining <= 0:
                raise TimeoutError("transcription exceeded its time budget")
            future = executor.submit(next, iterator)
            try:
                yield future.result(timeout=remaining)
            except StopIteration:
                return
            except concurrent.futures.TimeoutError as exc:
                raise TimeoutError(
                    "transcription stalled mid-segment past its time budget"
                ) from exc
    finally:
        executor.shutdown(wait=False)
