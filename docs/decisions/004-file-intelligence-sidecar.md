# 004: File Intelligence Sidecar

**Date:** 2026-11-18
**Status:** Accepted

## Context

Every uploaded attachment should become searchable text and metadata (documents, Office files, audio, video). The required tooling (Docling, Tika, Whisper) is Python/Java heavy and does not belong in the Node API.

## Decision

Run extraction in a separate FastAPI service, `services/file-extractor`: Docling for documents, Tika for Office and fallback formats, faster-whisper for audio and video. The API calls it via `EXTRACTOR_URL` with `EXTRACTOR_SHARED_SECRET`, queues work in pg-boss, and stores results in R2 and Postgres. If `EXTRACTOR_URL` is unset the API still boots and uploads still work, but extraction workers are disabled. Hiring CVs are the exception: they are extracted only when HR or the owner clicks Fill data from CV.

## Consequences

- Extraction can be scaled, upgraded and restarted independently.
- Call and meeting transcription reuse the same sidecar.
- Environments without the sidecar lose search over attachment content only.
