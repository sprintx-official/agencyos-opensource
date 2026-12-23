FROM python:3.12-slim AS base

ENV PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    DEBIAN_FRONTEND=noninteractive

# Cap glibc malloc arenas. The ML pipelines (Docling/PyTorch, Whisper) spawn
# many threads, and the default (8 × CPU count) arenas balloon RSS with cached,
# never-returned free memory. Two arenas keeps fragmentation in check — this
# alone typically trims 20-40% off resident memory for threaded Python ML.
ENV MALLOC_ARENA_MAX=2

# System deps: ffmpeg, tesseract + language packs, Java for Tika
RUN apt-get update && apt-get install -y --no-install-recommends \
      ffmpeg \
      tesseract-ocr \
      tesseract-ocr-eng tesseract-ocr-spa tesseract-ocr-por \
      tesseract-ocr-fra tesseract-ocr-deu tesseract-ocr-ita \
      tesseract-ocr-nld tesseract-ocr-chi-sim tesseract-ocr-chi-tra \
      tesseract-ocr-jpn tesseract-ocr-kor tesseract-ocr-ara \
      tesseract-ocr-rus tesseract-ocr-hin tesseract-ocr-vie tesseract-ocr-tha \
      default-jre-headless \
      curl \
      ca-certificates \
    && rm -rf /var/lib/apt/lists/*

# Apache Tika server jar
ARG TIKA_VERSION=3.0.0
# Use archive.apache.org because dlcdn only mirrors the current release, so a
# pinned version 404s as soon as Tika ships a new one.
RUN curl -fsSL -o /opt/tika-server.jar \
    "https://archive.apache.org/dist/tika/${TIKA_VERSION}/tika-server-standard-${TIKA_VERSION}.jar"

WORKDIR /app
COPY pyproject.toml /app/
COPY constraints.txt /app/
RUN pip install --upgrade pip && pip install -c constraints.txt -e .

COPY app /app/app
COPY tests /app/tests
RUN python -m unittest discover -s tests
RUN python tests/test-whisper-audio.py

# Pre-warm faster-whisper model so first request doesn't block
RUN python -c "from faster_whisper import WhisperModel; WhisperModel('medium', device='cpu', compute_type='int8')"

RUN useradd -u 10001 -m extractor && mkdir -p /tmp/extractor && chown -R extractor /tmp/extractor
USER extractor

EXPOSE 8080
# gunicorn recycles the worker every ~150 requests (--max-requests) so any slow
# memory creep from the ML libraries is reclaimed gracefully — the master stays
# up, so there's no container downtime. UvicornWorker keeps the async event loop
# alive while long sync extractions run in the threadpool, so the 10-min timeout
# doesn't kill legitimate large-file jobs.
CMD ["gunicorn", "app.main:app", \
     "--worker-class", "uvicorn_worker.UvicornWorker", \
     "--workers", "1", \
     "--max-requests", "150", \
     "--max-requests-jitter", "30", \
     "--timeout", "600", \
     "--graceful-timeout", "60", \
     "--bind", "0.0.0.0:8080"]
