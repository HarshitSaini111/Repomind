<div align="center">

<img src="docs/assets/hero.svg" alt="RepoMind: ask a question about a GitHub repository and get an answer that cites the exact file and lines" width="100%" />

<br/><br/>

<a href="https://repomind-o0i2.onrender.com"><img src="https://img.shields.io/badge/▶_Try_it_live-repomind--o0i2.onrender.com-FF4D9D?style=for-the-badge&labelColor=070509" alt="Try RepoMind live" /></a>

<br/>

![Python](https://img.shields.io/badge/Python-3.11%2B-070509?style=flat-square&logo=python&logoColor=FF78B7)
![FastAPI](https://img.shields.io/badge/FastAPI-070509?style=flat-square&logo=fastapi&logoColor=FF78B7)
![React](https://img.shields.io/badge/React_18-070509?style=flat-square&logo=react&logoColor=FF78B7)
![Gemini](https://img.shields.io/badge/Gemini-070509?style=flat-square&logo=googlegemini&logoColor=FF78B7)
![SQLite](https://img.shields.io/badge/SQLite_FTS5-070509?style=flat-square&logo=sqlite&logoColor=FF78B7)
![Tests](https://img.shields.io/badge/tests-149_passing-070509?style=flat-square&logo=pytest&logoColor=34D399)
![License](https://img.shields.io/badge/license-MIT-070509?style=flat-square)

### Paste a GitHub URL → ask anything → get answers with clickable `file:line` sources.

RepoMind indexes a public repo with real line numbers and answers with Gemini.
Every citation is checked against the code before you see it. **No sign-up.**

[What it does](#what-it-does) · [How it works](#how-it-works) · [Architecture](#architecture) · [Screenshots](#screenshots) · [Quickstart](#quickstart) · [Security](#security) · [API](#api) · [Limits](#honest-limits)

</div>

<br/>

<table>
<tr>
<td width="33%" valign="top"><h3>🔎 Grounded answers</h3>Hybrid search (BM25 + vectors) finds the right code; every answer links to the exact lines, and fake citations are dropped by the server.</td>
<td width="33%" valign="top"><h3>🧭 Seven workspaces</h3>Chat, Overview, Code Explorer, Investigate, API routes, Dependencies and a Docs generator, all from one index.</td>
<td width="33%" valign="top"><h3>🛡️ Safe by design</h3>GitHub-only downloads, tar-bomb limits, no path traversal, rate limits, and repo code is never executed.</td>
</tr>
</table>

<p align="center"><img src="docs/screenshots/chat-citations.jpg" alt="RepoMind chat: an answer about itsdangerous with a citation to signer.py lines 182-213 highlighted in the source panel" width="100%" /></p>


## What it does

| Module | What you get | Where the data comes from |
|---|---|---|
| **Chat** | Answers with `file:start–end` citations you can click to open the exact highlighted lines | Hybrid retrieval → Gemini → server-side citation check |
| **Overview** | Languages, frameworks, entry points, modules, a summary | Index stats ("confirmed") + Gemini summary ("inferred"), kept apart |
| **Code Explorer** | File tree, search, read-only source viewer, symbols / imports / chunks per file | SQLite index; Python `ast` and regex symbol parsers |
| **Investigate** | A step-by-step trace of how a feature works across files | Retrieval + 1-hop import expansion → Gemini → each step checked against the evidence |
| **API Explorer** | HTTP routes with method, path, handler and source excerpt | Static parsing for FastAPI, Flask (including blueprint `url_prefix`), Django, Express, Next.js, Go, Spring |
| **Dependencies** | Packages per manifest, where they are imported, internal import links | `package.json`, `requirements*.txt`, `pyproject.toml` (PEP 621/735, Poetry), `pom.xml`, `go.mod`, `Cargo.toml`, `composer.json` |
| **Docs generator** | 8 kinds of Markdown docs (overview, architecture, API, onboarding, …) to copy or download | Built from the facts above, then polished by Gemini; it never writes to the repository |

Tested end to end on real repositories:

| Repository | Files indexed | Chunks | Real embeddings | Index time | Chat answer |
|---|---|---|---|---|---|
| [`pallets/itsdangerous`](https://github.com/pallets/itsdangerous) | 20 | 28 | 28 / 28 | < 8 s | ~3 s, cited `timed.py` L138–L154 (the expiry check) |
| [`miguelgrinberg/microblog`](https://github.com/miguelgrinberg/microblog) | 56 | 62 | 62 / 62 | < 10 s | ~3 s; API Explorer found 35 routes incl. `/api/tokens` |

## How it works

<p align="center"><img src="docs/assets/how-it-works.svg" alt="Indexing: GitHub URL, validate, fetch, extract, filter, chunk, embed, index into SQLite FTS5 and ChromaDB. Asking: question, hybrid retrieval with BM25 and vectors fused by RRF, Gemini, citation verifier, answer with verified file:line sources." width="100%" /></p>

| | Step | What happens |
|:-:|---|---|
| **1** | **Paste a URL** | `https://github.com/owner/repo` is checked against a strict pattern; private repos and non-GitHub hosts are refused. |
| **2** | **Indexing (seconds)** | The repo is downloaded once, filtered to source files, cut into 120-line chunks with real line numbers, embedded, and stored in SQLite FTS5 + ChromaDB. |
| **3** | **Ask** | The best 10 chunks (keyword + meaning) go to Gemini as untrusted data. Its citations are checked against the index, then shown as clickable chips. |

<details>
<summary><b>The 7 indexing stages and the answer pipeline, in detail</b></summary>

<br/>

**Indexing** runs in a background thread pool, and the UI polls the stage. There are seven stages:

1. **Validate.** Only `https://github.com/<owner>/<repo>` is accepted. Metadata comes from the GitHub API, and private repos are refused.
2. **Fetch.** The branch tarball is downloaded under a byte cap and a wall-clock limit, and every redirect hop is checked against a GitHub host allow-list.
3. **Extract.** Only regular files are written. Links, devices and `..` paths are dropped, and there are limits on uncompressed size and number of entries.
4. **Filter.** Source and config files are kept; `node_modules`, `dist`, lock files, `.env*`, keys and binaries are skipped. Secret-looking strings (AWS, GitHub, Google, OpenAI and Slack tokens, private keys) become `[REDACTED_SECRET]`.
5. **Chunk.** Overlapping 120-line windows (20 lines of overlap). Each chunk keeps the exact line numbers it came from.
6. **Embed.** `gemini-embedding-001` at 768 dimensions, with `taskType` set for documents and queries. If a batch fails, those chunks stay searchable by keyword only. Fake vectors are never stored.
7. **Index.** Chunks go to SQLite + FTS5 for BM25 and to ChromaDB (cosine HNSW).

**Answering a question:**

- **Hybrid retrieval.** The top 8 vector hits and the top 8 BM25 hits are merged with reciprocal rank fusion (`Σ 1/(60+rank)`), keeping the top 10. If the query can't be embedded, retrieval falls back to keyword search alone.
- **Prompt.** Each chunk is sent with its real line numbers inside a `<source id path lines>` block. The rules go in Gemini's `systemInstruction` and say that text in `<source>` is data, not instructions.
- **Model output.** Gemini returns JSON: `answer`, `citations: [{id, start_line, end_line}]`, `insufficient_context`.
- **Citation check.** Unknown chunk IDs are dropped. A narrowed line range is kept only if it falls inside the chunk's real range, and the snippet is cut from the stored source.
- **No model available.** If there is no key, the quota is used up or Gemini is down, the answer says so and lists the retrieved sections as search results. It doesn't invent an answer.

</details>

## Architecture

One FastAPI process serves the API and the built React app. Everything RepoMind stores lives on one disk: SQLite for files, chunks, FTS5 and chats, and an embedded ChromaDB for vectors.

```mermaid
flowchart LR
    U(["Browser<br/>React 18 + Vite"]) -- "/api + X-Client-Id" --> API

    subgraph S["RepoMind server · one container"]
        API["FastAPI<br/>rate limit · CORS · headers"]
        W["Indexing worker<br/>7 stages, thread pool"]
        R["Retrieval<br/>BM25 + vectors → RRF"]
        V["Citation verifier"]
        I["Intelligence<br/>overview · routes · deps · docs"]
        API --> W
        API --> R --> V
        API --> I
    end

    subgraph D["Persistent disk /app/data"]
        DB[("SQLite WAL<br/>files · chunks · FTS5 · chats")]
        CH[("ChromaDB<br/>cosine HNSW")]
    end

    W -- "tarball, GitHub hosts only" --> GH[["GitHub"]]
    W -- "embed chunks" --> GM[["Gemini API"]]
    W --> DB & CH
    R --> DB & CH
    R -- "answer as JSON" --> GM
    I --> DB
```

What happens when you ask a question:

```mermaid
sequenceDiagram
    autonumber
    participant B as Browser
    participant A as FastAPI
    participant X as SQLite FTS5 + Chroma
    participant G as Gemini
    B->>A: POST /api/chat {question}
    A->>G: embed the question
    A->>X: top 8 by BM25, top 8 by vector
    X-->>A: chunks with real line numbers
    A->>A: reciprocal rank fusion, keep 10
    A->>G: chunks as untrusted source blocks + rules
    G-->>A: JSON {answer, citations[id, lines]}
    A->>A: drop unknown ids, clamp lines to the chunk
    A->>X: save answer + verified citations
    A-->>B: answer + clickable file:line chips
```

### Tech stack

| Layer | What | Why |
|---|---|---|
| Frontend | React 18, Vite, Tailwind, Framer Motion, react-markdown | Fast dev server, small build, readable markdown answers |
| API | FastAPI, Pydantic, SQLAlchemy 2 | Typed requests with length limits, auto docs at `/docs` |
| Keyword search | SQLite FTS5 (BM25) in WAL mode | No extra server; exact identifiers like `check_password` match |
| Vector search | ChromaDB embedded, cosine HNSW | Semantic matches without running a separate database |
| LLM | Gemini (`gemini-flash-lite-latest`, `gemini-embedding-001`) | JSON output and task-typed embeddings; key sent in a header |
| Deploy | One Docker image, non-root, Render Blueprint | API + SPA on one URL, data on a persistent disk |

## Screenshots

| | |
|---|---|
| <img src="docs/screenshots/overview.jpg" alt="Overview of pallets/itsdangerous: 20 files, 28 chunks, 15 dependencies, confirmed facts and inferred architecture" /> | <img src="docs/screenshots/code-explorer.jpg" alt="Code explorer showing timed.py with its parsed symbols" /> |
| **Overview.** Index facts and AI inference are kept apart | **Code Explorer.** Read-only source with parsed symbols |
| <img src="docs/screenshots/api-explorer.jpg" alt="API explorer listing 35 Flask routes of microblog with handler and source excerpt" /> | <img src="docs/screenshots/landing.jpg" alt="RepoMind landing page" /> |
| **API Explorer.** Flask blueprint prefixes resolved (`/api/tokens`) | **Landing.** Paste a URL to start |

## Quickstart

**You need** Python 3.11+, Node 20+ and a [Gemini API key](https://aistudio.google.com/apikey). Without a key, indexing, the explorer, the API and dependency views and keyword search still work, and the AI features say they are unavailable.

```bash
git clone https://github.com/HarshitSaini111/RepoMind.git
```

```bash
cd RepoMind && cp backend/.env.example backend/.env
```

Put your `GEMINI_API_KEY` in `backend/.env`, then start both servers:

```bash
./start.sh
```

That gives you the UI on http://localhost:5173 and the API on http://localhost:8000, with Swagger at `/docs`. In development, Vite proxies `/api` to the backend, so the browser never makes a cross-origin call.

<details>
<summary>Manual setup / Docker</summary>

```bash
cd backend && python3 -m venv .venv && .venv/bin/pip install -r requirements.txt
```

```bash
cd backend && .venv/bin/uvicorn app.main:app --port 8000
```

```bash
cd frontend && npm install && npm run dev
```

Single container: the API serves the built SPA and runs as a non-root user.

```bash
docker build -t repomind . && docker run -p 8000:8000 --env-file backend/.env -v repomind-data:/app/data repomind
```

**Deploy on Render.** The repo has a [render.yaml](render.yaml) Blueprint: one Docker web service on the free plan. In Render, choose *New → Blueprint*, pick this repo, and fill in `GEMINI_API_KEY` (and optionally `GITHUB_TOKEN`) when asked. The free plan has no disk, so indexed repos and chats are lost on every restart and the app sleeps after 15 idle minutes; switch to `plan: starter` with a disk at `/app/data` (commented in render.yaml) to keep data.
</details>

### Environment variables

| Variable | Default | Purpose |
|---|---|---|
| `GEMINI_API_KEY` | *(empty)* | Chat, investigate, summaries, embeddings. Sent as the `x-goog-api-key` header |
| `GEMINI_MODEL` | `gemini-flash-lite-latest` | Generation model; falls back to `gemini-2.5-flash` and then `gemini-flash-latest` |
| `GEMINI_EMBEDDING_MODEL` / `EMBEDDING_DIMENSIONS` | `models/gemini-embedding-001` / `768` | Vectors |
| `GITHUB_TOKEN` | *(empty)* | Optional. Raises the GitHub API limit from 60 to 5000 requests/hour |
| `DATABASE_URL` | `sqlite:///./repomind.db` | A relative path resolves against `backend/`, not the current directory |
| `CHROMA_PERSIST_DIRECTORY`, `TEMP_REPOSITORY_DIRECTORY` | `../data/chroma`, `../data/temp` | Storage |
| `FRONTEND_ORIGIN` | `http://localhost:5173` | CORS allow-list, comma-separated (`*` is ignored) |
| `ARCHIVE_MAX_MB`, `MAX_EXTRACTED_MB`, `MAX_ARCHIVE_MEMBERS` | `100`, `300`, `50000` | Download and extraction limits |
| `MAX_FILES`, `MAX_FILE_KB`, `MAX_TOTAL_CONTENT_MB` | `2000`, `500`, `30` | What gets indexed |
| `DOWNLOAD_TIMEOUT_SECONDS`, `INDEX_TIMEOUT_SECONDS` | `120`, `900` | Wall-clock limits |
| `RATE_LIMIT_*_PER_MIN` | analyze `5`, llm `20`, default `240` | Per-IP limits |
| `TRUST_PROXY_HEADERS` | `false` | Use `X-Forwarded-For` for the client IP; turn on only behind your own proxy |

## Security

RepoMind downloads code written by strangers and sends parts of it to an LLM, so the security review found and fixed
19 issues. **[SECURITY.md](SECURITY.md)** has the full list, the threat model and the dependency audit. In short:

- **No SSRF.** URLs must match a strict `github.com/<owner>/<repo>` pattern (`../..` used to get through). Outbound URLs are rebuilt from `quote()`d parts, and an httpx hook blocks any redirect hop that leaves GitHub.
- **Download and extraction limits:** compressed and uncompressed size, number of entries, per-file size, and wall-clock time for both the download and the whole pipeline.
- **No path traversal.** The code explorer reads from the SQLite index by exact path and never from disk. `..` and absolute paths are rejected.
- **Repository code is never executed.** It is only read and parsed (`ast.parse`, regex). Nothing is imported, built or installed.
- **Secrets only from the environment.** The Gemini key is sent in a header, not the URL. No key is in the frontend. Secret files and secret-looking values are kept out of the index.
- **Prompt injection.** Repository text is wrapped as untrusted `<source>` data, and tag-like text inside it is escaped. Citations and investigate steps are checked against the index.
- **Rate limits, locked CORS** (allowed origins only, no credentials), **generic 500s**, **validation errors that don't echo the input**, `nosniff` / `DENY` headers.
- **No sign-in, private chats anyway.** Anyone can use RepoMind. Each browser gets a random id (`X-Client-Id`, kept in `localStorage`) and sees only its own conversations; a malformed id gets a 422.
- **Dependency audit:** `npm audit` reports 0 (react-router 7, Vite 8). `pip-audit` reports advisories in `chromadb` and `orjson` with no fixed release yet; they affect Chroma's HTTP server, which RepoMind does not run (reasons in SECURITY.md).

## Tests

```bash
cd backend && .venv/bin/python -m pytest -q
```

```
149 passed in 1.0s
```

The suite runs on a throwaway SQLite + Chroma with no API keys, so it never touches your data or the network.

- **[test_pipeline.py](backend/tests/test_pipeline.py)** runs the full 7-stage pipeline on a real tarball served through a mock GitHub. It covers filtering, redaction, FTS5 + vector retrieval, keyword-only fallback, and chat citations whose lines match what the code explorer serves.
- **[test_security.py](backend/tests/test_security.py)** has 60 tests: 21 malicious URLs, redirect-off-GitHub, size limits, tar bomb, member count, FIFO/setuid entries, traversal on both explorer endpoints, rate limits, CORS, error hygiene, per-browser conversation privacy, prompt framing, the key-in-header check, citation narrowing, stripping of leaked chunk ids, and investigate-step checks.
- The existing suites cover chunking, file filtering, retrieval/RRF, chat and the intelligence endpoints.

Frontend: `npm run build` passes. The frontend is plain JSX, so there is no TypeScript type-check to run.

## API

Interactive docs at `/docs`. Main routes:

| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/api/repositories/analyze` | Validate a GitHub URL and start indexing (202) |
| `GET` | `/api/repositories/{id}/status` | Stage, file and chunk counts, `embedded_chunks` |
| `GET` | `/api/repositories/{id}/overview` | Languages, frameworks, entry points, modules, summary |
| `GET` | `/api/repositories/{id}/files` · `/files/content` · `/files/inspect` | Tree, line-range source, symbols/imports/chunks |
| `GET` | `/api/repositories/{id}/symbols` | Search symbols across files |
| `POST` | `/api/repositories/{id}/investigate` | Multi-file investigation with checked steps |
| `GET` | `/api/repositories/{id}/api-routes` | Discovered HTTP routes |
| `GET` | `/api/repositories/{id}/dependencies` | Manifests, packages, usage, internal imports |
| `POST` | `/api/repositories/{id}/documentation/generate` | One of 8 doc types as Markdown |
| `POST` | `/api/chat` | Ask a question; returns `answer`, verified `citations`, `insufficient_context` |
| `GET/PATCH/DELETE` | `/api/conversations/{id}` | Your own conversations only |

## Project layout

```text
backend/app/
  api/routes/       repositories, intelligence, chat, health
  core/             config (env + limits), database (SQLite WAL + FTS5 + mini-migrations), rate_limit
  services/         github (validate/download/extract) · file_filter · chunking · embedding · vector (Chroma)
                    retrieval (RRF) · gemini · chat (citation verifier) · investigation · overview
                    api_discovery · dependency · symbol · documentation
  workers/          indexing_worker (7-stage pipeline, deadline, cleanup)
  prompts/          repository_assistant.txt
backend/tests/      pytest suite (isolated via conftest.py)
frontend/src/       React 18 + Vite + Tailwind + Framer Motion; pages/ (Home, Indexing, Chat workspace)
docs/               animated hero + how-it-works SVGs, screenshots
```

## Honest limits

- **Chunks are line windows, not syntax-aware.** A long function can span two chunks. Citations are narrowed inside a chunk but never cross chunk boundaries.
- **Route and symbol discovery is static.** It reads decorators and patterns, so routes registered at runtime, through custom routers or via metaprogramming are missed. The API Explorer says when coverage is partial.
- **Investigate expands imports one hop only,** within 14 chunks. It traces through code it was shown, not through the whole program.
- **Answers are only as good as retrieval.** If the right chunk isn't in the top 10, Gemini can only say so (`insufficient_context`). Citations are checked; the wording of the answer is not.
- **One machine.** SQLite, embedded Chroma, an in-process thread pool and in-memory rate limits. Scaling out would need Postgres, a Chroma server or pgvector, a task queue and Redis.
- **Repositories are shared** between all users of a deployment; only conversations are private. Public repos only.

## Author

Built by **Harshit Saini** · [GitHub @HarshitSaini111](https://github.com/HarshitSaini111)

If RepoMind helped you understand a codebase, a ⭐ on the repo is appreciated.

## License

MIT © 2026 Harshit Saini
