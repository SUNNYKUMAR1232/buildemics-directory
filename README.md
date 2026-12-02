# Buildemics Student Public Directory

> A working, LLM-indexable public directory of Buildemics students — built with a **Multi-Nano-Agent** architecture.

Students sign in, grant explicit public-directory opt-in consent, upload a resume (PDF) or project artifacts (links, descriptions, files), and a 4-stage AI nano-agent pipeline transforms messy inputs into a structured, editable, privacy-aware profile card. Featured **Buildemics Researchers** appear first, and every consented profile is server-rendered with `schema.org/Person` JSON-LD, `sitemap.xml`, `llms.txt`, and Markdown endpoints for AI search engines.

---

## Brand System

| Token | Hex | Usage |
| :--- | :--- | :--- |
| **Spark** | `#5C1FD0` | Primary buttons, links, active accents |
| **Deep** | `#2F1AA3` | Dark sections, gradient end |
| **Lilac** | `#BA8CEE` | Highlights, gradient start |
| **Ink** | `#252829` | Primary text |
| **Chalk** | `#F1F5F6` | Page background |
| **Lavender** | `#F4F2FF` | Tinted cards and surfaces |

- **Typeface:** `Inter` (`next/font/google`)
- **Design Rule:** Purple is the accent — never the background of every screen.

---

## Core Architecture & Documentation

- [System Architecture](docs/ARCHITECTURE.md) — Data model, auth & consent enforcement, privacy sanitization, search.
- [Multi-Nano-Agent Design](docs/NANO_AGENTS.md) — Build-time parallel nano-agents + 4-stage runtime AI profile pipeline.
- [LLM-Indexability (AEO / GEO)](docs/AEO_LLM_INDEXABILITY.md) — SSR, JSON-LD, `sitemap.xml`, `llms.txt`, `llms-full.txt`, `.md` endpoints, and AI crawler `robots.txt`.

---

## Quick Start

1. **Copy environment variables:**
   ```bash
   cp .env.example .env
   ```
2. **Install dependencies & initialize Postgres:**
   ```bash
   npm install
   npx prisma generate
   npx prisma db push
   npx prisma db seed
   ```
3. **Run development server:**
   ```bash
   npm run dev
   ```
4. **Demo Credentials (after seeding):**
   - **Student Demo:** `ananya.demo@buildemics.org` / `Buildemics2026!`
   - **Admin Demo:** `admin@buildemics.org` / `BuildemicsAdmin2026!`
   - Or register any new student account via `/login`.

---

## Submission Checklist

- [x] Login, profile studio, and explicit opt-in consent toggle
- [x] Resume PDF + project ingestion with 4-stage AI nano-pipeline
- [x] Editable structured profile + per-field privacy controls
- [x] Public searchable & filterable directory (no login required)
- [x] Featured `"Buildemics Researcher"` badge sorted first + admin flag
- [x] LLM-indexable SSR profile pages, clean `/students/[slug]` URLs, `schema.org/Person` JSON-LD, `sitemap.xml`, `llms.txt`, `llms-full.txt`, and Markdown profile route
- [x] 10 seeded student profiles & dynamic Open Graph preview images
