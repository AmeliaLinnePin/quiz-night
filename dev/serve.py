"""Runs the quiz on your own computer, with a fake Claude platform.

    python3 dev/serve.py

then open http://localhost:8765/?u=host (host) and http://localhost:8765/?u=p1
(a player) in two tabs. See README.md.

It serves the app folder as it is, with two additions:
  * index.html gets dev/mock-claude.js added, which stands in for Claude's
    database, sign-in and uploads.
  * uploads are saved in dev/uploads/ and served at /_blob/<id>, the same
    address the real artifact uses.
"""

import http.server
import pathlib
import re

PORT = 8765
APP = pathlib.Path(__file__).resolve().parent.parent
UPLOADS = APP / "dev" / "uploads"
MOCK_TAG = b'<script src="dev/mock-claude.js"></script>\n'


class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(APP), **kwargs)

    def do_GET(self):
        path = self.path.split("?")[0]
        if path in ("/", "/index.html"):
            return self.send_index()
        if path.startswith("/_blob/"):
            return self.send_upload(path)
        return super().do_GET()

    def do_PUT(self):
        blob_id = self.blob_id(self.path)
        if not blob_id:
            return self.send_error(400, "Bad upload id")
        UPLOADS.mkdir(exist_ok=True)
        length = int(self.headers.get("Content-Length", 0))
        (UPLOADS / blob_id).write_bytes(self.rfile.read(length))
        (UPLOADS / (blob_id + ".type")).write_text(self.headers.get("Content-Type", "application/octet-stream"))
        self.send_response(200)
        self.end_headers()

    def send_index(self):
        html = (APP / "index.html").read_bytes()
        # Load the mock before the app's scripts
        html = html.replace(b"<!-- QR codes", MOCK_TAG + b"<!-- QR codes", 1)
        self.send_bytes(html, "text/html; charset=utf-8")

    def send_upload(self, path):
        blob_id = self.blob_id(path)
        file = UPLOADS / blob_id if blob_id else None
        if not file or not file.exists():
            return self.send_error(404)
        content_type = (UPLOADS / (blob_id + ".type")).read_text()
        # Videos need range requests to seek; the base handler doesn't do
        # them, but browsers play small local files fine without.
        self.send_bytes(file.read_bytes(), content_type)

    def send_bytes(self, body, content_type):
        self.send_response(200)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    @staticmethod
    def blob_id(path):
        match = re.fullmatch(r"/_blob/([A-Za-z0-9_-]+)", path.split("?")[0])
        return match.group(1) if match else None


if __name__ == "__main__":
    try:
        server = http.server.ThreadingHTTPServer(("localhost", PORT), Handler)
    except OSError:
        raise SystemExit(
            f"Port {PORT} is already in use, probably by another copy of this server.\n"
            f"Stop it with Ctrl-C in its terminal, or find it with: lsof -i :{PORT}"
        )
    print(f"Quiz running at http://localhost:{PORT}/?u=host (host) and http://localhost:{PORT}/?u=p1 (player)")
    print("Press Ctrl-C to stop.")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print()
