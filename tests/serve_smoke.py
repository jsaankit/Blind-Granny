#!/usr/bin/env python3
"""Serve the game and verify important files return non-empty HTTP 200 responses."""
from __future__ import annotations
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from urllib.request import urlopen

ROOT = Path(__file__).resolve().parents[1]
PATHS = [
    "/", "/index.html", "/src/styles.css", "/src/main.js",
    "/src/game/game.js", "/src/game/world.js", "/src/game/grannyAI.js",
    "/src/game/ui.js", "/src/systems/assets.js", "/src/systems/audio.js",
    "/src/systems/input.js", "/src/systems/save.js", "/vercel.json",
]
class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *_args): pass

server = ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=str(ROOT)))
thread = Thread(target=server.serve_forever, daemon=True); thread.start()
try:
    base = f"http://127.0.0.1:{server.server_port}"
    for path in PATHS:
        with urlopen(base + path, timeout=5) as response:
            payload = response.read()
            if response.status != 200 or not payload:
                raise SystemExit(f"FAIL: {path} returned HTTP {response.status} or an empty body")
            print(f"PASS: {path} — HTTP {response.status}, {len(payload)} bytes")
finally:
    server.shutdown(); server.server_close(); thread.join(timeout=2)
