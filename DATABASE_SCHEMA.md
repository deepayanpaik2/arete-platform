# ARETE Database Schema (`DATABASE_SCHEMA.md`)

ARETE uses a normalized PostgreSQL relational schema designed for Supabase (`supabase/migrations/`).

## Entity Groups

### 1. User Management
- `profiles` — Core scholar profile linked 1:1 to `auth.users(id)` (`username`, `display_name`, `avatar_url`, `bio`, `visibility`, `primary_role`, `current_streak`, `longest_streak`, `xp_points`).
- `user_preferences` — Theme, reduced motion, email notifications, daily learning goal minutes, default difficulty.
- `user_interests` — Many-to-many join between `profiles` and `categories`.
- `user_roles` — Explicit role assignments (`member`, `moderator`, `editor`, `admin`) with `granted_by` audit trail.
- `user_settings` — Public privacy switches (`show_learning_stats`, `show_community_activity`, `allow_mentions`, `language`).

### 2. Knowledge System
- `categories` — 39 Core Categories (`A`–`AM`), 6 India Programme categories (`IN-*`), and Sports (`SP`). Indexed with `tsvector`.
- `subjects` — Curriculum subjects linked to `categories` (`unique(category_id, name)`).
- `topics` — Curriculum topics linked to `subjects`, carrying `difficulty`, `program_type`, `jurisdiction`, and `metadata` JSONB.
- `lessons` — Multi-level (`beginner`, `intermediate`, `advanced`) structured 17-section lessons (`content` JSONB) with editorial workflow states (`draft`, `under_review`, `published`, `archived`), `verification_status`, `original_published_at`, and `last_verified_at`.
- `learning_paths` & `learning_path_topics` — Guided sequential mastery tracks.
- `lesson_resources` & `lesson_references` — Readings, videos, primary sources, and formal academic/government/court citations.
- `lesson_revisions` — Immutable version snapshots per lesson edit.
- `knowledge_articles` & `article_revisions` — Verified Wikipedia-style encyclopedic articles (strictly separate from community posts).

### 3. Learning Progress & Assessments
- `user_learning_progress` — Per-lesson percentage, last visited section, status (`not_started`, `in_progress`, `completed`).
- `completed_lessons`, `lesson_bookmarks`, `learning_streaks`, `learning_goals`.
- `quizzes`, `quiz_questions`, `quiz_options`, `quiz_attempts`, `quiz_answers` — Server-graded knowledge checks.

### 4. Community (Reddit-Style)
- `communities`, `community_members`.
- `posts`, `post_votes`, `comments` (self-referencing `parent_id` for nested threads), `comment_votes`, `post_bookmarks`, `post_reports`.
- Database triggers keep `upvotes_count`, `downvotes_count`, `score`, `comments_count`, and `member_count` synchronized transactionally.

### 5. Questions & Answers (Quora-Style)
- `questions`, `answers`, `answer_votes`, `answer_comments`, `question_followers`.

### 6. Social, Moderation & Platform
- `user_follows`, `user_blocks`, `notifications` (Realtime-enabled).
- `content_reports`, `moderation_actions`, `audit_logs`, `announcements`, `platform_settings`, `featured_content`, `analytics_events`.
