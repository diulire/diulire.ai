export const ARTICLE_CATEGORIES = [
  '产品发布',
  '研究解读',
  '深度',
  'AI 实操',
  '商业视觉实战',
  '商业动态',
  '洞察',
] as const;

export type ArticleCategory = (typeof ARTICLE_CATEGORIES)[number];

export type PublishStatus = 'published' | 'draft' | 'archived';
export type UserRole = 'user' | 'editor' | 'admin';
export type MembershipTier = 'free' | 'monthly' | 'yearly';
export type InquiryType = 'enterprise' | 'beta' | 'cocreate' | 'submit_app';
export type InquiryStatus = 'new' | 'contacted' | 'done';

export interface BilingualBlock {
  en: string;
  zh: string;
}

export interface ArticleReference {
  title: string;
  url: string;
  source_name?: string;
}

export interface Article {
  id: number;
  slug: string;
  issue_no: number;
  title: string;
  subtitle: string;
  summary: string;
  content_md: string;
  bilingual_blocks: BilingualBlock[];
  key_takeaways?: string[];
  references?: ArticleReference[];
  category: ArticleCategory;
  tags: string[];
  source_name: string;
  source_url: string;
  cover_image: string;
  read_minutes: number;
  is_featured: boolean;
  is_verified: boolean;
  has_podcast: boolean;
  podcast_duration: string;
  podcast_audio_url: string;
  status: PublishStatus;
  views_count: number;
  likes_count?: number;
  published_at: string;
  created_at: string;
  updated_at: string;
}

export interface DailyBriefItem {
  id: string;
  title: string;
  one_liner: string;
  key_metrics: string;
  useful_for: string;
  category: ArticleCategory;
  source_name: string;
  source_url: string;
  article_slug?: string;
  is_new?: boolean;
  round_label?: string;
  added_at?: string;
}

export interface DailyThread {
  id: string;
  title: string;
  category: ArticleCategory;
  summary: string;
  items: DailyBriefItem[];
}

export interface DailyRoundInfo {
  label: string;
  updated_at: string;
  added_count: number;
}

export interface DailyBrief {
  id: number;
  brief_date: string;
  headline: string;
  intro: string;
  items: DailyBriefItem[];
  threads?: DailyThread[];
  quick_items?: DailyBriefItem[];
  rounds?: DailyRoundInfo[];
  scanned_count?: number;
  read_minutes?: number;
  status: PublishStatus;
  created_at: string;
  updated_at: string;
}

export interface UserBriefPrefs {
  categories: string[];
  max_items: number;
  delivery_hour: number;
  updated_at?: string;
}

export interface WeeklyIssue {
  id: number;
  issue_number: number;
  code: string;
  date_range: string;
  headline: string;
  summary: string;
  cover_article_id: number | null;
  must_read_ids: number[];
  article_ids: number[];
  active_days: number;
  status: PublishStatus;
  published_at: string;
  cover_article?: Article | null;
  must_reads?: Article[];
  articles?: Article[];
}

export interface Topic {
  id: number;
  slug: string;
  title: string;
  subtitle: string;
  category: string;
  steps: string[];
  cover_image: string;
  article_ids: number[];
  sort_order: number;
  status: PublishStatus;
  updated_at: string;
  article_count?: number;
  articles?: Article[];
}

export interface PodcastEpisode {
  id: number;
  episode_no: number;
  title: string;
  description: string;
  duration: string;
  article_slug: string;
  audio_url: string;
  is_member_only: boolean;
  published_at: string;
}

export interface InspirationItem {
  id: number;
  title: string;
  before_text: string;
  after_text: string;
  full_guide_md: string;
  source_name: string;
  source_url: string;
  tags: string[];
  is_member_only: boolean;
  status?: PublishStatus;
  published_at: string;
  locked?: boolean;
}

export interface StudioProduct {
  id: number;
  name: string;
  tagline: string;
  description: string;
  platform: string;
  badge: string;
  url: string;
  status: 'live' | 'beta' | 'custom';
  sort_order: number;
}

export interface UserProfile {
  id: number;
  email: string;
  name: string;
  avatar_url?: string | null;
  auth_provider?: 'password' | 'google';
  role: UserRole;
  membership_tier: MembershipTier;
  membership_expires_at: string | null;
  ask_quota_used: number;
  ask_quota_limit: number;
  created_at: string;
}

export interface AuthProviderConfig {
  google_client_id: string | null;
  google_enabled: boolean;
}

export interface BookmarkEntry {
  id: number;
  article_id: number;
  created_at: string;
  article: Article;
}

export interface ReadingHistoryEntry {
  id: number;
  article_id: number;
  progress: number;
  updated_at: string;
  article: Article;
}

export interface NoteEntry {
  id: number;
  article_id: number;
  quote_text: string;
  note_text: string;
  created_at: string;
  article_title?: string;
  article_slug?: string;
}

export interface AskCitation {
  index: number;
  article_id: number;
  slug: string;
  title: string;
  category: string;
  excerpt: string;
}

export interface AskResponse {
  question: string;
  answer: string;
  citations: AskCitation[];
  remaining_quota: number;
  quota_limit: number;
}

export interface SubscriptionRecord {
  id: number;
  email: string;
  plan: string;
  status: 'active' | 'unsubscribed';
  created_at: string;
}

export interface InquiryRecord {
  id: number;
  type: InquiryType;
  name: string;
  contact: string;
  company_or_product: string;
  message: string;
  status: InquiryStatus;
  created_at: string;
}

export interface SiteSettings {
  site_name: string;
  site_subtitle: string;
  tagline: string;
  motto: string;
  monthly_price_usd: string;
  yearly_price_usd: string;
  yearly_price_cny: string;
  announcement: string;
  daily_send_time: string;
}

export interface AdminDashboardStats {
  total_articles: number;
  published_articles: number;
  draft_articles: number;
  total_daily_briefs: number;
  total_weekly_issues: number;
  total_topics: number;
  total_podcasts: number;
  total_inspirations: number;
  total_users: number;
  paid_members: number;
  total_subscriptions: number;
  pending_inquiries: number;
  total_views: number;
  category_breakdown: Array<{ category: string; count: number }>;
  recent_articles: Article[];
  recent_inquiries: InquiryRecord[];
}

export interface PipelineRun {
  id: number;
  trigger_type: 'manual' | 'scheduled';
  status: 'running' | 'succeeded' | 'failed';
  model_name: string;
  publish_mode: 'draft' | 'published';
  raw_scanned: number;
  raw_kept: number;
  articles_created: number;
  inspirations_created: number;
  daily_items_count: number;
  error_message: string;
  started_at: string;
  finished_at: string | null;
}

export interface RawFeedItem {
  id: number;
  run_id: number | null;
  source_name: string;
  source_type: string;
  title: string;
  url: string;
  summary: string;
  published_at: string;
  fetched_at: string;
  score: number;
  decision: 'scanned' | 'kept' | 'dropped';
  brief_date: string;
}

export interface PipelineStatusResponse {
  gemini_configured: boolean;
  gemini_model: string;
  auto_enabled: boolean;
  is_running: boolean;
  sources: Array<{ name: string; type: string; url: string }>;
  pending_drafts: {
    articles: number;
    daily_briefs: number;
    inspirations: number;
    total: number;
  };
  latest_run: PipelineRun | null;
  recent_runs: PipelineRun[];
}

export interface PipelineDraftsResponse {
  articles: Article[];
  daily_briefs: DailyBrief[];
  inspirations: InspirationItem[];
  recent_raw_items: RawFeedItem[];
}

export interface HomeTodaySummary {
  date_iso: string;
  date_label: string;
  updated_at: string;
  updated_time_label: string;
  today_articles_count: number;
  is_today_daily: boolean;
  since_ts: string | null;
  daily_read_minutes: number;
  funnel: {
    scanned: number;
    kept: number;
    articles: number;
    inspirations: number;
  };
  since_delta: {
    articles: number;
    inspirations: number;
    daily_items: number;
  } | null;
  highlights: {
    latest_articles: Article[];
    top_daily_item: DailyBriefItem | null;
    daily_total: number;
    top_inspiration: InspirationItem | null;
    inspirations_total: number;
  };
}
