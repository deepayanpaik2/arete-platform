# ARETE API Documentation (`API_DOCUMENTATION.md`)

All endpoints validate payloads with Zod, enforce authentication via Supabase session cookies (`requireApiAuth`), and verify roles strictly on the server.

## Authentication & Account
- `GET /auth/callback` — Exchanges OAuth PKCE code for session cookies.
- `POST /api/auth/signout` — Body `{ global?: boolean }`. Signs out local or all sessions.
- `DELETE /api/auth/account` — Authenticated user account deletion via server-side Service Role.
- `GET /api/profile` — Returns current user's profile, preferences, settings, and interests.
- `PATCH /api/profile` — Updates username, display name, bio, visibility, interests, preferences, and settings.

## Knowledge & Search
- `GET /api/categories?domain=core|india|sports&page=1&limit=50`
- `GET /api/subjects?category=<slug>`
- `GET /api/topics?subject=<slug>&difficulty=beginner|intermediate|advanced&program=<type>`
- `GET /api/lessons?topic=<slug>&level=<level>`
- `GET /api/search?q=<query>&type=all|category|subject|topic|lesson|article|post|question|learning_path|user&page=1&limit=20`

## Learning Progress & Quizzes
- `GET /api/progress` — Returns progress records, completed lessons, streaks, goals, and quiz attempts.
- `POST /api/progress` — Upserts `user_learning_progress`, updates `completed_lessons`, `learning_streaks`, and XP.
- `PUT /api/progress` — Creates a personal learning goal.
- `GET /api/bookmarks` / `POST /api/bookmarks` — Lists or toggles saved lessons.
- `POST /api/quizzes` — Grades quiz answers server-side against `quiz_options.is_correct` and records attempt.

## Community, Q&A, Follows, Reports & Notifications
- `GET /api/communities` / `POST /api/communities` — Lists communities or toggles membership.
- `GET /api/posts?community=<slug>&sort=newest|popular|relevant&q=<search>&page=1` / `POST /api/posts`
- `GET /api/comments?postId=<uuid>` / `POST /api/comments` — Nested comments + author notifications.
- `POST /api/votes` — Upvote (`1`), downvote (`-1`), or clear (`0`) on posts, comments, or answers.
- `GET /api/qa` / `POST /api/qa` — Ask questions, submit answers, or accept an answer.
- `POST /api/follows` — Follow/unfollow user, community, or question.
- `POST /api/reports` — Report content to moderator queue.
- `GET /api/notifications` / `PATCH /api/notifications` — Fetch or mark notifications read.

## Administration (Server Role-Gated)
- `GET / POST /api/admin/content` (`admin`, `editor`) — Create/update categories, subjects, topics, lessons (with revisions), and bulk JSON curriculum import; invalidates `curriculum` cache tag.
- `GET / PATCH /api/admin/users` (`admin`) — List users and assign roles with audit logs.
- `GET / POST /api/admin/moderation` (`admin`, `moderator`) — Review reports, execute moderation actions, and broadcast announcements (`admin`).
- `GET /api/admin/analytics` (`admin`, `editor`, `moderator`) — Live database counts and audit logs.
