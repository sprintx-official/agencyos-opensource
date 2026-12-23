"""Video extraction: split out audio (Whisper) + sample frames every N seconds
(returned as separate JPGs, surfaced via MCP image blocks at query time)."""
import os
import subprocess
import time
import logging

from ..manifest import Manifest, Frame, strip_nul
from ..r2 import upload_bytes, upload_file
from ..bundle import transcript_md_key, main_md_key, frame_key
from ..extract import ExtractContext
from ..cancellation import is_cancelled, Cancelled
from ..whisper_model import get_model, fmt_ts, transcription_deadline_seconds, iterate_with_deadline

# Audio-only demux is far cheaper than the full transcode/scene-detect passes below,
# but an unbounded subprocess call here can still hang forever on a malformed upload.
# Scaled to video length (like the Whisper budget right after it) so a long recording
# doesn't get killed mid-demux under load before transcription even starts.
MIN_AUDIO_EXTRACT_TIMEOUT_SEC = 600
MAX_AUDIO_EXTRACT_TIMEOUT_SEC = 4 * 60 * 60


def _audio_extract_timeout_seconds(duration_sec: float | None) -> float:
    if not duration_sec:
        return MIN_AUDIO_EXTRACT_TIMEOUT_SEC
    return min(max(duration_sec * 2, MIN_AUDIO_EXTRACT_TIMEOUT_SEC), MAX_AUDIO_EXTRACT_TIMEOUT_SEC)

log = logging.getLogger("file-extractor.video")


def run(ctx: ExtractContext) -> tuple[Manifest, dict]:
    local = os.path.join(ctx.work_dir, "input")
    ctx.s3.download_file(ctx.cfg.r2_bucket, ctx.storage_key, local)

    duration = _probe_duration(local)
    if is_cancelled(ctx.cfg, ctx.job_id):
        raise Cancelled()

    transcript_md, word_count, language, language_conf = "", 0, None, None
    if _has_audio_stream(local):
        transcript_md, word_count, language, language_conf = _transcribe(ctx, local, duration)
    else:
        log.info("no audio stream in %s; extracting frames only", ctx.attachment_id)
    upload_bytes(ctx.s3, ctx.cfg.r2_bucket, transcript_md_key(ctx.attachment_id),
                 transcript_md.encode("utf-8"), "text/markdown; charset=utf-8")
    upload_bytes(ctx.s3, ctx.cfg.r2_bucket, main_md_key(ctx.attachment_id),
                 transcript_md.encode("utf-8"), "text/markdown; charset=utf-8")

    frames = _sample_frames(local, ctx.work_dir, duration, ctx)

    # Upload frames
    frame_entries: list[Frame] = []
    for ts_sec, path in frames:
        if is_cancelled(ctx.cfg, ctx.job_id):
            raise Cancelled()
        rel_path = f"frames/frame-{ts_sec:06d}.jpg"
        upload_file(ctx.s3, ctx.cfg.r2_bucket, frame_key(ctx.attachment_id, ts_sec), path, "image/jpeg")
        frame_entries.append(Frame(timestamp_sec=ts_sec, path=rel_path))

    summary = strip_nul(transcript_md[:2000])
    manifest = Manifest(
        main="main.md",
        transcript="transcript.md",
        frames=frame_entries,
        summary=summary,
        main_heading_text=strip_nul((summary or "")[:200]),
    )
    return manifest, {
        "extractorVer": f"ffmpeg+whisper-{ctx.cfg.whisper_model}",
        "durationSec": int(duration) if duration else None,
        "wordCount": word_count,
        "detectedLang": language,
        "detectedLangConf": language_conf,
    }


def _transcribe(ctx: ExtractContext, local: str, duration: float | None) -> tuple[str, int, str | None, float | None]:
    audio_path = os.path.join(ctx.work_dir, "audio.wav")
    subprocess.run(
        ["ffmpeg", "-y", "-i", local, "-vn", "-ac", "1", "-ar", "16000", "-f", "wav", audio_path],
        check=True, capture_output=True, timeout=_audio_extract_timeout_seconds(duration),
    )
    if is_cancelled(ctx.cfg, ctx.job_id):
        raise Cancelled()
    model = get_model(ctx.cfg.whisper_model, ctx.cfg.whisper_compute_type)
    segments_iter, info = model.transcribe(
        audio_path, language=ctx.options.get("language"), vad_filter=True, beam_size=5,
        initial_prompt=ctx.options.get("initialPrompt"),
    )
    deadline = time.monotonic() + transcription_deadline_seconds(info.duration)
    md_lines: list[str] = []
    word_count = 0
    for seg in iterate_with_deadline(segments_iter, deadline):
        if is_cancelled(ctx.cfg, ctx.job_id):
            raise Cancelled()
        text = strip_nul(seg.text.strip()) or ""
        md_lines.append(f"[{fmt_ts(seg.start)}] {text}")
        word_count += len(text.split())
    transcript_md = strip_nul("\n".join(md_lines) + "\n") or ""
    conf = float(info.language_probability) if info.language_probability else None
    return transcript_md, word_count, info.language, conf


def _has_audio_stream(path: str) -> bool:
    try:
        out = subprocess.run(
            ["ffprobe", "-v", "error", "-select_streams", "a", "-show_entries", "stream=index",
             "-of", "csv=p=0", path],
            capture_output=True, text=True, check=True, timeout=30,
        )
        return bool(out.stdout.strip())
    except (subprocess.CalledProcessError, FileNotFoundError, subprocess.TimeoutExpired) as e:
        log.warning("ffprobe audio check failed, assuming audio present: %s", e)
        return True


def _probe_duration(path: str) -> float | None:
    try:
        out = subprocess.run(
            ["ffprobe", "-v", "error", "-show_entries", "format=duration",
             "-of", "default=noprint_wrappers=1:nokey=1", path],
            capture_output=True, text=True, check=True,
            timeout=30,
        )
        return float(out.stdout.strip())
    except (subprocess.CalledProcessError, ValueError, FileNotFoundError, subprocess.TimeoutExpired) as e:
        log.warning("ffprobe failed, duration unknown: %s", e)
        return None


MIN_FRAMES = 10
MAX_FRAMES = 60
SCENE_THRESHOLD = 0.3


def _sample_frames(
    video: str,
    workdir: str,
    duration_sec: float | None,
    ctx: ExtractContext,
) -> list[tuple[int, str]]:
    if not duration_sec or duration_sec < 1:
        return []
    out_dir = os.path.join(workdir, "frames")
    os.makedirs(out_dir, exist_ok=True)

    scene_frames = _detect_scene_frames(video, out_dir, duration_sec)
    if is_cancelled(ctx.cfg, ctx.job_id):
        raise Cancelled()

    if len(scene_frames) > MAX_FRAMES:
        step = len(scene_frames) / MAX_FRAMES
        scene_frames = [scene_frames[int(i * step)] for i in range(MAX_FRAMES)]

    if len(scene_frames) < MIN_FRAMES:
        scene_frames = _fill_uniform(video, out_dir, duration_sec, scene_frames, MIN_FRAMES, ctx)

    scene_frames.sort(key=lambda x: x[0])
    deduped: list[tuple[int, str]] = []
    last_sec = -10
    for ts, path in scene_frames:
        if ts - last_sec >= 1:
            deduped.append((ts, path))
            last_sec = ts
    return deduped


def _detect_scene_frames(
    video: str, out_dir: str, duration_sec: float
) -> list[tuple[int, str]]:
    pattern = os.path.join(out_dir, "scene-%06d.jpg")
    try:
        result = subprocess.run(
            [
                "ffmpeg", "-y", "-i", video,
                "-vf", f"select='gt(scene,{SCENE_THRESHOLD})',showinfo",
                "-vsync", "vfr", "-q:v", "3", pattern,
            ],
            check=True, capture_output=True, text=True, timeout=900,
        )
    except (subprocess.CalledProcessError, subprocess.TimeoutExpired) as e:
        log.warning("scene detection failed, falling back to uniform: %s", e)
        return []

    timestamps: list[float] = []
    for line in result.stderr.split("\n"):
        if "Parsed_showinfo" not in line or "pts_time:" not in line:
            continue
        try:
            ts = float(line.split("pts_time:")[1].split()[0])
            if 0 <= ts <= duration_sec:
                timestamps.append(ts)
        except (IndexError, ValueError):
            continue

    files = sorted(f for f in os.listdir(out_dir) if f.startswith("scene-") and f.endswith(".jpg"))
    if len(timestamps) != len(files):
        # Misalignment would corrupt the manifest — keep only the prefix we can trust.
        log.warning("scene detect mismatch: %d timestamps vs %d files", len(timestamps), len(files))
    n = min(len(timestamps), len(files))
    return [(int(timestamps[i]), os.path.join(out_dir, files[i])) for i in range(n)]


def _fill_uniform(
    video: str,
    out_dir: str,
    duration_sec: float,
    existing: list[tuple[int, str]],
    target: int,
    ctx: ExtractContext,
) -> list[tuple[int, str]]:
    have = {ts for ts, _ in existing}
    needed = target - len(existing)
    if needed <= 0:
        return existing
    interval = duration_sec / (target + 1)
    out = list(existing)
    for i in range(1, target + 1):
        if is_cancelled(ctx.cfg, ctx.job_id):
            raise Cancelled()
        ts = int(i * interval)
        if ts in have or ts >= duration_sec:
            continue
        path = os.path.join(out_dir, f"uniform-{ts:06d}.jpg")
        try:
            subprocess.run(
                ["ffmpeg", "-y", "-ss", str(ts), "-i", video, "-frames:v", "1", "-q:v", "3", path],
                check=True, capture_output=True, timeout=60,
            )
            out.append((ts, path))
            have.add(ts)
            if len(out) >= target:
                break
        except (subprocess.CalledProcessError, subprocess.TimeoutExpired) as e:
            log.warning("uniform fill at %ds failed: %s", ts, e)
    return out
