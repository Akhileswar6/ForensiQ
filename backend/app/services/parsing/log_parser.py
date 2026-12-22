import re
from pathlib import Path

from app.services.parsing.base import ParsedRecord

LEADING_TS_PATTERNS = (
    re.compile(
        r"^\[?(?P<ts>\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:?\d{2})?)\]?\s+(?P<rest>.+)$"
    ),
    re.compile(
        r"^\[?(?P<ts>[A-Z][a-z]{2}\s+\d{1,2}\s+\d{2}:\d{2}:\d{2})\]?\s+(?P<rest>.+)$"
    ),
    re.compile(
        r"^\[?(?P<ts>\d{2}/[A-Z][a-z]{2}/\d{4}[: ]\d{2}:\d{2}:\d{2}(?:\s+[+-]\d{4})?)\]?\s+(?P<rest>.+)$"
    ),
)

KV_RE = re.compile(r"\b([A-Za-z_][A-Za-z0-9_]*)=([^\s]+)")
LEVEL_RE = re.compile(r"\b(INFO|WARN|WARNING|ERROR|CRITICAL|ALERT|DEBUG)\b", re.IGNORECASE)


class LogTextParser:
    parser_version = "log-v1"

    def parse(self, file_path: Path) -> list[ParsedRecord]:
        records: list[ParsedRecord] = []
        raw_text = file_path.read_text(encoding="utf-8-sig", errors="replace")

        for idx, raw_line in enumerate(raw_text.splitlines(), start=1):
            line = raw_line.strip()
            if not line:
                continue

            ts_raw = None
            body = line
            matched_ts = False
            for pattern in LEADING_TS_PATTERNS:
                m = pattern.match(line)
                if m:
                    ts_raw = m.group("ts").strip()
                    body = m.group("rest").strip()
                    matched_ts = True
                    break

            kv_pairs = {k: v for k, v in KV_RE.findall(body)}
            raw_data = {"raw_line": line, **kv_pairs}

            if not matched_ts:
                records.append(
                    ParsedRecord(
                        source_record_ref=f"line:{idx}",
                        timestamp_raw=None,
                        event_type="malformed",
                        description=line[:500],
                        raw_data=raw_data,
                        parse_warnings=["No recognizable timestamp prefix on log line"],
                    )
                )
                continue

            event_type = kv_pairs.get("event_type") or kv_pairs.get("action")
            if not event_type:
                lvl = LEVEL_RE.search(body)
                if lvl and lvl.group(1).upper() in ("ALERT", "CRITICAL", "ERROR"):
                    event_type = "alert"

            records.append(
                ParsedRecord(
                    source_record_ref=f"line:{idx}",
                    timestamp_raw=ts_raw,
                    event_type=event_type,
                    description=body,
                    raw_data=raw_data,
                )
            )
        return records
