# DOCUSAGE AI backend

FastAPI MVP for page-aware PDF ingestion, search, grounded chat, summaries, and
possible-disagreement detection. The service stores metadata and extracted text
in SQLite; uploaded PDFs and the database live under `DATA_DIR`.

## Setup

Use Python 3.11 or newer. From this directory:

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
Copy-Item .env.example .env
```

Set `AI_API_KEY` in `.env` to enable OpenAI-compatible generation. Without a
key, chat and summaries use clearly labelled extractive output. OCR requires
the Tesseract executable to be installed and available on `PATH`; set
`pytesseract.pytesseract.tesseract_cmd` in your deployment configuration if it
is installed elsewhere. If OCR is unavailable, text-based pages still process
and scanned pages are reported as having no extracted text.

Semantic indexing uses the configured Sentence Transformers model. Its first
use may download model weights; if the package or model is unavailable, the
service logs the issue and continues with keyword retrieval. No API credentials
are required for local embedding.

## Run

```powershell
uvicorn app.main:app --reload
```

Swagger UI is at `http://127.0.0.1:8000/docs`. Configure comma-separated
`FRONTEND_ORIGINS` for the React development server. Run tests with:

```powershell
python -m pytest
```

The endpoint request/response contract and curl examples are in
[`docs/API_CONTRACT.md`](docs/API_CONTRACT.md).
