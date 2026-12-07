# ARETE API

Base path `/api`. JSON in, JSON out. Success: `{ "data": ..., "meta"?: ... }`. Failure: `{ "error": { "code", "message", "details"?, "requestId" } }`.
Every response carries `x-request-id`. Lists are paginated with `?page=1&pageSize=20` (max 50) and return `meta.hasMore`.

**Auth**: cookie session set by Supabase (Google sign-in). Access levels: `public`, `user` (signed in), `editor`, `admin`. Role checks run on the server through the database (`is_editor()` / `is_admin()`) and Row Level Security re-checks every query. Nothing is read from client-supplied role data.
**Writes** require a same-site `Origin` header (CSRF defence). **Rate limits** per user (or IP when anonymous), 429 with `Retry-After`: read 120/min, write 30/min, search 40/min, auth 10/min, strict 3/hour.
**Status codes**: 400 bad request, 401 not signed in, 403 forbidden, 404, 409 conflict/duplicate, 413, 422 validation (with `details[].path`), 429, 500 (generic, details only in server logs).

## Auth and account
| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/auth/callback?code&next` | public | OAuth return; exchanges the code, redirects only to same-site `next` |
| POST | `/api/auth/signout` `{scope: local\|global\|others}` | user | Sign out here, everywhere, or other devices |
| GET / PATCH | `/api/profile` | user | Own profile, preferences, settings, roles (UI hint only) / update profile |
| PATCH | `/api/settings` | user | Preferences and settings |
| DELETE | `/api/account` `{confirmUsername}` | user | Permanent deletion (3 per hour) |
| GET | `/api/users/[username]` | public | Public profile (visibility enforced by RLS) |

## Knowledge (public, CDN-cached for signed-out visitors)
`GET /api/categories`, `/api/subjects?category=`, `/api/topics?subject=`, `/api/topics/[id]`, `/api/lessons?topicId=&difficulty=`, `/api/lessons/[id]` (references, resources, quizzes), `/api/paths`, `/api/paths/[slug]`, `/api/current-affairs?jurisdiction=&temporal=`, `/api/daily-topic`, `/api/search?q=&types=&page=`, `/api/search/suggest?q=`.
Lesson responses include `last_verified_on`, `review_status`, `ai_assisted`, `jurisdiction`, `is_time_sensitive` so the UI can show verification honestly.

## Learning (user)
| Method | Path | Purpose |
|---|---|---|
| GET / PUT | `/api/progress` | List / set `{lessonId, status, progressPct}` (completed is never downgraded; streak and completion rows are written by database triggers) |
| GET / PUT / DELETE | `/api/bookmarks` | Lesson bookmarks (`?lessonId=` on delete) |
| GET / POST, PATCH / DELETE | `/api/goals`, `/api/goals/[id]` | Learning goals |
| POST | `/api/quizzes/[id]/attempt` `{answers:[{question_id, option_id}]}` | Server-side grading; returns score, pass, explanations |
| GET | `/api/dashboard` | Streak, completed, in-progress, saved, goals, quiz stats, categories explored, 30-day activity |
| POST | `/api/events` | Anonymous-safe analytics event (60/min) |

## Community and Q&A
| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/api/communities` | public | Communities with member counts and `joined` |
| POST / DELETE | `/api/communities/[slug]/membership` | user | Join / leave (posting requires membership) |
| GET / POST | `/api/posts` (`community, sort=new\|top, author`) | public / user | List with authors and `myVote` / create |
| GET / PATCH / DELETE | `/api/posts/[id]` | public / author | Post (edit or delete own only) |
| GET / POST | `/api/posts/[id]/comments` | public / user | Flat list (client nests by `parent_id`) / comment or reply (client may supply `id` for optimistic UI) |
| PATCH / DELETE | `/api/comments/[id]` | author | Edit / delete own |
| PUT | `/api/votes` `{target: post\|comment\|answer, id, value: -1\|0\|1}` | user | Vote; returns new `score` |
| GET / PUT / DELETE | `/api/bookmarks/posts` | user | Saved posts |
| POST | `/api/reports` `{target, id, reason, details?}` | user | Report content (10/hour; duplicates give 409) |
| GET / POST | `/api/questions` | public / user | Questions |
| GET | `/api/questions/[id]` | public | Question, answers with votes, `following` |
| POST | `/api/questions/[id]/answers` | user | Answer |
| PUT / DELETE | `/api/questions/[id]/follow` | user | Follow |
| POST | `/api/answers/[id]/accept` | question author | Accept answer |
| PUT / DELETE | `/api/follows` | user | Follow users |
| GET / PATCH | `/api/notifications` | user | List with `unreadCount` / mark read (`{ids}` or `{all:true}`) |

## Administration
| Method | Path | Access | Purpose |
|---|---|---|---|
| GET / POST | `/api/admin/content` | editor | List (`entity, status`) / create. Entities: category, subject, topic, lesson, article, learning_path, current_affairs, community, announcement, lesson_reference, lesson_resource, topic_media, quiz, featured |
| PATCH / DELETE | `/api/admin/content/[entity]/[id]` | editor (delete: admin for structural tables) | Update whitelisted fields / delete. Creator and editor fields are set by the server |
| POST | `/api/admin/quizzes` | editor | Atomic quiz creation (exactly one correct option per question) |
| GET | `/api/admin/quizzes/[id]` | editor | Quiz with answers, for editing |
| POST | `/api/admin/import` `{format: json\|csv, dryRun, content}` | editor | Bulk curriculum import; dry run by default; all-or-nothing |
| GET | `/api/admin/users` | admin | Users with roles |
| PATCH | `/api/admin/users` `{userId, role, action}` | admin | Grant or revoke editor/admin (cannot remove the last admin) |
| GET / POST / PATCH | `/api/admin/moderation` | user, scoped | Open reports / remove or restore content / handle a report. Community moderators only act in their own communities; admins everywhere (enforced in the database) |
| GET | `/api/admin/analytics` | admin | Counts and 14-day event totals |
| GET | `/api/cron/daily-topic` | `Authorization: Bearer $CRON_SECRET` | Schedules the next 7 daily topics (Vercel Cron, 18:30 UTC = midnight IST) |
| GET | `/api/health` | public | Liveness and database reachability |

Publishing rules enforced by the database: a lesson needs at least one reference to be published; only administrators can mark content `verified`; current-affairs items need `last_verified_on` and sources to be published.
