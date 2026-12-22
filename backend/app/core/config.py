from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parents[2]
ENV_FILE = BACKEND_DIR / ".env"


class Settings(BaseSettings):

    APP_NAME: str = "ForensiQ API"
    APP_VERSION: str = "1.0.0"

    DATABASE_URL: str
    JWT_SECRET_KEY: str
    JWT_ALGORITHM: str = "HS256"
    JWT_EXPIRE_MINUTES: int = 60

    STORAGE_ROOT: str = "../storage"
    MAX_UPLOAD_BYTES: int = 52_428_800

    CORS_ORIGINS: list[str] = [
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ]

    EMBEDDING_MODEL: str = "all-MiniLM-L6-v2"
    LLM_PROVIDER: str = "openai_compatible"
    LLM_API_KEY: str = ""
    LLM_MODEL: str = "gpt-4o-mini"

    model_config = SettingsConfigDict(
        env_file=ENV_FILE,
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    @property
    def storage_path(self) -> Path:
        raw = Path(self.STORAGE_ROOT)
        if raw.is_absolute():
            return raw.resolve()
        return (BACKEND_DIR / raw).resolve()

    @property
    def originals_dir(self) -> Path:
        return self.storage_path / "originals"

    @property
    def working_dir(self) -> Path:
        return self.storage_path / "working"

    @property
    def faiss_indexes_dir(self) -> Path:
        return self.storage_path / "faiss_indexes"

    @property
    def reports_dir(self) -> Path:
        return self.storage_path / "reports"


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
