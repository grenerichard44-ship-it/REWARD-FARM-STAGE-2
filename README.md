# Reward Farm Admin Platform

Welcome to the **Reward Farm Admin Platform** repository. This platform serves as the central administrative hub for managing global reward campaigns, syncing YouTube video feeds, configuring farms, auditing submissions, processing payout requests, and controlling platform-wide ledger states.

---

## 🛠️ Project Documentation & Handoff Guide

For detailed technical architecture, shared database schema breakdown, and agent takeover instructions for building the standalone **Reward Farm User App**, please refer to:

👉 **[PROJECT_TAKEOVER_GUIDE.md](./PROJECT_TAKEOVER_GUIDE.md)**

---

## 🚀 Key Features

1. **Dashboard & Live Analytics:**
   - Real-time system status with a customizable **Digital Clock** (12H / 24H toggle and multiple timezone support: Local, UTC, EST, PST, GMT, JST).
   - High-level metric overview for Campaign Cities, Farm Catalog, Pending Reviews, and Payout Requests.

2. **Global Campaigns Registry:**
   - Create, edit, publish, pause, or close reward campaigns.
   - Attach reusable farms and video tasks to specific campaigns.

3. **YouTube Media & Task Center:**
   - Synchronize official YouTube channels, playlists, and bulk video URLs.
   - Assign video watch tasks with customizable minimum watch times and GEM rewards.

4. **Submission Review & Payout Management:**
   - Audit user proof submissions (manual and automated checks).
   - Approve or dismiss payout requests with real-time wallet address verification.

5. **Shared Firebase Infrastructure:**
   - Firebase Project ID: `ai-studio-rewardfarmadminp-c9468324-112b-44ca-8181-46906aecd4f2`
   - Real-time sync with Firestore database collections (`campaigns`, `farms`, `tasks`, `submissions`, `payout_requests`, `ledger_entries`, `profiles`).

---

## 📋 Developer Quick Start

```bash
# Install dependencies
npm install

# Start local development server
npm run dev

# Run linter
npm run lint

# Compile production build
npm run build
```

---

*Refer to [PROJECT_TAKEOVER_GUIDE.md](./PROJECT_TAKEOVER_GUIDE.md) for full instructions on maintaining data contracts and building the standalone User App.*
