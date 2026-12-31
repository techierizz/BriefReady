# BriefReady

**Turn vague client requests into evidence-backed project briefs.**

BriefReady is a stateless, evidence-first brief review workbench built for freelancers, agencies, and product teams. Paste a raw client message and BriefReady separates what is **Confirmed** (explicitly stated and quote-verified), **Unclear** (mentioned with vague or subjective wording), and **Missing** (not stated at all)—quoting the original request verbatim, flagging unverified AI extractions in a quarantine tray, and generating an editable deliverables checklist, prioritised client questions, and a downloadable PDF brief.

No login screen. No empty dashboard. No fabricated scope.

---

## Table of Contents

- [Why BriefReady](#why-briefready)
- [Core Features](#core-features)
- [How It Works](#how-it-works)
- [Tech Stack](#tech-stack)
- [Getting Started (Local Development)](#getting-started-local-development)
- [API Reference](#api-reference)
- [Security & Privacy](#security--privacy)
- [Project Structure](#project-structure)
- [Roadmap](#roadmap)
- [Team](#team)

---

## Why BriefReady

Most scope creep starts before work begins—with messages like *"Build a modern website quickly."* Generic summarisers silently turn vague wishes into firm promises, leaving teams to absorb unspoken features, timelines, and budget gaps.

BriefReady enforces a strict **3-status evidence model** across **10 scoping dimensions**:

| Status | Rule |
| :--- | :--- |
| **Confirmed** | Explicitly stated in the source message **and** matched verbatim back to raw character offsets (or backed by a user-entered follow-up clarification note). |
| **Unclear** | Mentioned in the source message with a verified quote, but uses subjective, relative, or incomplete wording (e.g., *"modern"*, *"quickly"*, *"mobile-friendly"*). |
| **Missing** | Not stated anywhere in the request. Explicitly marked **"To be confirmed"** instead of guessed. |

**The 10 Audited Dimensions:**
1. Target audience
2. Deliverables & scope count
3. Essential features
4. Budget / commercial range
5. Timeline & launch date
6. Content, assets & approver
7. Acceptance criteria
8. Responsibilities
9. Constraints
10. Dependencies

---

## Core Features

- **Side-by-Side Verbatim Source Viewer** — Sticky original request panel with filter layers and bidirectional click-to-highlight showing exact raw `[start, end]` character offsets.
- **Fail-Closed Evidence Quarantine** — Every extracted `Confirmed` and `Unclear` quote must match the raw source text via index-mapped normalisation. Any quote that cannot be verified is rejected into a separate **Quarantine** tray and never displayed as evidence.
- **Deterministic Vague-Term Guard** — Combines structured LLM extraction with rule-based scanning (`VAGUE_PATTERNS` in `src/lib/evidence.ts`) so pure vague terms like *"mobile-friendly"* or *"modern"* cannot slip through as `Confirmed`.
- **Provenance-Protected Manual Editing** — Promoting an item to `Confirmed` requires either a verified original quote (`Confirmed`) or a follow-up note (`Confirmed by client clarification`). Manual edits without verified quotes are visibly tagged `User-edited`.
- **Editable Deliverables Checklist** — Toggle completion, edit wording inline, confirm with provenance, mark as TBC, add or remove items, and copy as Plain Text or Markdown.
- **Prioritised Client Questions** — Reorder questions (`BLOCKING`, `HIGH`, `STANDARD`), include/exclude items, switch message tone (`concise`, `neutral`, `collaborative`), preview the live message, and copy to send.
- **Native Client-Side PDF Export** — Zero-dependency PDF 1.4 generator (`src/lib/pdf.ts`) that builds and downloads a clean, multi-page `.pdf` brief directly in the browser (works inside sandboxed iframes, desktop, and mobile—no `window.print()` dependency).
- **One-Click Sample Requests & Prompt-Injection Test** — Built-in sample inputs including a prompt-injection test request and a clearly labelled static reference example.

---

## How It Works

```text
Raw Client Request (pasted in browser)
        │
        ▼
Express Backend  ──  POST /api/analyze (Zod validation, 64 KB limit, rate limiter)
        │
        ▼
Gemini Interactions API (`gemini-helium`, `store: false`)
  • Input wrapped in <client_request_data> delimiters
  • Strict JSON schema output (structured extraction)
        │
        ▼
Fail-Closed Verification & Deterministic Guards (`src/lib/evidence.ts`)
  • Index-mapped verbatim quote check -> raw [start, end] offsets
  • Unverified quotes -> Quarantine tray (`rejectedExtractions`)
  • Pure vague phrases forced to `Unclear`
  • 10-dimension coverage audit synthesized
        │
        ▼
React Workbench (in-memory session state only)
  • Draft Brief  |  Evidence Review  |  Deliverables  |  Client Questions
  • Export: Direct PDF download (.pdf) + Plain Text / Markdown copy
```

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 19, TypeScript, Vite 8, Tailwind CSS v4 (`@tailwindcss/vite`), Lucide React |
| **Backend** | Node.js 22+, Express 4, Zod v4, `dotenv`, `tsx` (dev), `esbuild` (prod bundle) |
| **AI SDK** | `@google/genai` (server-side Interactions API with `gemini-helium`) |
| **PDF Export** | Custom zero-dependency native PDF 1.4 writer (`src/lib/pdf.ts`) |
| **Typography** | Plus Jakarta Sans, DM Sans, JetBrains Mono (`tabular-nums`) |

---

## Getting Started (Local Development)

### 1. Clone the repository

```bash
git clone https://github.com/techierizz/BriefReady.git
cd BriefReady
```

### 2. Install dependencies

Using **npm**:
```bash
npm install
```

Or using **Bun**:
```bash
bun install --frozen-lockfile
```

### 3. Configure environment variables

Create a `.env` file in the project root (`.env` is gitignored so your key will never be committed):

```bash
cp .env.example .env
```

Replace the placeholder with your real Gemini API key:

```env
GEMINI_API_KEY=your_real_gemini_api_key_here
```

> **Note:** `server.ts` loads `.env` automatically via `import "dotenv/config"`. `APP_URL` is optional and not required for local development or Render deployment.

### 4. Start the development server

```bash
npm run dev
```

*(or `bun run dev`)*

Express runs on **`http://localhost:3000`** with Vite middleware mounted automatically for the frontend and `/api/*` handled on the same port.

### 5. Verify it works

Open [http://localhost:3000/api/health](http://localhost:3000/api/health) — you should see:

```json
{ "ok": true }
```

Then open [http://localhost:3000](http://localhost:3000), paste a request (e.g., *"Build a modern website quickly."*), and run a review.

---

## Security & Privacy

- **Server-only API key:** `GEMINI_API_KEY` is read exclusively in `server.ts` and never sent to or configurable from the client UI.
- **Prompt-injection hardening:** Untrusted client text is wrapped inside `<client_request_data>` delimiters, system instructions prohibit following directives inside the pasted message, and deterministic post-processing rejects unverified quotes and prevents pure vague phrases from being marked `Confirmed`.
- **Stateless session posture:** No user accounts, database, cookies, or `localStorage`. All review data and manual edits live strictly in browser memory for the current session.
- **Accurate API retention wording:** Calls to the Gemini Interactions API set `store: false` to avoid storing interaction history for server-side chaining where supported. Provider-level handling remains governed by the model provider's current terms and policies.
- **Input & abuse guards:** Express `x-powered-by` disabled, `64 KB` JSON payload cap, Zod request/response validation, and in-memory per-IP rate limiting.

---

## Project Structure

```text
BriefReady/
├── index.html                        # HTML entry point & fonts/meta tags
├── metadata.json                     # App metadata & capabilities
├── package.json                      # Scripts & dependencies
├── bun.lock                          # Lockfile
├── tsconfig.json                     # TypeScript configuration
├── vite.config.ts                    # Vite + Tailwind v4 configuration
├── .env.example                      # Safe placeholder environment variables
├── server.ts                         # Express server, Gemini API route & prod static hosting
└── src/
    ├── main.tsx                      # React root mount
    ├── App.tsx                       # Main workbench shell & session state
    ├── index.css                     # Tailwind v4 theme tokens & print rules
    ├── types/
    │   └── brief.ts                  # Shared TypeScript interfaces
    ├── data/
    │   └── samples.ts                # Sample client requests & static reference example
    ├── lib/
    │   ├── evidence.ts               # Verbatim offset verifier, vague-term guard & audit builder
    │   ├── export.ts                 # Plain Text & Markdown formatters (with tone framing)
    │   └── pdf.ts                    # Zero-dependency client-side PDF 1.4 generator
    └── components/
        ├── SourceViewer.tsx          # Sticky verbatim source pane with highlight sync
        ├── DraftBriefTab.tsx         # Structured draft brief view & PDF/copy actions
        ├── EvidenceReviewTab.tsx     # Filterable items, Quarantine tray & 10-dimension matrix
        ├── DeliverablesTab.tsx       # Editable deliverables checklist with provenance controls
        ├── QuestionsTab.tsx          # Prioritised client questions & live message preview
        ├── ProvenanceModal.tsx       # Modal enforcing quote or clarification before Confirm
        ├── HowItWorksView.tsx        # Pipeline, 3-status rules & privacy explanation
        └── PrintBriefDocument.tsx    # Print stylesheet layout fallback (Ctrl/Cmd+P)
```

---

## Roadmap

Planned next steps for future iterations:

1. **Guided client-response loop with versioned brief updates** — Track follow-up replies and show structured diffs between brief revisions (`v1` → `v2`).
2. **Multi-message analysis with contradiction detection** — Ingest an entire email or chat thread and flag conflicting requirements across messages.
3. **Industry-specific templates & evaluation harness** — Tailored dimension checklists for design, software, marketing, and consulting paired with automated benchmark scoring.

---

## Team

Built by **Team Loophole** — Vellore Institute of Technology – AP (VIT-AP)

- **Amrit Raj** — `amrit.24bce7856@vitapstudent.ac.in`

Repository: [https://github.com/techierizz/BriefReady](https://github.com/techierizz/BriefReady)
