import csv
from pathlib import Path
from typing import Any

from app.services.parsing.base import ParsedRecord

TIMESTAMP_KEYS = ("timestamp", "timestamp_utc", "time", "ts", "datetime", "created_at", "date")
TYPE_KEYS = ("event_type", "type", "action", "event", "category")
DESC_KEYS = ("description", "message", "msg", "details", "summary")


def _first_present(row: dict[str, Any], candidates: tuple[str, ...]) -> str | None:
    lower_map = {k.strip().lower(): v for k, v in row.items() if k is not None}
    for key in candidates:
        val = lower_map.get(key)
        if val is not None and str(val).strip():
            return str(val).strip()
    return None


def _build_csv_description(row: dict[str, Any]) -> str:
    explicit = _first_present(row, DESC_KEYS)
    if explicit:
        return explicit
    parts = [f"{k}={v}" for k, v in row.items() if k and v not in (None, "")]
    return " | ".join(parts[:6]) if parts else "CSV log row"


class CsvParser:
    parser_version = "csv-v1"

    def parse(self, file_path: Path) -> list[ParsedRecord]:
        records: list[ParsedRecord] = []
        raw_text = file_path.read_text(encoding="utf-8-sig", errors="replace")
        lines = raw_text.splitlines()
        if not lines:
            return records

        reader = csv.DictReader(lines)
        if not reader.fieldnames:
            return records

        for idx, row in enumerate(reader, start=1):
            warnings: list[str] = []
            extra_cols = row.pop(None, None)
            clean_row = {str(k).strip(): v for k, v in row.items() if k is not None}
            if extra_cols:
                clean_row["_extra_columns"] = extra_cols
                warnings.append("Row contains extra unaligned columns")

            if all(v in (None, "") for v in clean_row.values()):
                continue

            has_missing = any(v is None for v in clean_row.values())
            if has_missing:
                warnings.append("Row has fewer columns than CSV header")

            records.append(
                ParsedRecord(
                    source_record_ref=f"row:{idx}",
                    timestamp_raw=_first_present(clean_row, TIMESTAMP_KEYS),
                    event_type=_first_present(clean_row, TYPE_KEYS),
                    description=_build_csv_description(clean_row),
                    raw_data=clean_row,
                    parse_warnings=warnings,
                )
            )
        return records
