"""Opt-in Antigravity telemetry for the local cockpit and CLI routing."""

from __future__ import annotations

import datetime as dt
import re
import threading
import time
from pathlib import Path
from typing import Any

from .activity import collect_activity
from .agy_usage import fetch_agy_usage
from .config import ROLE_IDS, _atomic_write_json, load_config
from .store import _read_json

POLL_SECONDS = 60
MAX_AGE_SECONDS = 150
CACHE = "antigravity-usage.json"


def enabled(config: dict) -> bool:
    return config.get("collectors", {}).get("antigravity", {}).get("enabled") is True


def mapped_roles(config: dict) -> dict[str, str]:
    """Follow provider labels when roles move. Never charge an unrelated provider."""
    roles = {}
    for role in ROLE_IDS:
        name = str(config.get("roles", {}).get(role, {}).get("provider", "")).strip().lower()
        if re.search(r"\bclaude[-_ ]+code\b", name):
            continue
        if re.search(r"\b(claude|opus|sonnet)\b", name):
            roles[role] = "claude"
        elif re.search(r"\b(gemini|antigravity)\b", name):
            roles[role] = "gemini"
    return roles


def usage_snapshot(data_dir: Path, config: dict, manual: dict) -> tuple[dict, dict]:
    """Overlay recent readings without ever writing them into the manual ledger."""
    active = enabled(config)
    roles = mapped_roles(config) if active else {}
    status = "unmapped" if active else "off"
    info = dict(enabled=active, roles=roles, quota_status=status, activity_status=status, unattributed=0)
    if not roles:
        return manual, info

    cache = _read_json(data_dir / CACHE, {})
    if not isinstance(cache, dict):
        cache = {}
    status = cache.get("status", "pending")
    readings = cache.get("quotas")
    readings = readings if isinstance(readings, dict) and status in ("ok", "partial") else {}
    now = dt.datetime.now(dt.timezone.utc)
    result = dict(manual)
    for role, model in roles.items():
        # An unavailable reading is unknown, even if the user tried example values earlier.
        result[role] = dict(remaining_pct=None, window_label="unknown", source="agy_usage",
                            pool="gemini" if model == "gemini" else "claude_gpt", synced_at=None)
        row = readings.get(model)
        if not isinstance(row, dict):
            continue
        try:
            stamp = dt.datetime.fromisoformat(row["synced_at"].replace("Z", "+00:00"))
            if not -5 <= (now - stamp).total_seconds() <= MAX_AGE_SECONDS:
                continue
            if row.get("resets_at") and dt.datetime.fromisoformat(row["resets_at"].replace("Z", "+00:00")) <= now:
                continue
            pct = row.get("remaining_pct")
            if type(pct) in (float, int) and 0 <= pct <= 100:
                result[role] = row
        except (KeyError, ValueError, TypeError, AttributeError):
            continue
    if status in ("ok", "partial"):
        count = sum(result[r]["remaining_pct"] is not None for r in roles)
        status = "ok" if count == len(roles) else "partial" if count else "unavailable"
    info["quota_status"] = status
    return result, info


class AntigravityMonitor:
    """One background quota reader per live server, independent of browser polling."""

    def __init__(self, data_dir: Path) -> None:
        self.data_dir = data_dir
        self._lock = threading.Lock()
        self._stop: threading.Event | None = None
        self._activity: dict[str, Any] = {}
        self._next_scan = 0.0

    def configure(self, config: dict, demo: bool) -> None:
        run = not demo and enabled(config) and bool(mapped_roles(config))
        with self._lock:
            if run == (self._stop is not None):
                return
            self._next_scan = 0.0
            self._activity = {}
            if run:
                self._stop = threading.Event()
                threading.Thread(target=self._poll, args=(self._stop,), name="agy-usage", daemon=True).start()
            else:
                self._stop.set()
                self._stop = None

    def _poll(self, stop: threading.Event) -> None:
        while not stop.is_set():
            start = time.monotonic()
            current = load_config(self.data_dir)
            if not enabled(current) or not mapped_roles(current):
                with self._lock:
                    if self._stop is stop:
                        self._stop = None
                return
            try:
                result = fetch_agy_usage()
            except Exception:
                # Never relay raw CLI diagnostics to browsers or the cache.
                result = {"status": "unavailable", "quotas": {}}
            with self._lock:
                if stop.is_set():
                    return
                try:
                    _atomic_write_json(self.data_dir / CACHE, result)
                except OSError:
                    pass  # A previous snapshot expires even when the disk is read-only.
            if stop.wait(max(1, POLL_SECONDS - (time.monotonic() - start))):
                return

    def sessions(self, info: dict) -> list[dict]:
        roles = info["roles"]
        if not roles:
            return []
        with self._lock:
            if time.monotonic() >= self._next_scan:
                try:
                    self._activity = collect_activity()
                except Exception:
                    self._activity = {"status": "unavailable", "unattributed": 0, "sessions": []}
                self._next_scan = time.monotonic() + 1.0
            sample = self._activity
        info.update(activity_status=sample["status"], unattributed=sample["unattributed"])
        return [dict(session, role=role, source="antigravity") for session in sample["sessions"]
                for role, model in roles.items() if session["role"] == model]
