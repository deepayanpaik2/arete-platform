export type DifficultyLevel = 'beginner' | 'intermediate' | 'advanced';
export type PublicationStatus = 'draft' | 'under_review' | 'published' | 'archived';
export type UserRole = 'member' | 'moderator' | 'editor' | 'admin';
export type ProfileVisibility = 'public' | 'members' | 'private';
export type DomainGroup = 'core' | 'india' | 'sports';
export type ProgramType =
  | 'general'
  | 'india'
  | 'india_state'
  | 'india_ut'
  | 'west_bengal'
  | 'odisha'
  | 'current_affairs'
  | 'sports';

export interface LessonStructuredContent {
  introduction?: string;
  what_is_this?: string;
  why_understand?: string;
  simple_explanation?: string;
  detailed_explanation?: string;
  real_world_examples?: Array<{ title: string; description: string }>;
  important_concepts?: Array<{ term: string; explanation: string }>;
  historical_background?: string;
  practical_applications?: string[];
  common_misconceptions?: Array<{ misconception: string; reality: string }>;
  important_terminology?: Array<{ term: string; definition: string }>;
  key_takeaways?: string[];
  medical_disclaimer?: string;
  awaiting_publication_note?: string;
}

export interface CategoryRecord {
  id: string;
  code: string;
  slug: string;
  name: string;
  description: string;
  domain_group: DomainGroup;
  icon_name: string;
  accent_color: string;
  sort_order: number;
  is_featured: boolean;
}

export interface SubjectRecord {
  id: string;
  category_id: string;
  slug: string;
  name: string;
  description: string;
  difficulty_overview: string;
  sort_order: number;
}

export interface TopicRecord {
  id: string;
  subject_id: string;
  slug: string;
  name: string;
  summary: string;
  difficulty: DifficultyLevel;
  estimated_minutes: number;
  is_featured: boolean;
  program_type: ProgramType;
  jurisdiction: string | null;
  metadata: Record<string, unknown>;
  sort_order: number;
}

export interface LessonRecord {
  id: string;
  topic_id: string;
  slug: string;
  title: string;
  level: DifficultyLevel;
  status: PublicationStatus;
  reading_time_minutes: number;
  author_id: string | null;
  editor_id: string | null;
  content: LessonStructuredContent;
  is_daily_feature: boolean;
  is_time_sensitive: boolean;
  original_published_at: string | null;
  last_verified_at: string | null;
  verification_status: 'editorial_pending' | 'verified' | 'historical';
  jurisdiction: string | null;
  published_at: string | null;
  updated_at: string;
}

export interface ProfileRecord {
  id: string;
  username: string;
  display_name: string;
  avatar_url: string | null;
  bio: string;
  visibility: ProfileVisibility;
  primary_role: UserRole;
  current_streak: number;
  longest_streak: number;
  xp_points: number;
  created_at: string;
  updated_at: string;
}

export interface NotificationRecord {
  id: string;
  recipient_id: string;
  actor_id: string | null;
  type:
    | 'reply'
    | 'comment'
    | 'upvote'
    | 'answer'
    | 'mention'
    | 'discussion'
    | 'announcement'
    | 'moderation';
  title: string;
  body: string;
  link_url: string | null;
  is_read: boolean;
  metadata: Record<string, unknown>;
  created_at: string;
}
