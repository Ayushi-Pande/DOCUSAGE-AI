from __future__ import annotations

import logging
from functools import lru_cache
from typing import Sequence

from app.config import Settings

logger = logging.getLogger(__name__)


class SentenceTransformerEncoder:
    def __init__(self, model_name: str | None) -> None:
        self.model_name = model_name
        self._model = None
        self._failed = False

    @property
    def available(self) -> bool:
        return self.model_name is not None and not self._failed

    def encode(self, texts: Sequence[str]) -> list[list[float]] | None:
        if not self.model_name or self._failed:
            return None
        if self._model is None:
            try:
                from sentence_transformers import SentenceTransformer

                self._model = SentenceTransformer(self.model_name)
            except Exception:
                self._failed = True
                logger.exception(
                    "Semantic model %s could not be loaded; continuing without "
                    "semantic retrieval",
                    self.model_name,
                )
                return None
        try:
            vectors = self._model.encode(
                list(texts), normalize_embeddings=True, show_progress_bar=False
            )
            return [[float(value) for value in vector] for vector in vectors]
        except Exception:
            self._failed = True
            logger.exception(
                "Semantic encoding failed for model %s; continuing without "
                "semantic retrieval",
                self.model_name,
            )
            return None


@lru_cache(maxsize=8)
def encoder_for(settings: Settings) -> SentenceTransformerEncoder:
    return SentenceTransformerEncoder(settings.semantic_model)
