# DOCUSAGE AI API contract

Base URL: `http://localhost:8000`. Interactive OpenAPI documentation is at
`/docs`. JSON responses use UTF-8. Error responses use FastAPI's standard
`{"detail": "..."}` shape unless noted.

## Create a workspace

**POST** `/api/workspaces` creates a new workspace every time; name and mobile
number are never used to look up an existing workspace.

Request:

```json
{"full_name":"Alex Example","mobile_number":"+15551234567"}
```

The response contains a server-generated workspace ID, profile, and one-time
workspace key. Keep the key in the current browser session. Every other
workspace/data endpoint requires both `X-Workspace-ID` and `X-Workspace-Key`
headers. A mobile number is not an access credential. `GET /api/workspaces/me`
returns the profile for a valid key; invalid or missing keys receive `401`.

```bash
curl -X POST http://localhost:8000/api/workspaces \
  -H "Content-Type: application/json" \
  -d '{"full_name":"Alex Example","mobile_number":"+15551234567"}'
```

Add the two workspace headers to all following examples. Legacy documents are
preserved but assigned to an inaccessible `legacy` scope during migration.

## Upload a PDF

**POST** `/api/documents/upload` — multipart form field `file`.

```json
{"document_id":"<uuid>","filename":"report.pdf","status":"queued"}
```

Returns `202`. Processing continues in the background. The upload must have a
`.pdf` filename, a PDF signature, and fit within `MAX_UPLOAD_BYTES`.

Possible errors: `400` invalid file, `413` too large, `500` storage failure.

```bash
curl -X POST http://localhost:8000/api/documents/upload \
  -F "file=@report.pdf;type=application/pdf"
```

## List documents

**GET** `/api/documents` — optional `limit` (1–100, default 50) and `offset`
(default 0).

```json
{"documents":[{"document_id":"<uuid>","filename":"report.pdf","status":"completed","created_at":"2026-01-01T12:00:00+00:00","updated_at":"2026-01-01T12:00:02+00:00","error":null,"page_count":2,"chunk_count":4}]}
```

Possible errors: `500` database failure.

```bash
curl "http://localhost:8000/api/documents?limit=20&offset=0"
```

## Get processing status

**GET** `/api/documents/{document_id}/status`.

```json
{"document_id":"<uuid>","filename":"report.pdf","status":"completed","error":null,"page_count":2,"chunk_count":4}
```

Statuses are `queued`, `processing`, `completed`, and `failed`. `error` is
populated when processing fails or when OCR could not read one or more scanned
pages or semantic embeddings are unavailable. A document with no extractable
text is `failed`, not `completed`. Possible errors: `404` unknown document.

```bash
curl http://localhost:8000/api/documents/DOCUMENT_UUID/status
```

## Reprocess an uploaded PDF

**POST** `/api/documents/{document_id}/reprocess` — no request body.

Re-extracts and re-indexes the original stored PDF using the existing document
ID. The previous page/chunk index is replaced after extraction; if extraction
produces no chunks, the document is marked `failed` and its empty-text pages
remain available for diagnosis.

```json
{"document_id":"<uuid>","filename":"report.pdf","status":"queued"}
```

Returns `202`. Possible errors: `404` unknown document, `409` processing is
already queued/in progress or the stored PDF is missing.

```bash
curl -X POST http://localhost:8000/api/documents/DOCUMENT_UUID/reprocess
```

## Get document summary

**GET** `/api/documents/{document_id}/summary`.

```json
{
  "document_id":"<uuid>",
  "summary_type":"extractive_fallback",
  "claims":[
    {
      "claim":"Revenue increased by 12% last year. [S1]",
      "sources":[{"document_id":"<uuid>","document":"report.pdf","page":2,"text":"Revenue increased by 12% last year."}]
    }
  ]
}
```

When `AI_API_KEY` is configured, `summary_type` is `ai_generated`; every claim
must carry valid `[S#]` citations. If the key is absent or the provider fails,
times out, or returns invalid citations, the summary uses cited extractive
claims. Possible errors: `404` unknown document, `409` processing has not
completed or the document has no extracted text.

```bash
curl http://localhost:8000/api/documents/DOCUMENT_UUID/summary
```

## Ask a question

**POST** `/api/chat/ask`.

Request:

```json
{"question":"What was the revenue increase?","document_ids":["<uuid>"],"top_k":5}
```

`document_ids` is optional (search all completed documents); `top_k` defaults
to 5 and must be 1–20.

Response:

```json
{
  "answer":"Revenue increased by 12% last year. [S1]",
  "answer_type":"extractive_fallback",
  "sources":[{"document_id":"<uuid>","document":"report.pdf","page":2,"text":"Revenue increased by 12% last year."}]
}
```

If evidence is insufficient, `answer_type` is `insufficient_evidence`, the
answer explains that the documents do not contain enough information, and
`sources` is empty. Possible errors: `404` unknown requested document, `422`
invalid request. If the configured AI provider fails, times out, or returns
invalid citations, the endpoint falls back to cited extractive evidence.

```bash
curl -X POST http://localhost:8000/api/chat/ask \
  -H "Content-Type: application/json" \
  -d '{"question":"What was the revenue increase?","top_k":5}'
```

## Search

**POST** `/api/search`.

Request:

```json
{"query":"revenue increase","document_ids":["<uuid>"],"top_k":10}
```

`document_ids` is optional; `top_k` defaults to 10 and must be 1–50.

Response:

```json
{
  "query":"revenue increase",
  "retrieval":["keyword","semantic"],
  "results":[
    {"score":0.84,"source":{"document_id":"<uuid>","document":"report.pdf","page":2,"text":"Revenue increased by 12% last year."}}
  ]
}
```

The `semantic` retrieval label is included only when a Sentence Transformers
model successfully generated and searched embeddings. Embeddings are stored
with chunks in SQLite and cosine-scored for semantic retrieval (FAISS is not
used by this backend). If embeddings are unavailable, keyword search remains
available. Exact duplicate passage text is collapsed across uploaded
documents so repeated uploads do not consume the result limit; each returned
source still identifies a real matching document and page. Possible errors:
`404` unknown requested document, `422` invalid request.

```bash
curl -X POST http://localhost:8000/api/search \
  -H "Content-Type: application/json" \
  -d '{"query":"revenue increase","top_k":10}'
```

## Compare documents

**POST** `/api/compare`.

Request:

```json
{"document_ids":["<uuid-1>","<uuid-2>"]}
```

At least two distinct, completed document IDs are required.

Response:

```json
{
  "conflicts":[
    {
      "reason":"The passages state different numeric values for overlapping information.",
      "sources":[
        {"document_id":"<uuid-1>","document":"a.pdf","page":1,"text":"Revenue was 10 million in 2024."},
        {"document_id":"<uuid-2>","document":"b.pdf","page":3,"text":"Revenue was 12 million in 2024."}
      ]
    }
  ]
}
```

This MVP reports only heuristic possible disagreements (different numeric
values in lexically overlapping passages or opposite explicit negation). It
does not assert that a conflict is factually established. Possible errors:
`404` unknown document, `409` a document is not ready, `422` fewer than two
distinct IDs.

```bash
curl -X POST http://localhost:8000/api/compare \
  -H "Content-Type: application/json" \
  -d '{"document_ids":["<uuid-1>","<uuid-2>"]}'
```
