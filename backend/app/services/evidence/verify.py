import hashlib
import hmac
from pathlib import Path

from fastapi import HTTPException, status

from app.models.evidence import Evidence

CHUNK_SIZE = 1024 * 1024


def verify_evidence_hash(evidence: Evidence, originals_dir: Path) -> tuple[bool, str]:
    originals_root = originals_dir.resolve()
    target = (originals_root / evidence.storage_key).resolve()
    if target.parent != originals_root or not target.is_file():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Stored evidence file not found on disk",
        )

    hasher = hashlib.sha256()
    with target.open("rb") as src:
        while chunk := src.read(CHUNK_SIZE):
            hasher.update(chunk)

    current_sha256 = hasher.hexdigest()
    matched = hmac.compare_digest(current_sha256.lower(), evidence.sha256.lower())
    return matched, current_sha256
