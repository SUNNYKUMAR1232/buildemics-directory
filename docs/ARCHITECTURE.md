# System Architecture

## 1. Tech Stack

- **Framework:** Next.js 15 (App Router, TypeScript, Server Components)
- **Styling:** Tailwind CSS with Buildemics brand tokens (`Chalk #F1F5F6`, `Ink #252829`, `Spark #5C1FD0`, `Deep #2F1AA3`, `Lilac #BA8CEE`, `Lavender #F4F2FF`) and `Inter` font
- **Database & ORM:** PostgreSQL + Prisma
- **Authentication:** Signed HTTP-only JWT sessions (`jose`) + `bcryptjs` password hashing + one-click Demo Student / Demo Admin evaluator access
- **AI Pipeline:** OpenAI-compatible / Gemini-compatible LLM structured output client with deterministic fallback parser

---

## 2. Privacy & Consent Model (Zero-Leak Design)

Consent is enforced at the **database query and server sanitizer layer**, never just in UI components:

1. **Strict Opt-In (`isPublic`):** Defaults to `false`. Unless `isPublic === true` AND `isPublished === true`:
   - Profile is excluded from `/`, `/api/search`, `/sitemap.xml`, `/llms.txt`, and `/llms-full.txt`.
   - `/students/[slug]` and `/students/[slug]/md` return HTTP `404`.
2. **Per-Field Privacy (`privacySettings`):**
   - `hideSchool`: omits `school` from public card, profile page, JSON-LD `affiliation`, `llms.txt`, and Markdown output.
   - `hideEmail`: omits `email` from all public endpoints and JSON-LD.
   - `hideGrade`: omits `grade` from public outputs.
3. **Public Sanitizer (`sanitizePublicProfile` in `src/types/profile.ts`):** Every public route and AEO endpoint passes records through a single sanitizer helper so hidden fields never leak.

---

## 3. Directory Ranking & Search

- **Featured First:** Every directory query sorts `isFeaturedResearcher DESC, updatedAt DESC` so verified Buildemics alumni (`"Buildemics Researcher"` badge) always lead the directory.
- **Structured Filters:** Skill tag, research subject, school grade, and project keyword.
- **Semantic / Intent Search:** Cosine similarity over stored profile embeddings (`embeddingVector` JSON column for zero-extension Postgres compatibility, with keyword-expansion fallback when no embedding API key is configured).

---

## 4. Database Schema Overview

- `User`: Authentication identity, `role` (`STUDENT` | `ADMIN`), password hash.
- `StudentProfile`: 1:1 with `User`. Holds `slug`, `isPublic`, `isPublished`, `isFeaturedResearcher`, structured JSON columns (`skills`, `subjects`, `projects`, `links`, `privacySettings`), `rawResumeText`, and `embeddingVector`.
- `UploadedArtifact`: Tracks uploaded PDFs, external project URLs, and short project notes with extracted text.
