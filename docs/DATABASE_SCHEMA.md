# ARETE Database Schema

Generated from the migrations applied to a clean PostgreSQL 16 database. 58 tables, all with Row Level Security enabled. Authoritative source: `supabase/migrations/`.

Changes from the Phase 1 plan: cross-listing uses `subject_categories` (the curriculum lists are subjects, not topics); `topic_aliases` was dropped as unnecessary.

| Table | RLS policies | Keys |
|---|---|---|
| `analytics_events` | 2 | PRIMARY KEY (id); FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE SET NULL |
| `announcements` | 2 | FOREIGN KEY (community_id) REFERENCES communities(id) ON DELETE CASCADE; FOREIGN KEY (created_by) REFERENCES profiles(id) ON DELETE SET NULL; PRIMARY KEY (id) |
| `answer_votes` | 1 | FOREIGN KEY (answer_id) REFERENCES answers(id) ON DELETE CASCADE; PRIMARY KEY (answer_id, user_id); FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE |
| `answers` | 4 | FOREIGN KEY (author_id) REFERENCES profiles(id) ON DELETE SET NULL; PRIMARY KEY (id); FOREIGN KEY (question_id) REFERENCES questions(id) ON DELETE CASCADE |
| `article_references` | 2 | FOREIGN KEY (article_id) REFERENCES articles(id) ON DELETE CASCADE; PRIMARY KEY (id) |
| `article_revisions` | 1 | FOREIGN KEY (article_id) REFERENCES articles(id) ON DELETE CASCADE; FOREIGN KEY (edited_by) REFERENCES profiles(id) ON DELETE SET NULL; PRIMARY KEY (id) |
| `articles` | 4 | FOREIGN KEY (author_id) REFERENCES profiles(id) ON DELETE SET NULL; FOREIGN KEY (editor_id) REFERENCES profiles(id) ON DELETE SET NULL; PRIMARY KEY (id); FOREIGN KEY (topic_id) REFERENCES topics(id) ON DELETE SET NULL |
| `audit_logs` | 1 | FOREIGN KEY (actor_id) REFERENCES profiles(id) ON DELETE SET NULL; PRIMARY KEY (id) |
| `categories` | 4 | PRIMARY KEY (id) |
| `comment_votes` | 1 | FOREIGN KEY (comment_id) REFERENCES comments(id) ON DELETE CASCADE; PRIMARY KEY (comment_id, user_id); FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE |
| `comments` | 4 | FOREIGN KEY (author_id) REFERENCES profiles(id) ON DELETE SET NULL; FOREIGN KEY (parent_id) REFERENCES comments(id) ON DELETE CASCADE; PRIMARY KEY (id); FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE |
| `communities` | 4 | FOREIGN KEY (created_by) REFERENCES profiles(id) ON DELETE SET NULL; PRIMARY KEY (id) |
| `community_members` | 4 | FOREIGN KEY (community_id) REFERENCES communities(id) ON DELETE CASCADE; PRIMARY KEY (community_id, user_id); FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE |
| `completed_lessons` | 1 | FOREIGN KEY (lesson_id) REFERENCES lessons(id) ON DELETE CASCADE; PRIMARY KEY (user_id, lesson_id); FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE |
| `content_reports` | 3 | FOREIGN KEY (handled_by) REFERENCES profiles(id) ON DELETE SET NULL; PRIMARY KEY (id); FOREIGN KEY (reporter_id) REFERENCES profiles(id) ON DELETE CASCADE |
| `current_affairs_items` | 2 | FOREIGN KEY (created_by) REFERENCES profiles(id) ON DELETE SET NULL; PRIMARY KEY (id) |
| `curriculum_import_jobs` | 1 | FOREIGN KEY (created_by) REFERENCES profiles(id) ON DELETE SET NULL; PRIMARY KEY (id) |
| `daily_topics` | 2 | PRIMARY KEY (day); FOREIGN KEY (topic_id) REFERENCES topics(id) ON DELETE CASCADE |
| `featured_content` | 2 | FOREIGN KEY (created_by) REFERENCES profiles(id) ON DELETE SET NULL; PRIMARY KEY (id) |
| `feed_items` | 1 | FOREIGN KEY (feed_id) REFERENCES source_feeds(id) ON DELETE CASCADE; PRIMARY KEY (id) |
| `learning_goals` | 1 | PRIMARY KEY (id); FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE |
| `learning_path_topics` | 2 | FOREIGN KEY (path_id) REFERENCES learning_paths(id) ON DELETE CASCADE; PRIMARY KEY (path_id, topic_id); FOREIGN KEY (topic_id) REFERENCES topics(id) ON DELETE CASCADE |
| `learning_paths` | 2 | FOREIGN KEY (created_by) REFERENCES profiles(id) ON DELETE SET NULL; PRIMARY KEY (id) |
| `learning_streaks` | 1 | PRIMARY KEY (user_id); FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE |
| `lesson_bookmarks` | 1 | FOREIGN KEY (lesson_id) REFERENCES lessons(id) ON DELETE CASCADE; PRIMARY KEY (user_id, lesson_id); FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE |
| `lesson_references` | 2 | FOREIGN KEY (lesson_id) REFERENCES lessons(id) ON DELETE CASCADE; PRIMARY KEY (id) |
| `lesson_resources` | 2 | FOREIGN KEY (lesson_id) REFERENCES lessons(id) ON DELETE CASCADE; PRIMARY KEY (id) |
| `lesson_revisions` | 1 | FOREIGN KEY (edited_by) REFERENCES profiles(id) ON DELETE SET NULL; FOREIGN KEY (lesson_id) REFERENCES lessons(id) ON DELETE CASCADE; PRIMARY KEY (id) |
| `lessons` | 4 | FOREIGN KEY (author_id) REFERENCES profiles(id) ON DELETE SET NULL; FOREIGN KEY (editor_id) REFERENCES profiles(id) ON DELETE SET NULL; PRIMARY KEY (id); FOREIGN KEY (topic_id) REFERENCES topics(id) ON DELETE RESTRICT |
| `moderation_actions` | 1 | FOREIGN KEY (community_id) REFERENCES communities(id) ON DELETE SET NULL; FOREIGN KEY (moderator_id) REFERENCES profiles(id) ON DELETE SET NULL; PRIMARY KEY (id) |
| `notifications` | 3 | FOREIGN KEY (actor_id) REFERENCES profiles(id) ON DELETE SET NULL; PRIMARY KEY (id); FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE |
| `platform_settings` | 2 | PRIMARY KEY (key) |
| `post_bookmarks` | 1 | PRIMARY KEY (user_id, post_id); FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE; FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE |
| `post_reports` | 3 | FOREIGN KEY (handled_by) REFERENCES profiles(id) ON DELETE SET NULL; PRIMARY KEY (id); FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE; FOREIGN KEY (reporter_id) REFERENCES profiles(id) ON DELETE CASCADE |
| `post_votes` | 1 | PRIMARY KEY (post_id, user_id); FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE; FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE |
| `posts` | 4 | FOREIGN KEY (author_id) REFERENCES profiles(id) ON DELETE SET NULL; FOREIGN KEY (community_id) REFERENCES communities(id) ON DELETE CASCADE; PRIMARY KEY (id) |
| `profiles` | 2 | FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE; PRIMARY KEY (id) |
| `question_followers` | 1 | PRIMARY KEY (question_id, user_id); FOREIGN KEY (question_id) REFERENCES questions(id) ON DELETE CASCADE; FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE |
| `questions` | 4 | FOREIGN KEY (accepted_answer_id) REFERENCES answers(id) ON DELETE SET NULL; FOREIGN KEY (author_id) REFERENCES profiles(id) ON DELETE SET NULL; FOREIGN KEY (community_id) REFERENCES communities(id) ON DELETE SET NULL; PRIMARY KEY (id) |
| `quiz_answers` | 1 | FOREIGN KEY (attempt_id) REFERENCES quiz_attempts(id) ON DELETE CASCADE; FOREIGN KEY (option_id) REFERENCES quiz_options(id) ON DELETE SET NULL; PRIMARY KEY (attempt_id, question_id); FOREIGN KEY (question_id) REFERENCES quiz_questions(id) ON DELETE CASCADE |
| `quiz_attempts` | 1 | PRIMARY KEY (id); FOREIGN KEY (quiz_id) REFERENCES quizzes(id) ON DELETE CASCADE; FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE |
| `quiz_options` | 2 | PRIMARY KEY (id); FOREIGN KEY (question_id) REFERENCES quiz_questions(id) ON DELETE CASCADE |
| `quiz_questions` | 2 | PRIMARY KEY (id); FOREIGN KEY (quiz_id) REFERENCES quizzes(id) ON DELETE CASCADE |
| `quizzes` | 2 | FOREIGN KEY (lesson_id) REFERENCES lessons(id) ON DELETE CASCADE; PRIMARY KEY (id) |
| `rate_limits` | 0 | PRIMARY KEY (key, window_start) |
| `related_topics` | 2 | PRIMARY KEY (topic_id, related_topic_id); FOREIGN KEY (related_topic_id) REFERENCES topics(id) ON DELETE CASCADE; FOREIGN KEY (topic_id) REFERENCES topics(id) ON DELETE CASCADE |
| `source_feeds` | 2 | PRIMARY KEY (id) |
| `subject_categories` | 2 | FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE CASCADE; PRIMARY KEY (subject_id, category_id); FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE |
| `subjects` | 4 | FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE RESTRICT; PRIMARY KEY (id) |
| `topic_media` | 2 | FOREIGN KEY (added_by) REFERENCES profiles(id) ON DELETE SET NULL; PRIMARY KEY (id); FOREIGN KEY (topic_id) REFERENCES topics(id) ON DELETE CASCADE |
| `topics` | 4 | PRIMARY KEY (id); FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE RESTRICT |
| `user_blocks` | 1 | FOREIGN KEY (blocked_id) REFERENCES profiles(id) ON DELETE CASCADE; FOREIGN KEY (blocker_id) REFERENCES profiles(id) ON DELETE CASCADE; PRIMARY KEY (blocker_id, blocked_id) |
| `user_follows` | 3 | FOREIGN KEY (followee_id) REFERENCES profiles(id) ON DELETE CASCADE; FOREIGN KEY (follower_id) REFERENCES profiles(id) ON DELETE CASCADE; PRIMARY KEY (follower_id, followee_id) |
| `user_interests` | 1 | FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE CASCADE; PRIMARY KEY (user_id, category_id); FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE |
| `user_learning_progress` | 1 | FOREIGN KEY (lesson_id) REFERENCES lessons(id) ON DELETE CASCADE; PRIMARY KEY (user_id, lesson_id); FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE |
| `user_preferences` | 1 | PRIMARY KEY (user_id); FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE |
| `user_roles` | 2 | FOREIGN KEY (granted_by) REFERENCES profiles(id) ON DELETE SET NULL; PRIMARY KEY (id); FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE |
| `user_settings` | 1 | PRIMARY KEY (user_id); FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE |

## Columns by table

**analytics_events**: id bigint, user_id uuid, event text, props jsonb, created_at timestamp with time zone

**announcements**: id uuid, community_id uuid, title text, body text, published_at timestamp with time zone, created_by uuid, created_at timestamp with time zone, updated_at timestamp with time zone

**answer_votes**: answer_id uuid, user_id uuid, value smallint, created_at timestamp with time zone

**answers**: id uuid, question_id uuid, author_id uuid, body text, score integer, status moderation_state, created_at timestamp with time zone, updated_at timestamp with time zone

**article_references**: id uuid, article_id uuid, citation text, url text, position integer

**article_revisions**: id uuid, article_id uuid, version integer, title text, body jsonb, edited_by uuid, change_note text, created_at timestamp with time zone

**articles**: id uuid, slug text, title text, summary text, body jsonb, search_text text, topic_id uuid, status content_status, review_status review_status, author_id uuid, editor_id uuid, version integer, published_at timestamp with time zone, last_verified_on date, created_at timestamp with time zone, updated_at timestamp with time zone

**audit_logs**: id uuid, actor_id uuid, action text, entity text, entity_id uuid, metadata jsonb, created_at timestamp with time zone

**categories**: id uuid, code text, slug text, name text, description text, icon text, position integer, is_visible boolean, created_at timestamp with time zone, updated_at timestamp with time zone

**comment_votes**: comment_id uuid, user_id uuid, value smallint, created_at timestamp with time zone

**comments**: id uuid, post_id uuid, author_id uuid, parent_id uuid, depth smallint, body text, score integer, status moderation_state, created_at timestamp with time zone, updated_at timestamp with time zone

**communities**: id uuid, slug text, name text, description text, is_official boolean, status text, created_by uuid, created_at timestamp with time zone, updated_at timestamp with time zone

**community_members**: community_id uuid, user_id uuid, role member_role, joined_at timestamp with time zone

**completed_lessons**: user_id uuid, lesson_id uuid, completed_at timestamp with time zone

**content_reports**: id uuid, target_type text, target_id uuid, reporter_id uuid, reason text, details text, status report_status, handled_by uuid, handled_at timestamp with time zone, created_at timestamp with time zone

**current_affairs_items**: id uuid, title text, summary text, body text, jurisdiction text, published_on date, last_verified_on date, temporal_status text, sources jsonb, status content_status, created_by uuid, created_at timestamp with time zone, updated_at timestamp with time zone

**curriculum_import_jobs**: id uuid, created_by uuid, format text, dry_run boolean, status text, report jsonb, created_at timestamp with time zone

**daily_topics**: day date, topic_id uuid

**featured_content**: id uuid, target_type text, target_id uuid, slot text, position integer, starts_at timestamp with time zone, ends_at timestamp with time zone, created_by uuid, created_at timestamp with time zone

**feed_items**: id uuid, feed_id uuid, guid text, title text, url text, summary text, published_at timestamp with time zone, state text, created_at timestamp with time zone

**learning_goals**: id uuid, user_id uuid, title text, target_type text, target_count integer, due_on date, completed_at timestamp with time zone, created_at timestamp with time zone, updated_at timestamp with time zone

**learning_path_topics**: path_id uuid, topic_id uuid, position integer

**learning_paths**: id uuid, slug text, title text, description text, difficulty difficulty_level, status content_status, created_by uuid, created_at timestamp with time zone, updated_at timestamp with time zone

**learning_streaks**: user_id uuid, current_streak integer, longest_streak integer, last_active_on date, updated_at timestamp with time zone

**lesson_bookmarks**: user_id uuid, lesson_id uuid, note text, created_at timestamp with time zone

**lesson_references**: id uuid, lesson_id uuid, citation text, url text, source_type text, accessed_on date, position integer, created_at timestamp with time zone

**lesson_resources**: id uuid, lesson_id uuid, kind text, title text, url text, creator text, position integer, created_at timestamp with time zone

**lesson_revisions**: id uuid, lesson_id uuid, version integer, title text, body jsonb, edited_by uuid, change_note text, created_at timestamp with time zone

**lessons**: id uuid, topic_id uuid, slug text, title text, summary text, difficulty difficulty_level, body jsonb, search_text text, status content_status, review_status review_status, ai_assisted boolean, author_id uuid, editor_id uuid, reading_minutes integer, jurisdiction text, is_time_sensitive boolean, original_published_on date, last_verified_on date, version integer, published_at timestamp with time zone, created_at timestamp with time zone, updated_at timestamp with time zone

**moderation_actions**: id uuid, moderator_id uuid, community_id uuid, action text, target_type text, target_id uuid, reason text, created_at timestamp with time zone

**notifications**: id uuid, user_id uuid, type text, actor_id uuid, entity_type text, entity_id uuid, data jsonb, read_at timestamp with time zone, created_at timestamp with time zone

**platform_settings**: key text, value jsonb, is_public boolean, updated_at timestamp with time zone

**post_bookmarks**: user_id uuid, post_id uuid, created_at timestamp with time zone

**post_reports**: id uuid, post_id uuid, reporter_id uuid, reason text, details text, status report_status, handled_by uuid, handled_at timestamp with time zone, created_at timestamp with time zone

**post_votes**: post_id uuid, user_id uuid, value smallint, created_at timestamp with time zone

**posts**: id uuid, community_id uuid, author_id uuid, kind text, title text, body text, url text, score integer, comment_count integer, is_locked boolean, status moderation_state, created_at timestamp with time zone, updated_at timestamp with time zone

**profiles**: id uuid, username extensions.citext, display_name text, bio text, avatar_url text, visibility profile_visibility, plan text, created_at timestamp with time zone, updated_at timestamp with time zone

**question_followers**: question_id uuid, user_id uuid, created_at timestamp with time zone

**questions**: id uuid, author_id uuid, community_id uuid, title text, body text, accepted_answer_id uuid, status moderation_state, created_at timestamp with time zone, updated_at timestamp with time zone

**quiz_answers**: attempt_id uuid, question_id uuid, option_id uuid, is_correct boolean

**quiz_attempts**: id uuid, user_id uuid, quiz_id uuid, score integer, max_score integer, passed boolean, created_at timestamp with time zone

**quiz_options**: id uuid, question_id uuid, option_text text, is_correct boolean, position integer

**quiz_questions**: id uuid, quiz_id uuid, prompt text, explanation text, position integer

**quizzes**: id uuid, lesson_id uuid, title text, pass_mark integer, status content_status, created_at timestamp with time zone, updated_at timestamp with time zone

**rate_limits**: key text, window_start timestamp with time zone, hits integer

**related_topics**: topic_id uuid, related_topic_id uuid

**source_feeds**: id uuid, name text, url text, is_active boolean, last_fetched_at timestamp with time zone, created_at timestamp with time zone

**subject_categories**: subject_id uuid, category_id uuid

**subjects**: id uuid, category_id uuid, slug text, name text, description text, position integer, is_visible boolean, created_at timestamp with time zone, updated_at timestamp with time zone

**topic_media**: id uuid, topic_id uuid, kind text, title text, url text, creator text, note text, position integer, added_by uuid, created_at timestamp with time zone

**topics**: id uuid, subject_id uuid, slug text, title text, summary text, difficulty difficulty_level, position integer, status content_status, created_at timestamp with time zone, updated_at timestamp with time zone

**user_blocks**: blocker_id uuid, blocked_id uuid, created_at timestamp with time zone

**user_follows**: follower_id uuid, followee_id uuid, created_at timestamp with time zone

**user_interests**: user_id uuid, category_id uuid, created_at timestamp with time zone

**user_learning_progress**: user_id uuid, lesson_id uuid, status text, progress_pct integer, last_viewed_at timestamp with time zone, updated_at timestamp with time zone

**user_preferences**: user_id uuid, theme text, reduced_motion boolean, daily_topic boolean, tts_voice text, tts_rate numeric(3,2), created_at timestamp with time zone, updated_at timestamp with time zone

**user_roles**: id uuid, user_id uuid, role app_role, granted_by uuid, created_at timestamp with time zone

**user_settings**: user_id uuid, locale text, timezone text, email_notifications boolean, notify_replies boolean, notify_votes boolean, notify_announcements boolean, created_at timestamp with time zone, updated_at timestamp with time zone
