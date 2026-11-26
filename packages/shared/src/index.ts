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

export interface Article {
  id: number;
  slug: string;
  issue_no: number;
  title: string;
  subtitle: string;
  summary: string;
  content_md: string;
  bilingual_blocks: BilingualBlock[];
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
}

export interface DailyBrief {
  id: number;
  brief_date: string;
  headline: string;
  intro: string;
  items: DailyBriefItem[];
  status: PublishStatus;
  created_at: string;
  updated_at: string;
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
  role: UserRole;
  membership_tier: MembershipTier;
  membership_expires_at: string | null;
  ask_quota_used: number;
  ask_quota_limit: number;
  created_at: string;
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
