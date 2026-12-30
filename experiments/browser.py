"""Loopback-only fake site. Chromium owns all session state. No Codeforces traffic."""
from http.server import BaseHTTPRequestHandler, HTTPServer
import secrets
import subprocess
import tempfile
import threading
import time


class Site(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def do_GET(self):
        if self.headers.get("Host") != f"127.0.0.1:{self.server.server_port}":
            return self.send_error(403)
        active = self.headers.get("Cookie") == "demo=" + self.server.marker
        path = self.path
        if path not in ("/start", "/confirmed", "/logout", "/renewed", "/expired"):
            return self.send_error(404)
        self.server.observed.append((path, active))
        if path == "/expired":
            self.send_response(200)
            self.send_header("Content-Type", "text/plain")
            self.end_headers()
            self.wfile.write(b"complete")
            return
        target, lifetime = {"/start": ("/confirmed", 60), "/confirmed": ("/logout", 0),
                            "/logout": ("/renewed", 30), "/renewed": ("/expired", 1)}[path]
        self.send_response(200 if path == "/renewed" else 303)
        self.send_header("Set-Cookie", f"demo={self.server.marker}; Max-Age={lifetime}; HttpOnly; SameSite=Strict; Path=/")
        if path != "/renewed":
            self.send_header("Location", target)
        else:
            self.send_header("Content-Type", "text/html")
        self.end_headers()
        if path == "/renewed":
            self.wfile.write(b"<html><body>")
            self.wfile.flush()
            time.sleep(2)
            self.wfile.write(b"<iframe src=/expired></iframe></body></html>")


def probe():
    with HTTPServer(("127.0.0.1", 0), Site) as site, tempfile.TemporaryDirectory() as profile:
        site.marker = secrets.token_hex(16)
        site.observed = []
        worker = threading.Thread(target=site.serve_forever, daemon=True)
        worker.start()
        try:
            subprocess.run(["/usr/bin/chromium", "--headless", "--incognito",
                            "--disable-background-networking", "--no-first-run",
                            "--user-data-dir=" + profile, "--dump-dom",
                            f"http://127.0.0.1:{site.server_port}/start"],
                           timeout=15, capture_output=True, check=True)
        finally:
            site.shutdown()
            worker.join()
        if site.observed != [("/start", False), ("/confirmed", True),
                             ("/logout", False), ("/renewed", True), ("/expired", False)]:
            raise RuntimeError(site.observed)
        print("Synthetic session, logout and expiry passed")


if __name__ == "__main__":
    probe()
