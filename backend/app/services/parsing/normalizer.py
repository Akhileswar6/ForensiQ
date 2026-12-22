import re
from datetime import datetime, timezone
from typing import Any

from app.services.parsing.base import ParsedRecord

COMMON_TS_FORMATS = (
    "%Y-%m-%d %H:%M:%S %z",
    "%Y-%m-%d %H:%M:%S%z",
    "%Y-%m-%d %H:%M:%S.%f %z",
    "%Y-%m-%d %H:%M:%S",
    "%Y-%m-%d %H:%M:%S.%f",
    "%Y/%m/%d %H:%M:%S %z",
    "%Y/%m/%d %H:%M:%S",
    "%d/%b/%Y %H:%M:%S %z",
    "%d/%b/%Y:%H:%M:%S %z",
    "%d/%b/%Y %H:%M:%S",
    "%d-%m-%Y %H:%M:%S",
    "%m/%d/%Y %H:%M:%S",
)

SYSLOG_YEARLESS_RE = re.compile(r"^[A-Z][a-z]{2}\s+\d{1,2}\s+\d{2}:\d{2}:\d{2}$")

CANONICAL_TYPES = {
    "login",
    "login_failed",
    "file_access",
    "process",
    "network",
    "alert",
    "malformed",
    "other",
}


def _format_offset(dt: datetime) -> str:
    offset = dt.utcoffset()
    if offset is None:
        return "UTC"
    total_minutes = int(offset.total_seconds() // 60)
    if total_minutes == 0:
        return "UTC"
    sign = "+" if total_minutes >= 0 else "-"
    abs_min = abs(total_minutes)
    hours, mins = divmod(abs_min, 60)
    return f"{sign}{hours:02d}:{mins:02d}"


def normalize_timestamp(raw_ts: Any) -> tuple[datetime | None, str | None, str, list[str]]:
    if raw_ts is None:
        return None, None, "Missing timestamp", ["Missing timestamp"]

    raw_str = str(raw_ts).strip()
    if not raw_str:
        return None, None, "Missing timestamp", ["Missing timestamp"]

    original = raw_str[:120]

    if re.fullmatch(r"\d{10}(\.\d+)?", raw_str):
        dt = datetime.fromtimestamp(float(raw_str), tz=timezone.utc)
        return dt, original, "Converted Unix epoch -> UTC", []

    iso_candidate = raw_str.replace("Z", "+00:00") if raw_str.endswith("Z") else raw_str
    try:
        dt = datetime.fromisoformat(iso_candidate)
        if dt.tzinfo is not None:
            offset_str = _format_offset(dt)
            note = "Parsed UTC timestamp" if offset_str == "UTC" else f"Converted {offset_str} -> UTC"
            return dt.astimezone(timezone.utc), original, note, []
        return (
            dt.replace(tzinfo=timezone.utc),
            original,
            "Naive timestamp; assumed UTC",
            ["No timezone offset; assumed UTC"],
        )
    except ValueError:
        pass

    for fmt in COMMON_TS_FORMATS:
        try:
            dt = datetime.strptime(raw_str, fmt)
            if dt.tzinfo is not None:
                offset_str = _format_offset(dt)
                note = "Parsed UTC timestamp" if offset_str == "UTC" else f"Converted {offset_str} -> UTC"
                return dt.astimezone(timezone.utc), original, note, []
            return (
                dt.replace(tzinfo=timezone.utc),
                original,
                "Naive timestamp; assumed UTC",
                ["No timezone offset; assumed UTC"],
            )
        except ValueError:
            continue

    if SYSLOG_YEARLESS_RE.match(raw_str):
        year = datetime.now(timezone.utc).year
        try:
            dt = datetime.strptime(f"{year} {raw_str}", "%Y %b %d %H:%M:%S")
            return (
                dt.replace(tzinfo=timezone.utc),
                original,
                f"Syslog without year/TZ; assumed {year} UTC",
                ["Syslog timestamp lacks year and timezone; assumed UTC"],
            )
        except ValueError:
            pass

    return None, original, "Unparseable timestamp", [f"Unparseable timestamp: {original}"]


def normalize_event_type(raw_type: str | None, raw_data: dict[str, Any], description: str) -> str:
    if raw_type:
        cleaned = raw_type.strip().lower().replace(" ", "_")
        if cleaned in CANONICAL_TYPES:
            return cleaned
        if "fail" in cleaned and ("login" in cleaned or "auth" in cleaned or "ssh" in cleaned):
            return "login_failed"
        if any(k in cleaned for k in ("login", "auth", "ssh", "session")):
            return "login"
        if any(k in cleaned for k in ("file", "export", "read", "write", "download")):
            return "file_access"
        if any(k in cleaned for k in ("proc", "exec", "cmd", "command")):
            return "process"
        if any(k in cleaned for k in ("net", "firewall", "outbound", "inbound", "conn", "transfer")):
            return "network"
        if any(k in cleaned for k in ("alert", "warn", "ids", "anomaly", "blocked")):
            return "alert"

    combined = f"{description} {' '.join(f'{k}={v}' for k, v in raw_data.items())}".lower()
    if any(k in combined for k in ("failed password", "login fail", "auth fail", "invalid user")) or (
        "fail" in combined and ("login" in combined or "ssh" in combined or "auth" in combined)
    ):
        return "login_failed"
    if any(k in combined for k in ("accepted password", "logged in", "login", "ssh")):
        return "login"
    if any(k in combined for k in ("firewall", "outbound", "inbound", "bytes_sent", "dst_ip")):
        return "network"
    if any(k in combined for k in ("alert", "suspicious", "exfil", "denied")):
        return "alert"
    if any(k in combined for k in ("file", "export", "archive", ".zip", "accessed")):
        return "file_access"
    if any(k in combined for k in ("process", "pid=", "executed")):
        return "process"
    return "other"


def normalize_record(record: ParsedRecord) -> dict[str, Any]:
    ts_utc, orig_ts, tz_note, ts_warnings = normalize_timestamp(record.timestamp_raw)
    warnings = list(record.parse_warnings)
    for w in ts_warnings:
        if w not in warnings:
            warnings.append(w)

    description = (record.description or "").strip()
    if not description:
        summary_parts = [f"{k}={v}" for k, v in list(record.raw_data.items())[:5] if v not in (None, "")]
        description = " | ".join(summary_parts) if summary_parts else "Parsed evidence record"

    event_type = (
        "malformed"
        if record.event_type == "malformed"
        else normalize_event_type(record.event_type, record.raw_data, description)
    )

    return {
        "source_record_ref": record.source_record_ref[:120],
        "timestamp_utc": ts_utc,
        "original_timestamp": orig_ts,
        "timezone_note": tz_note[:120] if tz_note else None,
        "event_type": event_type[:64],
        "description": description,
        "raw_data": record.raw_data,
        "parse_warnings": warnings,
    }
