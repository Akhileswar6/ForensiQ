import hashlib
from pathlib import Path
from uuid import uuid4

from fastapi import HTTPException, UploadFile, status

ALLOWED_EXTENSIONS = {".csv", ".json", ".ndjson", ".txt", ".log"}

DEFAULT_MIME_BY_EXT = {
    ".csv": "text/csv",
    ".json": "application/json",
    ".ndjson": "application/x-ndjson",
    ".txt": "text/plain",
    ".log": "text/plain",
}

CHUNK_SIZE = 1024 * 1024


def validate_upload_metadata(filename: str | None, content_type: str | None) -> tuple[str, str, str]:
    safe_name = Path(filename or "").name.strip()
    if not safe_name:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Missing evidence filename",
        )
    ext = Path(safe_name).suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unsupported file format. Allowed: .csv, .json, .ndjson, .txt, .log",
        )
    mime = (content_type or "").strip() or DEFAULT_MIME_BY_EXT[ext]
    return safe_name, ext, mime[:120]


async def save_original_with_hash(
    upload: UploadFile,
    originals_dir: Path,
    max_bytes: int,
) -> tuple[str, str, int]:
    originals_root = originals_dir.resolve()
    originals_root.mkdir(parents=True, exist_ok=True)

    storage_key = str(uuid4())
    dest = (originals_root / storage_key).resolve()
    if dest.parent != originals_root:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid storage destination",
        )

    hasher = hashlib.sha256()
    total = 0

    try:
        with dest.open("wb") as out:
            while chunk := await upload.read(CHUNK_SIZE):
                if b"\x00" in chunk:
                    raise HTTPException(
                        status_code=status.HTTP_400_BAD_REQUEST,
                        detail="Binary content detected; text-based evidence logs required",
                    )
                total += len(chunk)
                if total > max_bytes:
                    raise HTTPException(
                        status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                        detail="Evidence file exceeds maximum allowed size",
                    )
                hasher.update(chunk)
                out.write(chunk)
    except HTTPException:
        dest.unlink(missing_ok=True)
        raise
    except Exception as exc:
        dest.unlink(missing_ok=True)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to store uploaded evidence file",
        ) from exc

    if total == 0:
        dest.unlink(missing_ok=True)
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded evidence file is empty",
        )

    return storage_key, hasher.hexdigest(), total
