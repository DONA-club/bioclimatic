"""Portable HTTP bridge: serve the cockpit panel and a live CockpitView JSON.

This is the "Python CockpitView -> panel" bridge and the connectivity hub. The
same `dona-psychro-panel.js` that runs inside Home Assistant is served here as a
static asset, but instead of reading Home Assistant entities it is fed the
`CockpitView` produced by the Python engine, plus a normalized history series.

A single `CockpitService` owns the normalized `MeasurementStore`: a background
loop pulls the latest values from a `LiveSource`, records them into a
`HistoryProvider`, and rebuilds the `CockpitView`. Every backend (file, MQTT,
InfluxDB, …) is reduced to those two abstractions, so the routes below never
depend on the source.

Routes:
  GET /                      -> web/index.html (host page)
  GET /static/<file>         -> panel assets
  GET /local/dona-psychro/.. -> panel assets (path the panel hardcodes for Plotly)
  GET /api/cockpit           -> CockpitView JSON (latest refresh)
  GET /api/history[?window=&series=] -> normalized history series JSON
  GET /api/health            -> service + source/provider status

Only the Python stdlib is used here; backends live in sources.py / influx.py.
"""

from __future__ import annotations

import json
import mimetypes
import os
import queue
import threading
from datetime import datetime, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlparse

from .config_schema import InfluxConfig, MqttConfig, SiteConfig, SpaceConfig, load_site_config
from .runtime import MeasurementStore, build_cockpit_view
from .sources import FileLiveSource, HistoryProvider, LiveSource, MemoryHistoryProvider

REPO_ROOT = Path(__file__).resolve().parents[2]
PANEL_DIR = REPO_ROOT / "homeassistant" / "www" / "dona-psychro"
WEB_DIR = REPO_ROOT / "web"


class CockpitService:
    """Owns the normalized store, refreshes it from a LiveSource, and records
    history. Thread-safe: a background loop refreshes while requests read."""

    def __init__(
        self,
        site: SiteConfig,
        live_source: LiveSource,
        history_provider: HistoryProvider,
        pressure_hpa: float = 1013.25,
        refresh_seconds: float = 5.0,
    ) -> None:
        self.site = site
        self.live_source = live_source
        self.history_provider = history_provider
        self.pressure_hpa = pressure_hpa
        self.refresh_seconds = max(1.0, refresh_seconds)
        self._lock = threading.Lock()
        self._store = MeasurementStore({})
        self._view: dict[str, object] = {}
        self._last_refresh: datetime | None = None
        self._last_error: str | None = None
        self._stop = threading.Event()
        self._thread: threading.Thread | None = None
        self._subscribers: set[queue.Queue] = set()
        self._subscribers_lock = threading.Lock()
        # Set by build_service. state_file/mapping_file persist the panel-applied
        # connectivity and mapping; site_path + _spec let a mapping change rebuild
        # the sources against the updated spaces.
        self.state_file: Path | None = None
        self.mapping_file: Path | None = None
        self.site_path: Path | None = None
        self._spec: dict = {}

    def refresh(self) -> None:
        """Pull latest values, record them into history, rebuild the view.

        Resilient by design: a flaky source or a transient build error records
        last_error and keeps the last good view rather than crashing the loop.
        """
        ts = datetime.now(timezone.utc)
        try:
            values = self.live_source.read()
            store = MeasurementStore.from_plain_dict(values)
            self.history_provider.record(values, ts)
            view = build_cockpit_view(self.site, store, pressure_hpa=self.pressure_hpa).to_dict()
        except Exception as exc:  # source or build failure must not kill the service
            with self._lock:
                self._last_error = str(exc)
            return
        with self._lock:
            self._store = store
            self._view = view
            self._last_refresh = ts
            self._last_error = None
        self._publish(view)

    def subscribe(self) -> "queue.Queue":
        """Register an SSE listener; returns a queue fed the latest CockpitView."""
        q: queue.Queue = queue.Queue(maxsize=8)
        with self._subscribers_lock:
            self._subscribers.add(q)
        return q

    def unsubscribe(self, q: "queue.Queue") -> None:
        with self._subscribers_lock:
            self._subscribers.discard(q)

    def _publish(self, view: dict[str, object]) -> None:
        with self._subscribers_lock:
            subscribers = list(self._subscribers)
        for q in subscribers:
            try:
                q.put_nowait(view)
            except queue.Full:
                # Slow consumer: drop the stalest frame and keep the latest.
                try:
                    q.get_nowait()
                    q.put_nowait(view)
                except (queue.Empty, queue.Full):
                    pass

    def is_stopped(self) -> bool:
        return self._stop.is_set()

    def reconfigure(self, live_source: LiveSource, history_provider: HistoryProvider, pressure_hpa: float) -> None:
        """Hot-swap the live source / history backend on the running service.

        Stops a previous push source (MQTT), swaps the references, starts the new
        push source, and refreshes immediately so the panel reflects the change.
        """
        old = self.live_source
        if hasattr(old, "stop"):
            try:
                old.stop()
            except Exception:
                pass
        self.history_provider = history_provider
        self.pressure_hpa = pressure_hpa
        self.live_source = live_source
        if hasattr(live_source, "start"):
            live_source.start()
        self.refresh()

    def mapping(self) -> dict[str, object]:
        """Current spaces/metrics mapping (the 'besoin'), for the Mapping editor."""
        site = self.site
        return {
            "site_kind": site.kind,
            "group_labels": dict(site.groups),
            "spaces": [
                {
                    "key": space.key,
                    "label": space.label,
                    "kind": space.kind,
                    "group": space.group,
                    "sensors": {
                        metric: {"measurement": ref.measurement, "field": ref.field, "tags": dict(ref.tags)}
                        for metric, ref in space.sensors.items()
                    },
                }
                for space in site.spaces.values()
            ],
        }

    def apply_mapping(self, overlay: dict) -> None:
        """Replace the spaces/groups mapping and rebuild sources against it.

        The overlay (edited in the panel) is merged over the YAML site config and
        becomes the effective spaces; the live/history sources are rebuilt from the
        last connectivity spec so Influx sensor resolution picks up the new mapping.
        """
        if self.site_path is None:
            raise RuntimeError("site_path inconnu: mapping non modifiable")
        self.site = _site_with_overlay(self.site_path, overlay)
        live, history, pressure = build_sources_from_spec(self.site, self._spec or {"live": "file", "history": "memory"})
        self.reconfigure(live, history, pressure)

    def start(self) -> None:
        # Push sources (MQTT) need their network loop running before the first read.
        if hasattr(self.live_source, "start"):
            self.live_source.start()
        self.refresh()

        def _loop() -> None:
            while not self._stop.wait(self.refresh_seconds):
                self.refresh()

        self._thread = threading.Thread(target=_loop, name="cockpit-refresh", daemon=True)
        self._thread.start()

    def stop(self) -> None:
        self._stop.set()
        if hasattr(self.live_source, "stop"):
            self.live_source.stop()

    def cockpit_view(self) -> dict[str, object]:
        with self._lock:
            return dict(self._view)

    def history(self, series: list[str] | None, window: str) -> dict[str, object]:
        data = self.history_provider.history(series, window)
        return {
            "window": window,
            "series": {key: [sample.to_dict() for sample in samples] for key, samples in data.items()},
        }

    def connectivity(self) -> dict[str, object]:
        """Resolved connectivity for the panel's connectivity tabs (no secrets)."""
        site = self.site
        with self._lock:
            series = sorted(self._store.values.keys())
        live_name = type(self.live_source).__name__
        history_name = type(self.history_provider).__name__
        live = {"FileLiveSource": "file", "MqttLiveSource": "mqtt", "InfluxLiveSource": "history", "HistoryBackedLiveSource": "history"}.get(live_name, "file")
        history = {"InfluxHistoryProvider": "influx", "FileHistoryProvider": "file", "MemoryHistoryProvider": "memory"}.get(history_name, "memory")
        return {
            "live": live,
            "history": history,
            "live_source": live_name,
            "history_provider": history_name,
            "pressure_hpa": self.pressure_hpa,
            "refresh_seconds": self.refresh_seconds,
            "site_kind": site.kind,
            "mqtt": (
                {"host": site.mqtt.host, "port": site.mqtt.port, "base_topic": site.mqtt.base_topic}
                if site.mqtt
                else None
            ),
            "influx": ({"url": site.influx.url, "bucket": site.influx.bucket} if site.influx else None),
            "series": series,
            "spaces": [
                {"key": space.key, "label": space.label, "kind": space.kind, "group": space.group}
                for space in site.spaces.values()
            ],
            "group_labels": dict(site.groups),
            "health": self.health(),
        }

    def health(self) -> dict[str, object]:
        with self._lock:
            return {
                "ok": self._last_error is None and bool(self._view),
                "last_refresh": self._last_refresh.isoformat() if self._last_refresh else None,
                "last_error": self._last_error,
                "live_source": type(self.live_source).__name__,
                "history_provider": type(self.history_provider).__name__,
                "spaces": len(self.site.spaces),
            }


def _make_handler(service: CockpitService):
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

        def _send_json(self, payload: object, status: int = 200) -> None:
            body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
            self._send(status, body, "application/json; charset=utf-8")

        def _send_file(self, path: Path) -> None:
            if not path.is_file():
                self._send(404, b"Not found", "text/plain; charset=utf-8")
                return
            content_type = mimetypes.guess_type(path.name)[0] or "application/octet-stream"
            if content_type.startswith("text/") or content_type in {"application/javascript", "application/json"}:
                content_type += "; charset=utf-8"
            self._send(200, path.read_bytes(), content_type)

        def do_GET(self) -> None:  # noqa: N802 (stdlib naming)
            parsed = urlparse(self.path)
            route = parsed.path
            query = parse_qs(parsed.query)
            if route in ("/", "/index.html"):
                self._send_file(WEB_DIR / "index.html")
            elif route == "/api/cockpit":
                self._send_json(service.cockpit_view())
            elif route == "/api/history":
                window = (query.get("window") or ["12h"])[0]
                series_param = (query.get("series") or [""])[0]
                series = [s for s in series_param.split(",") if s] or None
                try:
                    self._send_json(service.history(series, window))
                except Exception as exc:  # unreachable/misconfigured backend must not 500 the panel
                    self._send_json({"window": window, "series": {}, "error": str(exc)}, status=200)
            elif route == "/api/stream":
                self._serve_stream()
            elif route == "/api/health":
                self._send_json(service.health())
            elif route == "/api/connectivity":
                self._send_json(service.connectivity())
            elif route == "/api/mapping":
                self._send_json(service.mapping())
            elif route == "/api/browse":
                start = (query.get("path") or [""])[0]
                self._send_json(_browse_dir(start))
            elif route.startswith("/static/") or route.startswith("/local/dona-psychro/"):
                # Both prefixes map to the panel asset dir: /static/ is the portable
                # convention, /local/dona-psychro/ is the path the panel hardcodes for
                # Plotly (so the same file works unchanged in HA and portable mode).
                # Only a bare filename is honored, preventing path traversal.
                name = Path(route.split("/dona-psychro/", 1)[-1] if "/dona-psychro/" in route else route[len("/static/"):]).name
                self._send_file(PANEL_DIR / name)
            else:
                self._send(404, b"Not found", "text/plain; charset=utf-8")

        def _serve_stream(self) -> None:
            """Server-Sent Events: push the CockpitView on every service refresh.

            One thread per connection (ThreadingHTTPServer), so blocking on the
            subscriber queue is fine. A periodic comment keeps the connection
            alive and detects dead clients.
            """
            self.send_response(200)
            self.send_header("Content-Type", "text/event-stream; charset=utf-8")
            self.send_header("Cache-Control", "no-store")
            self.send_header("Connection", "keep-alive")
            self.send_header("X-Accel-Buffering", "no")  # disable proxy buffering
            self.end_headers()
            if self.command == "HEAD":
                return
            subscription = service.subscribe()
            try:
                self._write_event("cockpit", service.cockpit_view())
                while not service.is_stopped():
                    try:
                        view = subscription.get(timeout=20)
                        self._write_event("cockpit", view)
                    except queue.Empty:
                        self.wfile.write(b": ping\n\n")
                        self.wfile.flush()
            except (BrokenPipeError, ConnectionResetError, OSError):
                pass  # client went away
            finally:
                service.unsubscribe(subscription)

        def _write_event(self, event: str, payload: object) -> None:
            body = f"event: {event}\ndata: {json.dumps(payload, ensure_ascii=False)}\n\n".encode("utf-8")
            self.wfile.write(body)
            self.wfile.flush()

        do_HEAD = do_GET  # noqa: N815

        def do_POST(self) -> None:  # noqa: N802
            route = urlparse(self.path).path
            if route not in ("/api/connectivity", "/api/mapping", "/api/influx-schema"):
                self._send(404, b"Not found", "text/plain; charset=utf-8")
                return
            length = int(self.headers.get("Content-Length", 0) or 0)
            raw = self.rfile.read(length) if length else b"{}"
            try:
                body = json.loads(raw or b"{}")
            except ValueError as exc:
                self._send_json({"error": f"JSON invalide: {exc}"}, status=400)
                return
            if route == "/api/influx-schema":
                try:
                    self._send_json(_discover_influx_schema(service, body))
                except Exception as exc:
                    self._send_json({"error": str(exc)}, status=200)
                return
            try:
                if route == "/api/connectivity":
                    live, history, pressure = build_sources_from_spec(service.site, body)
                    service.reconfigure(live, history, pressure)
                    service._spec = body
                    if service.state_file is not None:
                        _save_state(service.state_file, body)
                    self._send_json(service.connectivity())
                else:  # /api/mapping
                    service.apply_mapping(body)
                    if service.mapping_file is not None:
                        _save_state(service.mapping_file, body)
                    self._send_json(service.mapping())
            except Exception as exc:  # bad spec / unreachable backend
                self._send_json({"error": str(exc)}, status=400)

        def log_message(self, fmt: str, *args) -> None:  # quieter terminal
            return

    return CockpitHandler


def default_state_file(site_path: Path) -> Path:
    """Where the panel-applied connectivity is remembered: a dotfile next to the
    site config, so each site keeps its own last-applied source."""
    return Path(site_path).resolve().parent / ".dona_connectivity.json"


def _save_state(path: Path, spec: dict) -> None:
    """Persist the applied connectivity spec (incl. secrets) with 0600 perms."""
    try:
        path.write_text(json.dumps(spec, ensure_ascii=False, indent=2), encoding="utf-8")
        os.chmod(path, 0o600)
    except OSError:
        pass  # persistence is best-effort; never break a successful apply


def _load_state(path: Path) -> dict | None:
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return None


def build_service(
    site_path: Path,
    values_path: Path | None,
    pressure_hpa: float = 1013.25,
    history: str = "auto",
    live: str = "auto",
    refresh_seconds: float = 5.0,
    state_file: Path | None = None,
) -> CockpitService:
    """Assemble a CockpitService from config + chosen source/provider.

    `history` selects the history backend ('memory' is the dependency-free
    default; 'influx' uses range queries; 'auto' uses Influx when a token is
    configured, else memory). `live` selects where live values come from
    ('file' reads --values; 'influx' reads the latest of each mapped sensor;
    'auto' follows the history choice).

    If `state_file` holds a previously applied spec, it takes precedence over the
    CLI-derived source — the panel's last choice wins across restarts.
    """
    site = load_site_config(site_path)
    mapping_file = default_mapping_file(site_path)
    overlay = _load_state(mapping_file)
    if overlay:
        try:
            site = _site_with_overlay(site_path, overlay)
        except Exception:
            overlay = None
    persisted = _load_state(state_file) if state_file is not None else None
    spec = persisted
    if persisted:
        try:
            live_source, history_provider, pressure_hpa = build_sources_from_spec(site, persisted)
        except Exception:
            persisted = None
    if not persisted:
        history_provider = _select_history_provider(site, history)
        live_source = _select_live_source(site, live, history, values_path, history_provider)
        spec = {"live": live, "history": history}
        if values_path is not None:
            spec["values_path"] = str(values_path)
    service = CockpitService(site, live_source, history_provider, pressure_hpa=pressure_hpa, refresh_seconds=refresh_seconds)
    service.state_file = state_file
    service.mapping_file = mapping_file
    service.site_path = site_path
    service._spec = spec or {"live": "file", "history": "memory"}
    return service


def default_mapping_file(site_path: Path) -> Path:
    """Where the panel-edited spaces/metrics mapping overlay is remembered."""
    return Path(site_path).resolve().parent / ".dona_mapping.json"


def _site_with_overlay(site_path: Path, overlay: dict) -> SiteConfig:
    """Reload the site config and apply a mapping overlay (edited spaces/groups).

    The overlay's `spaces` (if present) replace the YAML spaces; `groups` merge
    in. This keeps the YAML untouched while letting the panel own the mapping.
    """
    site = load_site_config(site_path)
    if overlay.get("groups"):
        site.groups = {**site.groups, **{str(k): str(v) for k, v in overlay["groups"].items()}}
    spaces = overlay.get("spaces")
    if spaces:
        site.spaces = {key: SpaceConfig.from_dict(key, payload) for key, payload in spaces.items()}
    return site


def _influx_token_present(site: SiteConfig) -> bool:
    return bool(os.getenv(site.influx.token_env)) if site.influx else False


_MODE_TO_PAIR = {
    "file_memory": ("file", "memory"),
    "influx": ("history", "influx"),
    "mqtt_influx": ("mqtt", "influx"),
    "mqtt_memory": ("mqtt", "memory"),
}


def build_sources_from_spec(site: SiteConfig, spec: dict) -> tuple[LiveSource, HistoryProvider, float]:
    """Build (live_source, history_provider, pressure) from a panel POST spec.

    Live and history are chosen independently: `live` in {file, mqtt, history}
    (history = derive the live value from the history backend) and `history` in
    {influx, memory, file}. `influx`/`mqtt` blocks carry connection details;
    secrets are used to build in-memory clients and never echoed back by
    /api/connectivity. A legacy combined `mode` is still accepted.
    """
    if "live" not in spec and "history" not in spec and spec.get("mode") in _MODE_TO_PAIR:
        live_choice, history_choice = _MODE_TO_PAIR[spec["mode"]]
    else:
        live_choice = str(spec.get("live", "file"))
        history_choice = str(spec.get("history", "memory"))
    pressure = float(spec.get("pressure_hpa", 1013.25) or 1013.25)

    history_provider = _history_from_spec(site, history_choice, spec)
    live_source = _live_from_spec(site, live_choice, spec, history_provider)
    return live_source, history_provider, pressure


def _influx_client_from_spec(site: SiteConfig, spec: dict):
    from .influx import InfluxClient

    block = spec.get("influx") or {}
    config = InfluxConfig(
        url=str(block.get("url") or site.influx.url),
        org=str(block.get("org") or site.influx.org),
        bucket=str(block.get("bucket") or site.influx.bucket),
        token_env=site.influx.token_env,
        default_window=site.influx.default_window,
        verify_ssl=bool(block.get("verify_ssl", site.influx.verify_ssl)),
    )
    token = block.get("token") or os.getenv(config.token_env)
    return InfluxClient(config, token=token)


def _history_from_spec(site: SiteConfig, choice: str, spec: dict) -> HistoryProvider:
    if choice == "influx":
        from .influx import InfluxHistoryProvider

        return InfluxHistoryProvider(site, client=_influx_client_from_spec(site, spec))
    if choice == "file":
        path = spec.get("history_path")
        if not path:
            raise ValueError("Le fournisseur d'historique Fichier requiert un chemin (history_path).")
        from .sources import FileHistoryProvider

        return FileHistoryProvider(Path(path))
    return MemoryHistoryProvider()


def _live_from_spec(site: SiteConfig, choice: str, spec: dict, history_provider: HistoryProvider) -> LiveSource:
    if choice == "mqtt":
        from .mqtt import MqttLiveSource

        block = spec.get("mqtt") or {}
        config = MqttConfig(
            host=str(block.get("host") or "127.0.0.1"),
            port=int(block.get("port") or 1883),
            base_topic=str(block.get("base_topic") or "dona").rstrip("/"),
            username=(block.get("username") or None),
            password=(block.get("password") or None),
            tls=bool(block.get("tls", False)),
        )
        return MqttLiveSource(config)
    if choice == "history":
        # Derive live from the history backend: Influx uses the efficient latest()
        # query; any other provider reads its most recent samples.
        from .influx import InfluxHistoryProvider, InfluxLiveSource
        from .sources import HistoryBackedLiveSource

        if isinstance(history_provider, InfluxHistoryProvider):
            return InfluxLiveSource(site, client=history_provider.client)
        return HistoryBackedLiveSource(history_provider)
    path = spec.get("values_path")
    if not path:
        raise ValueError("La source live Fichier requiert un chemin (values_path).")
    return FileLiveSource(Path(path))


def _discover_influx_schema(service: CockpitService, body: dict) -> dict:
    """Discover the Influx schema for the mapping editor — using the connection in
    the request, or the currently configured Influx client if none is given."""
    from .influx import InfluxHistoryProvider

    influx_block = body.get("influx") or {}
    client = None
    if not influx_block and isinstance(service.history_provider, InfluxHistoryProvider):
        client = service.history_provider.client
    if client is None:
        client = _influx_client_from_spec(service.site, {"influx": influx_block})
    return client.discover_schema(bucket=influx_block.get("bucket") or None)


def _browse_dir(path: str) -> dict:
    """List directories and .json files under `path` for the panel file picker.

    Server-side (the values/history file lives on the hub, not the browser).
    Defaults to the home directory. Hidden entries are skipped. Errors (e.g.
    permission denied) are returned as a field, never raised.
    """
    base = Path(path).expanduser() if path else Path.home()
    try:
        base = base.resolve()
        if base.is_file():
            base = base.parent
        if not base.is_dir():
            base = Path.home().resolve()
        entries = []
        for child in sorted(base.iterdir(), key=lambda p: (not p.is_dir(), p.name.lower())):
            if child.name.startswith("."):
                continue
            is_dir = child.is_dir()
            if not is_dir and child.suffix.lower() != ".json":
                continue
            entries.append({"name": child.name, "type": "dir" if is_dir else "file", "path": str(child)})
        parent = str(base.parent) if base.parent != base else None
        return {"path": str(base), "parent": parent, "entries": entries}
    except Exception as exc:  # permission denied, etc.
        return {"path": str(base), "parent": None, "entries": [], "error": str(exc)}


def _select_history_provider(site: SiteConfig, history: str) -> HistoryProvider:
    use_influx = history == "influx" or (history == "auto" and _influx_token_present(site))
    if use_influx:
        from .influx import InfluxHistoryProvider

        return InfluxHistoryProvider(site)
    return MemoryHistoryProvider()


def _select_live_source(
    site: SiteConfig,
    live: str,
    history: str,
    values_path: Path | None,
    history_provider: HistoryProvider,
) -> LiveSource:
    if live == "mqtt" or (live == "auto" and site.mqtt is not None and values_path is None and not _influx_token_present(site)):
        if site.mqtt is None:
            raise SystemExit("--live mqtt requires an `mqtt:` block in the site config.")
        from .mqtt import MqttLiveSource

        return MqttLiveSource(site.mqtt)
    use_influx = live == "influx" or (
        live == "auto" and history in ("influx", "auto") and _influx_token_present(site)
    )
    if use_influx:
        from .influx import InfluxHistoryProvider, InfluxLiveSource

        # Share the client when history is already Influx-backed.
        client = history_provider.client if isinstance(history_provider, InfluxHistoryProvider) else None
        return InfluxLiveSource(site, client=client)
    if values_path is None:
        raise SystemExit("A --values file is required when the live source is not InfluxDB or MQTT.")
    return FileLiveSource(values_path)


def serve(
    site_path: Path,
    values_path: Path | None,
    host: str = "127.0.0.1",
    port: int = 8770,
    pressure_hpa: float = 1013.25,
    history: str = "auto",
    live: str = "auto",
    state_file: Path | None = None,
    no_state: bool = False,
) -> None:
    """Run the portable cockpit server until interrupted."""
    resolved_state = None if no_state else (state_file or default_state_file(site_path))
    service = build_service(
        site_path, values_path, pressure_hpa=pressure_hpa, history=history, live=live, state_file=resolved_state
    )
    service.start()
    httpd = ThreadingHTTPServer((host, port), _make_handler(service))
    state_note = f", state={resolved_state}" if resolved_state else ""
    print(
        f"Dona cockpit portable sur http://{host}:{port}/  "
        f"(site={site_path}, live={type(service.live_source).__name__}, history={type(service.history_provider).__name__}{state_note})"
    )
    print("Ctrl+C pour arreter.")
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        print("\nArret du serveur cockpit.")
    finally:
        service.stop()
        httpd.server_close()
