# ARETE Project Architecture (`PROJECT_ARCHITECTURE.md`)

## System Overview
ARETE is structured as a modular Next.js 16 App Router monolith backed by Supabase PostgreSQL, Supabase Auth, and Supabase Realtime.

### Rendering & Caching Strategy
- **Partial Prerendering (`cacheComponents: true`):** Static editorial shells and public curriculum catalog queries (`getKnowledgeCatalog`, `getPlatformStats`, `getFeaturedHomepageData`, `getTopicWithLessons`) use Next.js `'use cache'` with `cacheTag('curriculum')`.
- **On-Demand Cache Invalidation:** Admin editorial mutations call `revalidateTag('curriculum', { expire: 0 })` so newly published or updated lessons appear immediately.
- **Streaming Dynamic Subtrees:** User-specific header state (`AuthHeaderSlot`), personal dashboards, and profile pages wrap session/cookie checks inside `<Suspense>` boundaries.

### Data Separation Principles
1. **Verified Knowledge vs. Community Opinion:** Official 17-section lessons (`lessons`) and encyclopedic articles (`knowledge_articles`) are editable exclusively by server-verified `editor`/`admin` roles and retain revision history (`lesson_revisions`, `article_revisions`). Community discussions (`posts`, `comments`, `questions`, `answers`) live in separate tables.
2. **Editorial Honesty:** Topics awaiting full manuscript authorship render an explicit editorial queue status rather than fabricated facts or AI-generated citations.
3. **Domain Integrity:** Health/physiology lessons carry clear general-education notices; political and current-affairs content preserves jurisdiction and verification timestamps.

### Future AI & External Provider Extensibility
The schema and API layer are decoupled so future optional services (AI learning assistant, external live sports data providers, transactional email) can be added as dedicated server-side route handlers using private environment variables without altering database tables or frontend routes.
