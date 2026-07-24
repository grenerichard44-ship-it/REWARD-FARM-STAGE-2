# REWARD FARM — SYSTEM ARCHITECTURE, BACKEND CONTRACT & AGENT TAKEOVER GUIDE

> **DOCUMENT STATUS:** Authoritative Technical Blueprint & Handover Spec  
> **TARGET PROJECT:** Reward Farm Admin Platform & Reward Farm User App (Standalone 2D/3D Game HUD)  
> **SHARED FIREBASE PROJECT ID:** `ai-studio-rewardfarmadminp-c9468324-112b-44ca-8181-46906aecd4f2`

---

## 1. PROJECT INTRODUCTION & DUAL-APP SYSTEM OVERVIEW

**Reward Farm** is a dual-application gamified ad-engagement and reward distribution platform:
1. **Reward Farm Admin Platform (This Codebase):** The authoritative control center used by administrators to manage global reward campaigns, ingest and sync YouTube channels/videos, configure farms and task rules, review submission proofs, process payout requests, and log audit entries.
2. **Reward Farm User App (Standalone Mobile/Web Game HUD):** The user-facing mobile-first 2D/3D isometric game HUD application specified in the **Reward Farm - Accurate Product and UI Blueprint** (Pages 1–20). Users explore Campaign City, purchase farms, enter the Media Barn, complete video watch & earn tasks, collect GEMs, and request wallet payouts.

### Key Architectural Rule:
Both applications operate on the **SAME shared Firebase Firestore database**. The Admin App acts as the authoritative content publisher and reviewer, while the User App acts as the real-time consumer and task runner.

---

## 2. SHARED BACKEND WIRING & FIRESTORE DATABASE SCHEMA

All collections are live in Firestore under `ai-studio-rewardfarmadminp-c9468324-112b-44ca-8181-46906aecd4f2`.

### Collection Contracts & Schemas

#### 1. `campaigns`
Published by Admin; displayed in User App's **Campaign City** district list.
```ts
export interface Campaign {
  id: string;
  title: string;
  description: string;
  status: 'draft' | 'published' | 'paused' | 'closed';
  created_by: string;
  starts_at: string | null;
  ends_at: string | null;
  visual_theme: string; // "default" | "cosmic" | "sunset" | "retro"
  accent_color: string; // e.g. "#2E7D32"
  created_at: string;
  updated_at: string;
  attached_farm_ids?: string[];
  attached_task_ids?: string[];
}
```

#### 2. `farms`
Managed by Admin; bought and owned by users in User App's **All Farms / Farm Discovery** catalogue.
```ts
export interface Farm {
  id: string;
  title: string;
  description: string;
  gem_price: number; // Stored in GEM CENTS (e.g. 120 GEMs = 120)
  capacity_limit: number; // 0 = unlimited
  supply_limit: number;
  status: 'draft' | 'published' | 'paused' | 'closed';
  attached_campaign_ids: string[];
  expected_activity_level: 'low' | 'medium' | 'high';
  ownership_count: number;
  created_at: string;
  updated_at: string;
}
```

#### 3. `tasks`
Tasks assigned to farms and campaigns. User App reads published tasks inside the **Media Barn**.
```ts
export interface Task {
  id: string;
  campaign_id: string;
  farm_id: string;
  current_version: number;
  title: string;
  instructions: string;
  reward_cents: number; // Stored in GEM CENTS (e.g. 12 GEMs = 12)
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
  };
  activities?: TaskActivity[];
  created_at: string;
  updated_at: string;
}
```

#### 4. `submissions`
Created when a user completes a video watch task or proof. Read/Reviewed by Admin in **Submission Review**.
```ts
export interface Submission {
  id: string;
  task_id: string;
  task_version_id: string;
  user_id: string;
  status: 'pending' | 'approved' | 'rejected' | 'expired';
  verification_path: 'manual' | 'auto';
  period_key: string; // 'once' or YYYY-MM-DD
  user_email?: string;
  user_name?: string;
  task_title?: string;
  task_reward_cents?: number;
  reviewed_by: string | null;
  reviewed_at: string | null;
  rejection_reason: string | null;
  created_at: string;
}
```

#### 5. `ledger_entries` & `payout_requests`
Real-time financial transactions and payout approvals.
```ts
export interface LedgerEntry {
  id: string;
  user_id: string;
  amount_cents: number; // positive = earned GEMs, negative = spent GEMs
  type: 'task_reward' | 'admin_correction' | 'farm_purchase';
  reference_id: string | null;
  created_at: string;
}

export interface PayoutRequest {
  id: string;
  user_id: string;
  wallet_address_id: string | null;
  amount_cents: number;
  status: 'requested' | 'paid' | 'dismissed';
  wallet_address?: string;
  wallet_network?: string; // e.g. "USDT (TRC20)"
  processed_by: string | null;
  processed_at: string | null;
  created_at: string;
}
```

---

## 3. USER APP BLUEPRINT SPECIFICATION (EXACT VISUAL SOURCE OF TRUTH)

The User App MUST strictly follow the 20-page **Reward Farm - Accurate Product and UI Blueprint**:

### 1. Navigation & Screen Hierarchy
- **Bottom Navigation Order:** `Farm` | `Campaign City` | `Tasks` | `Vault` | `Profile`
- **HUD Shell:** Dark blue-green palette (`#0F172A`, `#064E3B`), bright lime-green primary buttons (`#22C55E` / `#10B981`), golden GEM accents (`#F59E0B`), and crisp white 2D text overlay.

### 2. World Camera Levels
- **Empire View:** Elevated isometric world showing distant mountains, pine forest, farm, Campaign City (blue shield marker), and river.
- **Estate View:** Owned land plots, roads, and locked expansion plots.
- **Farm View:** Close-up of selected farm with workers, crops, and local 3-item navigation (`Tasks`, `Build`, `Market`).

### 3. Media Barn & Watch & Earn Player
- Staged wooden interior entry screen -> Task Details -> Standard rectangular video player with progress bar, seconds remaining counter, and reward payout trigger (`+12 GEM`).
- Completion screen features full celebration modal with treasure chest, golden light particles, and direct GEM balance auto-credit.
- **YouTube Playlist WebView Component (`/src/components/YouTubePlaylistWebView.tsx`):** A pixel-accurate mobile YouTube playlist drawer reproduction (supporting active play indicator `▶`, thumbnail duration pill overlays, title line-clamp, channel titles, shuffle, loop, and options menu). Both Admin Media Library and Video Pickers include direct launcher buttons for this layout.

---

## 4. INSTRUCTIONS FOR THE AI CODING AGENT / DEVELOPER TAKEOVER

When continuing development or building the standalone User App in a separate AI Studio project:

1. **Do NOT modify Admin Schema or Database credentials:** Use the existing Firebase project config from `firebase-applet-config.json` or initialization parameters.
2. **Maintain Standard Data Mapping:**
   - 1 GEM = 1 `amount_cents` unit.
   - Farm purchases create a negative `ledger_entries` item and increment user's owned farms collection.
   - Task completion creates an `approved` or `pending` `submission` and positive `ledger_entry`.
3. **Preserve HUD/3D Boundary:** All textual values, buttons, timers, and balances MUST stay in pure 2D DOM/React overlays above the 2.5D/3D canvas.
4. **Header Cleanliness:** The Admin App header shows "Welcome, Admin!" with a live Digital Clock (12H/24H & Timezone selection) and cleanly aligned action buttons. Do not re-add removed promotional banners or unnecessary placeholder cards.

---

## 5. AUDIT & LOGGING DIRECTORIES

- Root Configuration: `/metadata.json`, `package.json`, `tsconfig.json`
- Types Definition File: `/src/types.ts`
- Seeder Utilities: `/src/utils/seeder.ts`
- Handover Guide: `/PROJECT_TAKEOVER_GUIDE.md`

*This document serves as the permanent handover blueprint for developers and AI agents taking over the codebase.*
