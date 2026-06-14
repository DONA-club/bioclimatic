"""Portable HTTP bridge: serve the cockpit panel and a live CockpitView JSON.

This is the "Python CockpitView -> panel" bridge. The same `dona-psychro-panel.js`
that runs inside Home Assistant is served here as a static asset, but instead of
reading Home Assistant entities it is fed the `CockpitView` produced by the Python
engine (`build_cockpit_view`). No Home Assistant, no browser-side secret: the panel
becomes a thin renderer over the portable engine.

Routes:
  GET /                      -> web/index.html (host page that polls the API)
  GET /static/<file>         -> homeassistant/www/dona-psychro/<file> (panel + Plotly)
  GET /api/cockpit           -> CockpitView JSON, rebuilt on every request

The CockpitView is rebuilt from the YAML site config plus a latest-values JSON file
on each request, so editing the values file is reflected on the next poll without
restarting the server. Only the Python stdlib is used.
"""

from __future__ import annotations

import json
import mimetypes
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from .config_schema import load_site_config
from .runtime import MeasurementStore, build_cockpit_view

REPO_ROOT = Path(__file__).resolve().parents[2]
PANEL_DIR = REPO_ROOT / "homeassistant" / "www" / "dona-psychro"
WEB_DIR = REPO_ROOT / "web"


def _cockpit_payload(site_path: Path, values_path: Path, pressure_hpa: float) -> bytes:
    """Rebuild the CockpitView from config + latest values and serialize it."""
    site = load_site_config(site_path)
    values = MeasurementStore.from_plain_dict(json.loads(values_path.read_text(encoding="utf-8")))
    view = build_cockpit_view(site, values, pressure_hpa=pressure_hpa)
    return json.dumps(view.to_dict(), ensure_ascii=False).encode("utf-8")


def _make_handler(site_path: Path, values_path: Path, pressure_hpa: float):
    class CockpitHandler(BaseHTTPRequestHandler):
        server_version = "DonaCockpit/1.0"

        def _send(self, status: int, body: bytes, content_type: str) -> None:
            self.send_response(status)
            self.send_header("Content-Type", content_type)
            self.send_header("Content-Length", str(len(body)))
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            if self.command != "HEAD":
                self.wfile.write(body)

        def _send_file(self, path: Path) -> None:
            if not path.is_file():
                self._send(404, b"Not found", "text/plain; charset=utf-8")
                return
            content_type = mimetypes.guess_type(path.name)[0] or "application/octet-stream"
            if content_type.startswith("text/") or content_type in {"application/javascript", "application/json"}:
                content_type += "; charset=utf-8"
            self._send(200, path.read_bytes(), content_type)

        def do_GET(self) -> None:  # noqa: N802 (stdlib naming)
            route = self.path.split("?", 1)[0]
            if route in ("/", "/index.html"):
                self._send_file(WEB_DIR / "index.html")
            elif route == "/api/cockpit":
                try:
                    self._send(200, _cockpit_payload(site_path, values_path, pressure_hpa), "application/json; charset=utf-8")
                except Exception as exc:  # surfaced to the page, not the terminal only
                    body = json.dumps({"error": str(exc)}, ensure_ascii=False).encode("utf-8")
                    self._send(500, body, "application/json; charset=utf-8")
            elif route.startswith("/static/") or route.startswith("/local/dona-psychro/"):
                # Both prefixes map to the panel asset dir: /static/ is the portable
                # convention, /local/dona-psychro/ is the path the panel hardcodes for
                # Plotly (so the same file works unchanged in HA and portable mode).
                # Only a bare filename is honored, preventing path traversal.
                name = Path(route.split("/dona-psychro/", 1)[-1] if "/dona-psychro/" in route else route[len("/static/"):]).name
                self._send_file(PANEL_DIR / name)
            else:
                self._send(404, b"Not found", "text/plain; charset=utf-8")

        do_HEAD = do_GET  # noqa: N815

        def log_message(self, fmt: str, *args) -> None:  # quieter terminal
            return

    return CockpitHandler


def serve(site_path: Path, values_path: Path, host: str = "127.0.0.1", port: int = 8770, pressure_hpa: float = 1013.25) -> None:
    """Run the portable cockpit server until interrupted."""
    handler = _make_handler(site_path, values_path, pressure_hpa)
    httpd = ThreadingHTTPServer((host, port), handler)
    print(f"Dona cockpit portable sur http://{host}:{port}/  (site={site_path}, values={values_path})")
    print("Ctrl+C pour arreter.")
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        print("\nArret du serveur cockpit.")
    finally:
        httpd.server_close()
