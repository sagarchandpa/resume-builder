#!/usr/bin/env python3
"""
serve.py — local dev server for the Resume Builder.

Why this instead of `python -m http.server`:
  1. Sends `Cache-Control: no-store`, so the browser always picks up the file
     you just saved. A plain http.server sends no cache headers and the browser
     happily serves a stale index.html (its 304s caused exactly that confusion).
  2. Correct Content-Type for .js / .css / .json, rather than relying on the
     system mime.types mapping.
  3. Binds 0.0.0.0 so the sandbox preview proxy can reach it.
  4. Logs one compact line per request, with non-200s flagged.

Usage:
    python3 tools/serve.py            # port 8000
    python3 tools/serve.py 5500       # custom port
"""

import sys
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8000


class DevHandler(SimpleHTTPRequestHandler):
    extensions_map = {
        **SimpleHTTPRequestHandler.extensions_map,
        ".js": "text/javascript",
        ".mjs": "text/javascript",
        ".css": "text/css",
        ".json": "application/json",
        ".svg": "image/svg+xml",
        ".md": "text/markdown; charset=utf-8",
        ".html": "text/html; charset=utf-8",
    }

    def end_headers(self):
        # Always serve fresh files while developing.
        self.send_header("Cache-Control", "no-store, must-revalidate")
        self.send_header("Pragma", "no-cache")
        super().end_headers()

    def log_message(self, fmt, *args):
        # Compact access log; make non-2xx/3xx responses obvious.
        status = str(args[1]) if len(args) > 1 else ""
        flag = "" if status.startswith(("2", "3")) else "  <-- CHECK"
        sys.stderr.write(f"{self.address_string()} {args[0]} {status}{flag}\n")


if __name__ == "__main__":
    handler = partial(DevHandler, directory=str(ROOT))
    server = ThreadingHTTPServer(("0.0.0.0", PORT), handler)
    print(f"Resume Builder serving {ROOT} on http://0.0.0.0:{PORT}", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nstopped", flush=True)
    finally:
        server.server_close()
