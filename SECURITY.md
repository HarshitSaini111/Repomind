# RepoMind security review

RepoMind downloads code that strangers wrote, stores it and sends parts of it to an LLM. This file lists what an attacker can control, what was found when the project was reviewed (December 2026), what was changed, and what is still open. Each fix has a test in [`backend/tests/test_security.py`](backend/tests/test_security.py) or [`backend/tests/test_pipeline.py`](backend/tests/test_pipeline.py).

## What an attacker controls

| Input | Where it lands |
|---|---|
| The repository URL | GitHub API calls, the archive download |
| Every file in the repository: names, sizes, content, symlinks, tar headers | disk (temporarily), SQLite, Chroma, LLM prompts, the browser |
| Chat, investigate and docs requests | LLM prompts, SQLite |
| Path, query and ID parameters | SQL lookups and the code explorer |

## Findings and fixes

| # | Finding (before) | Severity | Fix |
|---|---|---|---|
| 1 | **The URL check accepted `https://github.com/../..`.** The owner/repo regex allowed names made only of dots, so `api.github.com/repos/../..` turned into the GitHub API root. A repository row was created and indexing started. | High | The owner must start with a letter or digit. `.` and `..` are rejected as names. The pattern is anchored with `\Z`, so a trailing newline doesn't match. URLs longer than 200 characters are rejected. Every outbound URL is rebuilt from `quote()`d parts. The user's URL is never fetched. |
| 2 | **Redirects could lead off GitHub.** The archive download used `follow_redirects=True` and never checked the target. | High | An httpx `request` event hook runs before every hop. Anything other than `https://github.com` or `https://codeload.github.com` is refused before a connection is made. |
| 3 | **Tar bomb / disk exhaustion.** The compressed download was capped at 100 MB, but the extracted size wasn't capped, and there was no limit on the number of entries. | High | The total uncompressed size is capped (`MAX_EXTRACTED_MB`) and so is the number of entries (`MAX_ARCHIVE_MEMBERS`). Files over `MAX_FILE_KB` are never written to disk. Only regular files and directories are extracted; FIFOs, devices and links are skipped. Permission bits are reset to 644/755. The stdlib `filter="data"` runs as a second check. |
| 4 | **No time limit** on the download or the whole pipeline. A slow server could keep a worker busy forever. | Medium | `DOWNLOAD_TIMEOUT_SECONDS` sets a wall-clock limit for the download and `INDEX_TIMEOUT_SECONDS` for the pipeline, both checked between files and batches. Partial archives and the extraction folder are always deleted. |
| 5 | **The Gemini API key was sent in the URL** (`?key=...`), where proxies, logs and exception messages can record it. | Medium | The key is sent in the `x-goog-api-key` header for both generation and embeddings. |
| 6 | **Hard-coded JWT secret** (`repomind-secret-key-production-safe-2024`) in `config.py`. Anyone who read the source could forge tokens. | High | Sign-in was removed entirely (see 7), so there is no JWT and no secret left to leak. |
| 7 | **Sign-in protected nothing, and anyone could read, rename or delete any conversation.** `GET /repositories/{id}/conversations` listed every user's chats. | High | Sign-in was removed: the app is open to anyone. Each browser sends a random UUID in `X-Client-Id` and conversations are scoped to it; someone else's conversation returns 404, and a malformed id returns 422. |
| 8 | **Prompt injection from repository content.** Code was pasted into the prompt next to the instructions. Investigate, overview and docs had only a one-line warning, and chat had none. | Medium | The rules go in Gemini's `systemInstruction`. Repository text sits inside `<source>` blocks, and any `</source>`, `<system>` or `<instructions>` tags inside that text are escaped, so a file cannot close the data block. Every prompt says that text in `<source>` is untrusted data. |
| 9 | **Made-up citations.** If the model cited nothing, the server added the first three retrieved chunks as citations anyway. If the LLM failed, a fake "I reviewed the repository…" answer was shown. | Medium | Citations come only from the model and are then checked: unknown chunk IDs are dropped, and narrowed line ranges are kept only if they fall inside the chunk. If the model is unavailable, the answer says so and lists the retrieved sources as search results. |
| 10 | **Fake embeddings.** When there was no API key or the quota ran out, hashed bag-of-words vectors were mixed into the same Chroma collection as real embeddings, which quietly broke cosine search. | Medium | A failed embedding returns `None`. That chunk is not added to Chroma and can still be found with FTS5 keyword search. A query without an embedding skips the vector half. `embedded_chunks` is reported for each repository. |
| 11 | **Unverified "confirmed" claims.** Investigate steps marked by the LLM as "confirmed", and the overview's "confirmed facts", were accepted as given. | Low | A step stays `confirmed` only if its file and lines fall inside a chunk the model was actually shown. Otherwise the lines are removed and the step becomes `inferred`. The overview's confirmed facts come only from the index. |
| 12 | **Error messages leaked internal details.** `repo.error_message = str(e)` showed raw exception text to the user. The 422 handler repeated the submitted input. There was no catch-all handler. | Low | Our own limit errors are shown as they are. Anything else becomes "internal error". Validation errors show the field and the reason only. A global handler returns a generic 500 and logs the traceback on the server. |
| 13 | **No rate limiting.** | Medium | A per-IP sliding window: analyze 5/min, LLM endpoints 20/min, everything else 240/min. The response is a 429 with `Retry-After`. `X-Forwarded-For` is trusted only when `TRUST_PROXY_HEADERS=true`. |
| 14 | **Wide-open CORS:** `allow_methods=*`, `allow_headers=*`, `allow_credentials=True`. | Low | Only the configured origins are allowed, `*` is ignored, and only the methods and headers the SPA uses (`Content-Type`, `X-Client-Id`) are listed. Credentials are off; nothing uses cookies. |
| 15 | **bcrypt's 72-byte limit.** A long password caused a 500 with bcrypt 5. | Low | Gone with sign-in. Request fields (message, title, URL) have length limits. |
| 16 | **Chunk line numbers could shift.** `.strip()` removed leading blank lines from a chunk while keeping `start_line`, so citations pointed at the wrong lines. | Low (correctness) | Chunks are only `rstrip()`ped. A test checks that cited lines match what the code explorer serves. |
| 17 | The Vite dev server listened on `0.0.0.0`, and uvicorn in `start.sh` did too. | Low | Both now bind to localhost. |
| 18 | The Docker image ran as root. | Low | It now runs as an unprivileged `repomind` user that can write only to `data/`. |
| 19 | Stale analysis caches survived a re-index. | Low | Cache rows are cleared when a repository is re-indexed, and the cache key versions were bumped. |

### Already handled correctly before the review (kept, now with tests)

- **Path traversal in the code explorer.** Files are served from the SQLite index by exact `(repository_id, file_path)` match and never from the filesystem. `..` and absolute paths are rejected first.
- **Repository code is never executed.** Indexing only reads text. Python symbols come from `ast.parse` (parsing only), other languages from regexes. Nothing is imported, built or installed.
- **Secret files are excluded and secret values redacted before indexing:** `.env*`, keys and keystores are filtered out, and AWS, GitHub, Google, OpenAI and Slack token patterns become `[REDACTED_SECRET]`.
- **Symlinks, hard links, absolute paths and `..` in tar entries** are rejected during extraction.
- **SQL is parameterised.** FTS5 queries are reduced to quoted alphanumeric tokens.
- **Markdown from the LLM is rendered with `react-markdown`** without `rehype-raw`, so raw HTML is not rendered and `javascript:` links are stripped.

## Dependency audit (December 12, 2026)

```
$ pip-audit -r backend/requirements.txt
chromadb 1.5.9  PYSEC-2026-311, -3813, -3814, -3815   (no fixed version released)
orjson   3.13.0 PYSEC-2026-4403, -4404, -4405, -4406  (no fixed version released; pulled in by chromadb)

$ npm audit            # after upgrading react-router-dom 6 -> 7.18.7 and vite 5 -> 8.4.2
found 0 vulnerabilities
```

**Why the remaining Python advisories are accepted for now:**

- The four ChromaDB advisories affect the **Chroma HTTP server**: tenant/RBAC checks and `trust_remote_code` model loading over `/api/v2/...`. RepoMind uses the embedded `PersistentClient` inside the API process. No Chroma server runs or is exposed, and no embedding function is configured, because vectors come from Gemini. None of the affected code paths can be reached.
- The orjson advisories involve `orjson.dumps` of specially shaped lists, `loads` of released memoryviews, and hash-colliding object keys. RepoMind never calls orjson itself; Chroma uses it internally. Repository text reaches Chroma only as document strings and fixed-shape metadata. This is a low risk, not zero.
- **Action:** upgrade `chromadb`/`orjson` as soon as fixed releases exist (`pip-audit` will show it).

## Known limitations (not fixed)

- **Rate limits are in-memory, per process.** With several workers or replicas, each one keeps its own count. Use Redis if you scale out.
- **No repository allow-list or quota per user.** Anyone who can reach the API can index any public repo, within the rate limits and size limits. For a public deployment, put the API behind a proxy with its own auth and limits.
- **Repositories and their indexes are shared by all users.** Only conversations are private. That fits public repos, but don't index anything you wouldn't publish.
- **Prompt-injection defences reduce risk; they don't remove it.** A carefully written file can still bias an answer. Citations are checked against the index, but the prose of an answer is not.
- **Secret redaction is pattern-based.** Unusual secret formats in a public repo can still end up in the index. They were already public on GitHub, but they will be sent to the LLM.
- **The browser id is a bearer value, not a secret login.** Anyone who copies a browser's `repomind_client_id` from `localStorage` can read its chats. Clearing site data starts a fresh, empty history. Fine for an open tool; add real accounts if chats ever hold sensitive data.
