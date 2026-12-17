from __future__ import annotations

import logging
import os
from dataclasses import dataclass
from pathlib import Path

from dotenv import load_dotenv

BACKEND_DIR = Path(__file__).resolve().parents[1]
load_dotenv(BACKEND_DIR / ".env", override=False)
REQUIRED_FRONTEND_ORIGINS = (
    "https://docusage-ai.vercel.app",
    "http://localhost:5173",
    "http://127.0.0.1:5173",
)


def _positive_int(name: str, default: int) -> int:
    value = os.getenv(name)
    if value is None:
        return default
    parsed = int(value)
    if parsed <= 0:
        raise ValueError(f"{name} must be a positive integer")
    return parsed


@dataclass(frozen=True)
class Settings:
    data_dir: Path
    max_upload_bytes: int
    ocr_min_page_characters: int
    frontend_origins: tuple[str, ...]
    semantic_model: str | None
    ai_api_key: str | None
    ai_base_url: str
    ai_model: str
    log_level: str

    @property
    def database_path(self) -> Path:
        return self.data_dir / "docusage.sqlite3"

    @property
    def upload_dir(self) -> Path:
        return self.data_dir / "uploads"

    @classmethod
    def from_env(cls) -> Settings:
        raw_origins = os.getenv("FRONTEND_ORIGINS", "")
        raw_model = os.getenv(
            "SEMANTIC_MODEL", "sentence-transformers/all-MiniLM-L6-v2"
        ).strip()
        return cls(
            data_dir=Path(os.getenv("DATA_DIR", str(BACKEND_DIR / "data"))).resolve(),
            max_upload_bytes=_positive_int("MAX_UPLOAD_BYTES", 25 * 1024 * 1024),
            ocr_min_page_characters=_positive_int("OCR_MIN_PAGE_CHARACTERS", 40),
            frontend_origins=tuple(dict.fromkeys((
                *REQUIRED_FRONTEND_ORIGINS,
                *(
                    origin.strip()
                    for origin in raw_origins.split(",")
                    if origin.strip() and origin.strip() != "*"
                ),
            ))),
            semantic_model=raw_model or None,
            ai_api_key=os.getenv("AI_API_KEY") or None,
            ai_base_url=os.getenv(
                "AI_BASE_URL", "https://api.openai.com/v1"
            ).rstrip("/"),
            ai_model=os.getenv("AI_MODEL", "gpt-4o-mini"),
            log_level=os.getenv("LOG_LEVEL", "INFO").upper(),
        )


def configure_logging(level: str) -> None:
    numeric_level = getattr(logging, level, None)
    if not isinstance(numeric_level, int):
        raise ValueError(f"Invalid LOG_LEVEL: {level}")
    logging.basicConfig(
        level=numeric_level,
        format="%(asctime)s %(levelname)s %(name)s %(message)s",
    )
