# Multi-Nano-Agent Architecture

This project uses a **two-layer nano-agent architecture**: small, single-purpose agents with strict boundaries both **at build time** and **at runtime**.

---

## Layer A — Build-Time Nano-Agents

| Wave | Nano-Agent | Owned Scope | Key Output |
| :--- | :--- | :--- | :--- |
| **Wave 0** | Contract Architect | `prisma/schema.prisma`, `src/types/profile.ts`, `tailwind.config.ts`, `docs/` | Shared schema, Zod contracts, brand tokens |
| **Wave 1A** | Auth & Consent Agent | `src/lib/auth.ts`, `src/app/login/**`, `src/app/api/auth/**`, `src/app/api/consent/**` | Login/signup, demo login, opt-in consent API |
| **Wave 1B** | Upload & Parser Agent | `src/lib/parsers/**`, `src/app/api/upload/**` | PDF text extraction (`unpdf`), URL metadata fetch, project notes |
| **Wave 1C** | Seed & Admin Agent | `prisma/seed.ts`, `src/app/api/admin/**` | 10 realistic student profiles + researcher badge toggle |
| **Wave 2A** | AI Pipeline Agent | `src/lib/ai/**`, `src/app/api/generate-profile/**` | 4-stage runtime nano-agent pipeline + embedding generator |
| **Wave 2B** | Directory & Search Agent | `src/app/page.tsx`, `src/components/directory/**`, `src/app/api/search/**` | `zynd.ai`-style card grid, filters, semantic search |
| **Wave 2C** | Profile Studio Agent | `src/app/dashboard/**`, `src/components/editor/**`, `src/app/api/profile/**` | Consent, upload, AI draft review/edit, per-field privacy, publish |
| **Wave 3A** | Public Profile & AEO Agent | `src/app/students/[slug]/**`, `src/app/sitemap.ts`, `src/app/llms.txt/**`, `src/app/robots.ts` | SSR profile pages, JSON-LD, `sitemap.xml`, `llms.txt`, OG image |

---

## Layer B — Runtime AI Nano-Agent Pipeline

When a student clicks **"Build Profile with AI"**, `src/lib/ai/pipeline.ts` executes 4 chained nano-agents instead of one monolithic prompt:

1. **`FactExtractor` (`src/lib/ai/agents/factExtractor.ts`)**
   - Reads raw resume PDF text + project links + manual notes.
   - Extracts strictly grounded facts (`name`, `school`, `grade`, `projects`, `links`, `rawSkills`) and returns `null` rather than guessing missing fields.
2. **`SkillNormalizer` (`src/lib/ai/agents/skillNormalizer.ts`)**
   - Maps noisy abbreviations (`"py"`, `"ml"`, `"climate modeling"`) into canonical skills and research subjects so directory facets stay consistent.
3. **`CardCopywriter` (`src/lib/ai/agents/cardCopywriter.ts`)**
   - Writes a crisp 1-line academic/builder headline and concise 2–3 sentence project summaries without fabricating metrics.
4. **`GroundingGuard` (`src/lib/ai/agents/groundingGuard.ts`)**
   - Validates output against the Zod schema, normalizes URLs, strips accidental phone numbers/street addresses, and falls back gracefully if an LLM provider is unavailable.
