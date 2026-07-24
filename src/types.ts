export interface Profile {
  id: string;
  display_name: string;
  status: 'active' | 'suspended' | 'deleted';
  preferred_language: string;
  timezone: string;
  notification_preferences: {
    email: boolean;
    push: boolean;
    in_app: boolean;
  };
  theme: 'light' | 'dark' | 'system';
  ai_guide_enabled: boolean;
  ai_guide_auto_enabled_via: string | null;
  created_at: string;
  updated_at: string;
  email: string; // convenient join
}

export interface AdminUser {
  id: string;
  user_id: string;
  role: 'admin' | 'super_admin';
  invited_by: string | null;
  disabled_at: string | null;
  last_login_at: string | null;
  created_at: string;
  email: string;
}

export interface WalletAddress {
  id: string;
  user_id: string;
  network: string; // e.g. "USDT TRC20", "bank transfer", "cash"
  address: string;
  label: string;
  is_default: boolean;
  created_at: string;
  updated_at: string;
}

export interface Campaign {
  id: string;
  title: string;
  description: string;
  status: 'draft' | 'published' | 'paused' | 'closed';
  created_by: string;
  starts_at: string | null;
  ends_at: string | null;
  visual_theme: string; // e.g. "default", "cosmic", "sunset", "retro"
  accent_color: string; // e.g. "#2E7D32"
  created_at: string;
  updated_at: string;
  attached_farm_ids?: string[]; // list of attached farm IDs
  attached_task_ids?: string[]; // list of attached task IDs
}

export interface Farm {
  id: string;
  title: string;
  description: string;
  gem_price: number; // in GEM CENTS
  capacity_limit: number; // max buyers, 0 = unlimited
  supply_limit: number; // max supply, 0 = unlimited
  status: 'draft' | 'published' | 'paused' | 'closed';
  attached_campaign_ids: string[]; // campaign IDs where this farm is placed
  created_at: string;
  updated_at: string;
  expected_activity_level: 'low' | 'medium' | 'high';
  ownership_count: number;
}

export interface TaskActivity {
  id: string;
  type: 'watch_video' | 'like_video' | 'comment_video' | 'submit_proof' | 'visit_link' | 'custom';
  title: string;
  description?: string;
  youtube_url?: string;
  video_id?: string;
  thumbnail_url?: string;
  min_watch_seconds?: number;
  external_url?: string;
  proof_type?: 'none' | 'text' | 'screenshot' | 'link';
}

export interface Task {
  id: string;
  campaign_id: string;
  current_version: number;
  title: string;
  instructions: string;
  reward_cents: number; // stored in BIGINT/number, GEM CENTS
  max_completions: number | null;
  completions_count: number;
  status: 'draft' | 'published' | 'paused' | 'closed';
  proof_types: string[]; // e.g. ['none', 'text', 'link']
  repeat_type: 'once' | 'daily' | 'cooldown';
  cooldown_seconds: number | null;
  max_completions_per_user: number | null;
  expires_at: string | null;
  locked: boolean;
  verification_method: 'webhook' | 'sdk_event' | 'pixel' | 'manual';
  verification_config: {
    youtube_url?: string;
    video_id?: string;
    min_watch_seconds?: number;
    seek_tolerance_seconds?: number;
    focus_rule_enabled?: boolean;
    replay_rule_enabled?: boolean;
    shared_secret?: string;
    expected_event_name?: string;
  };
  activities?: TaskActivity[];
  verification_timeout_seconds: number | null;
  created_at: string;
  updated_at: string;
  farm_id: string; // attached to a Farm
}

export interface TaskVersion {
  id: string;
  task_id: string;
  version_number: number;
  title: string;
  instructions: string;
  reward_cents: number;
  proof_types: string[];
  repeat_type: 'once' | 'daily' | 'cooldown';
  cooldown_seconds: number | null;
  verification_method: 'webhook' | 'sdk_event' | 'pixel' | 'manual';
  verification_config: any;
  activities?: TaskActivity[];
  verification_timeout_seconds: number | null;
  campaign_id: string;
  campaign_title: string;
  created_at: string;
}

export interface Submission {
  id: string;
  task_id: string;
  task_version_id: string;
  user_id: string;
  status: 'pending' | 'approved' | 'rejected' | 'expired';
  verification_path: 'manual' | 'auto';
  verification_deadline: string | null;
  match_token: string | null;
  verified_by: 'admin' | 'system';
  period_key: string; // 'once', date like '2026-07-20' etc.
  reviewed_by: string | null;
  reviewed_at: string | null;
  rejection_reason: string | null;
  created_at: string;
  // Joins
  user_email?: string;
  user_name?: string;
  task_title?: string;
  task_reward_cents?: number;
  submission_notes?: {
    text_content?: string;
    link?: string;
  };
}

export interface LedgerEntry {
  id: string;
  user_id: string;
  amount_cents: number; // positive = credit, negative = correction
  type: 'task_reward' | 'admin_correction';
  reference_id: string | null; // submission ID or null
  created_by: string | null; // admin user ID
  note: string | null;
  created_at: string;
  // joins
  user_email?: string;
  task_title?: string;
}

export interface PayoutRequest {
  id: string;
  user_id: string;
  wallet_address_id: string | null;
  amount_cents: number;
  status: 'requested' | 'paid' | 'dismissed';
  note: string | null;
  processed_by: string | null;
  processed_at: string | null;
  created_at: string;
  updated_at: string;
  // Joins
  user_email?: string;
  wallet_address?: string;
  wallet_network?: string;
}

export interface AuditLog {
  id: string;
  actor_id: string | null;
  actor_email?: string;
  action: string;
  target_table: string;
  target_id: string;
  before_state: any;
  after_state: any;
  created_at: string;
}

export interface AiConversation {
  id: string;
  user_id: string;
  status: 'active' | 'archived';
  started_at: string;
  last_message_at: string;
  user_email?: string;
}

export interface AiMessage {
  id: string;
  conversation_id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  tool_calls: any;
  suggested_task_ids: string[] | null;
  suggested_campaign_ids: string[] | null;
  flagged: boolean;
  created_at: string;
}
