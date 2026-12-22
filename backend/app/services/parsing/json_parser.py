import json
from pathlib import Path
from typing import Any

from app.services.parsing.base import ParsedRecord

TIMESTAMP_KEYS = ("timestamp", "timestamp_utc", "time", "ts", "datetime", "created_at", "date")
TYPE_KEYS = ("event_type", "type", "action", "event", "category")
DESC_KEYS = ("description", "message", "msg", "details", "summary")
WRAPPER_KEYS = ("events", "records", "logs", "items", "data")


def _first_present(obj: dict[str, Any], candidates: tuple[str, ...]) -> str | None:
    lower_map = {str(k).strip().lower(): v for k, v in obj.items()}
    for key in candidates:
        val = lower_map.get(key)
        if val is not None and str(val).strip():
            return str(val).strip()
    return None


def _build_json_description(obj: dict[str, Any]) -> str:
    explicit = _first_present(obj, DESC_KEYS)
    if explicit:
        return explicit
    parts = [f"{k}={v}" for k, v in obj.items() if v not in (None, "")]
    return " | ".join(parts[:6]) if parts else "JSON event record"


class JsonParser:
    parser_version = "json-v1"

    def parse(self, file_path: Path) -> list[ParsedRecord]:
        text = file_path.read_text(encoding="utf-8-sig", errors="replace").strip()
        if not text:
            return []

        if file_path.suffix.lower() == ".ndjson":
            return self._parse_ndjson(text)

        try:
            payload = json.loads(text)
            return self._extract_structured(payload)
        except json.JSONDecodeError:
            return self._parse_ndjson(text)

    def _extract_structured(self, payload: Any) -> list[ParsedRecord]:
        records: list[ParsedRecord] = []
        items: list[tuple[str, Any]] = []

        if isinstance(payload, list):
            items = [(f"$[{idx}]", item) for idx, item in enumerate(payload)]
        elif isinstance(payload, dict):
            matched_key = None
            for key in WRAPPER_KEYS:
                if isinstance(payload.get(key), list):
                    matched_key = key
                    break
            if matched_key:
                items = [
                    (f"$.{matched_key}[{idx}]", item)
                    for idx, item in enumerate(payload[matched_key])
                ]
            else:
                items = [("$", payload)]
        else:
            return [
                ParsedRecord(
                    source_record_ref="$",
                    timestamp_raw=None,
                    event_type="malformed",
                    description=f"Unsupported JSON root value: {str(payload)[:200]}",
                    raw_data={"raw_value": str(payload)},
                    parse_warnings=["JSON root is neither an object nor an array"],
                )
            ]

        for ref, item in items:
            if isinstance(item, dict):
                records.append(
                    ParsedRecord(
                        source_record_ref=ref,
                        timestamp_raw=_first_present(item, TIMESTAMP_KEYS),
                        event_type=_first_present(item, TYPE_KEYS),
                        description=_build_json_description(item),
                        raw_data=item,
                    )
                )
            else:
                records.append(
                    ParsedRecord(
                        source_record_ref=ref,
                        timestamp_raw=None,
                        event_type="malformed",
                        description=f"Non-object JSON item: {str(item)[:200]}",
                        raw_data={"raw_item": item},
                        parse_warnings=["JSON array element is not an object"],
                    )
                )
        return records

    def _parse_ndjson(self, text: str) -> list[ParsedRecord]:
        records: list[ParsedRecord] = []
        for idx, raw_line in enumerate(text.splitlines(), start=1):
            line = raw_line.strip()
            if not line:
                continue
            try:
                obj = json.loads(line)
                if isinstance(obj, dict):
                    records.append(
                        ParsedRecord(
                            source_record_ref=f"line:{idx}",
                            timestamp_raw=_first_present(obj, TIMESTAMP_KEYS),
                            event_type=_first_present(obj, TYPE_KEYS),
                            description=_build_json_description(obj),
                            raw_data=obj,
                        )
                    )
                else:
                    records.append(
                        ParsedRecord(
                            source_record_ref=f"line:{idx}",
                            timestamp_raw=None,
                            event_type="malformed",
                            description=f"Malformed NDJSON line: {line[:200]}",
                            raw_data={"raw_line": line},
                            parse_warnings=["NDJSON line is not a JSON object"],
                        )
                    )
            except json.JSONDecodeError:
                records.append(
                    ParsedRecord(
                        source_record_ref=f"line:{idx}",
                        timestamp_raw=None,
                        event_type="malformed",
                        description=f"Unparseable JSON line: {line[:200]}",
                        raw_data={"raw_line": line},
                        parse_warnings=["Invalid JSON syntax on line"],
                    )
                )
        return records
