"""Source adapters and history providers for the portable cockpit hub.

The hub design: whatever the backend (a values file, MQTT, InfluxDB, Home
Assistant, another DB), it is reduced to the same two abstractions so the rest of
the engine and the panel never depend on the source:

- `LiveSource.read()` returns the latest values normalized as `<space>.<metric>`.
- `HistoryProvider.history()` returns past series, same key space.

`MemoryHistoryProvider` keeps a bounded in-memory ring buffer fed by the refresh
loop; it is the universal fallback that needs no external dependency. Concrete
backends (Influx in particular) implement the same protocols.
"""

from __future__ import annotations

import json
import re
from collections import deque
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Protocol, runtime_checkable


@dataclass(frozen=True, slots=True)
class SeriesSample:
    """One historical measurement: a UTC timestamp and a numeric value."""

    ts: datetime
    value: float

    def to_dict(self) -> dict[str, object]:
        return {"ts": self.ts.astimezone(timezone.utc).isoformat(), "value": self.value}


_WINDOW_UNITS = {"s": 1, "m": 60, "h": 3600, "d": 86400}


def parse_window(window: str, default_seconds: int = 12 * 3600) -> timedelta:
    """Parse a compact duration like '30m', '12h', '7d', '90s' into a timedelta."""
    match = re.fullmatch(r"\s*(\d+(?:\.\d+)?)\s*([smhd])\s*", str(window or ""))
    if not match:
        return timedelta(seconds=default_seconds)
    return timedelta(seconds=float(match.group(1)) * _WINDOW_UNITS[match.group(2)])


@runtime_checkable
class LiveSource(Protocol):
    """Returns the latest normalized values, keyed `<space>.<metric>`."""

    def read(self) -> dict[str, float]: ...


@runtime_checkable
class HistoryProvider(Protocol):
    """Returns past series, keyed `<space>.<metric>`."""

    def record(self, values: dict[str, float], ts: datetime) -> None:
        """Optional: in-memory providers store the latest sample; pull-based
        backends (Influx) ignore this and query their store directly."""

    def history(self, series: list[str] | None, window: str) -> dict[str, list[SeriesSample]]: ...


class FileLiveSource:
    """Reads a JSON dict of `<space>.<metric>` values from disk on each call.

    Re-read every time so editing the file is reflected on the next refresh.
    """

    def __init__(self, path: Path) -> None:
        self.path = Path(path)

    def read(self) -> dict[str, float]:
        payload = json.loads(self.path.read_text(encoding="utf-8"))
        return {str(k): float(v) for k, v in payload.items()}


class MemoryHistoryProvider:
    """Bounded in-memory ring buffer, fed by the refresh loop.

    Universal fallback with no external dependency: the cockpit can always draw
    trails over whatever it has observed since it started, even with no database.
    """

    def __init__(self, max_points: int = 4000) -> None:
        self.max_points = max_points
        self._buffers: dict[str, deque[SeriesSample]] = {}

    def record(self, values: dict[str, float], ts: datetime) -> None:
        for key, value in values.items():
            try:
                numeric = float(value)
            except (TypeError, ValueError):
                continue
            buffer = self._buffers.get(key)
            if buffer is None:
                buffer = self._buffers.setdefault(key, deque(maxlen=self.max_points))
            buffer.append(SeriesSample(ts=ts, value=numeric))

    def history(self, series: list[str] | None, window: str) -> dict[str, list[SeriesSample]]:
        cutoff = datetime.now(timezone.utc) - parse_window(window)
        keys = series if series else list(self._buffers.keys())
        result: dict[str, list[SeriesSample]] = {}
        for key in keys:
            buffer = self._buffers.get(key)
            if not buffer:
                continue
            result[key] = [sample for sample in buffer if sample.ts >= cutoff]
        return result
