"""Manages an embedded Tika server (subprocess) for the lifetime of the
extractor process. We start it lazily on first request and reuse it."""
import atexit
import os
import socket
import subprocess
import time
import logging

log = logging.getLogger("file-extractor.tika")

_proc: subprocess.Popen | None = None
_port: int = 9998

def _is_listening(port: int) -> bool:
    s = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    s.settimeout(0.5)
    try:
        s.connect(("127.0.0.1", port))
        return True
    except OSError:
        return False
    finally:
        s.close()

def ensure_started() -> int:
    global _proc, _port
    if _proc and _proc.poll() is None and _is_listening(_port):
        return _port
    if not os.path.exists("/opt/tika-server.jar"):
        raise RuntimeError("Tika server jar not present at /opt/tika-server.jar")
    log.info("starting tika server")
    # Bind to loopback only — Tika is container-internal and must not be reachable from outside the pod.
    _proc = subprocess.Popen(
        ["java", "-jar", "/opt/tika-server.jar", "--port", str(_port), "--host", "127.0.0.1"],
        stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
    )
    deadline = time.time() + 30
    while time.time() < deadline:
        if _is_listening(_port):
            return _port
        time.sleep(0.5)
    raise RuntimeError("tika server did not become ready within 30s")

def _shutdown() -> None:
    global _proc
    if _proc and _proc.poll() is None:
        _proc.terminate()
        try:
            _proc.wait(timeout=5)
        except subprocess.TimeoutExpired:
            _proc.kill()

atexit.register(_shutdown)
