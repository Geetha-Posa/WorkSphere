# WorkSphere OCR Service

FastAPI microservice wrapping IBM Docling (`DocumentConverter` with RapidOCR support) to convert uploaded PDF, Office, and scanned image documents into Markdown text.

## Prerequisites & Notes

* **Python 3.12 is recommended.** Python 3.13+ can trigger native source-build errors for Docling dependencies on Windows.
* **Environment variables:** This service does not currently use any environment variables.
* **First-run model download:** On first startup or first request, Docling downloads OCR and layout models. This can take **10+ minutes** depending on network speed.
* **OneDrive performance:** Storing `venv/` inside a OneDrive-synced directory slows `pip install` and file operations significantly. Keep `venv/` and `__pycache__/` out of Git (already listed in `ocr-service/.gitignore`).

## Setup

### Windows (PowerShell / Command Prompt)

```powershell
cd ocr-service
py -3.12 -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

### macOS / Linux

```bash
cd ocr-service
python3.12 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
```

## Start the Service

```bash
uvicorn main:app --port 8001
```

Interactive OpenAPI documentation is available at `http://localhost:8001/docs` while the server is running.

## Endpoints

### `GET /health`

Returns `200 {"status": "ready"}` once `DocumentConverter` models have finished loading in FastAPI's `lifespan` hook, or `503 {"status": "loading"}` while initializing.

### `POST /extract`

Accepts a `multipart/form-data` upload under the `file` field, saves it temporarily with its original extension, runs `converter.convert(...)`, and returns Markdown text.

**Example request:**

```bash
curl -X POST http://localhost:8001/extract \
  -F "file=@./sample-spec.pdf"
```

**Example success response (`200`):**

```json
{
  "success": true,
  "text": "# Project Spec\n\nBuild authentication endpoints..."
}
```

**Example error response (`400` or `503`):**

```json
{
  "success": false,
  "error": "Error message details"
}
```
