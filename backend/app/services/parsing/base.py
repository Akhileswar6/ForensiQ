from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Protocol


@dataclass
class ParsedRecord:
    source_record_ref: str
    timestamp_raw: str | None
    event_type: str | None
    description: str | None
    raw_data: dict[str, Any]
    parse_warnings: list[str] = field(default_factory=list)


class BaseParser(Protocol):
    parser_version: str

    def parse(self, file_path: Path) -> list[ParsedRecord]:
        ...
