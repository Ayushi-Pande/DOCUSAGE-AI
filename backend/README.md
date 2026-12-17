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

## Workspace isolation

`POST /api/workspaces` always creates a new workspace with a server-generated
UUID and a separate random workspace key. The database stores only a hash of the
key. Name and mobile number are profile data, not lookup credentials. Send
`X-Workspace-ID` and `X-Workspace-Key` on workspace and document API requests.
This is demo onboarding, not verified identity authentication; losing the
browser session key means the workspace cannot be recovered by entering the
same name or mobile number.

On startup, existing documents are assigned to a `legacy` workspace scope and
are retained. No workspace key is issued for that scope, so new workspaces
cannot access legacy documents. Set `DATA_DIR` to a persistent Render disk mount
path (for example `/var/data`) if workspaces, document metadata, and uploads
must survive service restarts.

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
