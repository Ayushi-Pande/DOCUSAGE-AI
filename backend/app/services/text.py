from __future__ import annotations

import re

TOKEN_PATTERN = re.compile(r"[^\W_]+", re.UNICODE)
STOPWORDS = {
    "about", "after", "again", "against", "all", "also", "and", "any",
    "are", "because", "been", "before", "being", "between", "both", "but",
    "can", "could", "did", "does", "doing", "down", "during", "each",
    "for", "from", "further", "had", "has", "have", "having", "here",
    "hers", "him", "his", "how", "into", "its", "just", "more", "most",
    "not", "off", "once", "only", "other", "our", "out", "over", "own",
    "same", "she", "should", "some", "such", "than", "that", "the",
    "their", "them", "then", "there", "these", "they", "this", "those",
    "through", "too", "under", "until", "very", "was", "were", "what",
    "when", "where", "which", "while", "who", "whom", "why", "will",
    "with", "would", "you", "your", "much",
}


def lexical_terms(text: str) -> set[str]:
    terms: set[str] = set()
    for raw_token in TOKEN_PATTERN.findall(text):
        token = raw_token.lower()
        if len(token) <= 2 or token in STOPWORDS:
            continue
        terms.add(token)
        if token.endswith("ies") and len(token) > 4:
            terms.add(token[:-3] + "y")
        elif token.endswith("ed") and len(token) > 4:
            terms.add(token[:-1])
            terms.add(token[:-2])
        elif token.endswith("ing") and len(token) > 5:
            stem = token[:-3]
            terms.add(stem)
            terms.add(stem + "e")
        elif token.endswith("s") and not token.endswith(("ss", "us", "is")):
            terms.add(token[:-1])
    return terms
