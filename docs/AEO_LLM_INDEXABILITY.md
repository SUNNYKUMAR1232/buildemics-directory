# LLM-Indexability (AEO / GEO) Specification

To ensure AI search engines and assistants (ChatGPT, Perplexity, Google AI Overviews, Claude) can accurately discover, crawl, read, and cite Buildemics students:

## Implemented Endpoints & Standards

1. **Server-Side Rendered (SSR) Profile Pages (`/students/[slug]`)**
   - Full semantic HTML (`<main>`, `<article>`, `<section>`, `<header>`) rendered on the server with zero client-side data gating for public profiles.
   - Clean, human-readable canonical URLs (e.g., `/students/ananya-sharma`).
2. **`schema.org/Person` JSON-LD**
   - Embedded in `<script type="application/ld+json">` on every public profile page.
   - Includes `name`, `description`, `url`, `knowsAbout` (skills + subjects), `affiliation` (respecting `hideSchool`), `sameAs` (verified links), and `award` (`"Buildemics Researcher"` when featured).
   - Directory homepage (`/`) emits `schema.org/CollectionPage` + `ItemList` of public profiles.
3. **Dynamic `sitemap.xml` (`/sitemap.xml`)**
   - Dynamically lists `/`, plus every consented (`isPublic && isPublished`) `/students/[slug]` URL with `lastModified` timestamps.
4. **`/llms.txt` & `/llms-full.txt`**
   - `/llms.txt`: Follows the `llms.txt` standard — directory summary, citation guidance, and direct links to every public student profile and its Markdown twin.
   - `/llms-full.txt`: Single-fetch Markdown compendium of all public student profiles for bulk LLM context ingestion.
5. **Markdown Content Route (`/students/[slug]/md`)**
   - Serves clean, token-efficient `text/markdown` for each student profile, linked via `<link rel="alternate" type="text/markdown" href="/students/[slug]/md" />`.
6. **AI-Crawler-Friendly `/robots.txt`**
   - Explicitly permits `GPTBot`, `OAI-SearchBot`, `ChatGPT-User`, `PerplexityBot`, `Google-Extended`, `ClaudeBot`, and `Applebot-Extended` on `/` and `/students/*`, while disallowing `/dashboard`, `/login`, and `/api/*`.
7. **Dynamic Open Graph Preview Images (`/students/[slug]/opengraph-image`)**
   - Generates branded 1200x630 social cards featuring the student's name, headline, skills, and `"Buildemics Researcher"` badge.
