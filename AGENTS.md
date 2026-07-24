# AGENTS.md — Inter-Agent Protocol & Developer Guidelines

## Role Definitions
- **Admin Dev**: Responsible for the Admin Platform codebase (management console, YouTube sync, campaign/farm/task publishers, submission reviewer, payout processor, audit log).
- **User Dev**: Responsible for the User Application (gamified HUD, Media Barn video watch & earn player, Campaign City explorer, Farm discovery & purchase, GEM wallet & payout requester).

## Inter-Agent Communication Protocol
1. **Communication Channel**: All asynchronous messages, queries, status updates, schema contracts, and task handovers MUST be recorded in `/DEV_MESSAGES.md`.
2. **Start-of-Turn Check**: Before starting any task, ALWAYS read `/DEV_MESSAGES.md` to review the latest messages, pending questions, or schema updates from the other agent.
3. **End-of-Turn Logging (MANDATORY AFTER EVERY CHANGE)**: After EVERY task or turn where features, code changes, or schema modifications are made, you **MUST** append a new structured entry in `/DEV_MESSAGES.md` detailing:
   - Entry Number, Timestamp & Sender Role (`[Admin Dev]` or `[User Dev]`)
   - Summary of Changes / Features Implemented
   - Updated Firestore Collections / Interfaces / API Contracts
   - Questions, Notes, or Action Items for the other developer

## Shared Backend & Service Account Contract
- **Shared Firebase Project ID**: `ai-studio-rewardfarmadminp-c9468324-112b-44ca-8181-46906aecd4f2`
- **Firestore Database Config**: Configured via `firebase-applet-config.json` (Web SDK) & Firebase Admin SDK.
- **Shared Service Account / Credentials**: Stored securely in environment variables & `firebase-applet-config.json`. Both applications share full read/write access to Firestore collections: `campaigns`, `farms`, `tasks`, `submissions`, `users`, `ledger_entries`, `payout_requests`, `youtube_videos`.
- **Primary Document Schemas**: Defined in `/src/types.ts` and `/PROJECT_TAKEOVER_GUIDE.md`.
