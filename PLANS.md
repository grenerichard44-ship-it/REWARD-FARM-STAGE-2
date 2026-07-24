# REWARD FARM USER APP — DEVELOPMENT PLANS

> **Status:** Ready for implementation  
> **Technology Stack:** React 19 + React Three Fiber + Drei + Firestore  
> **Shared Firebase Project:** `ai-studio-rewardfarmadminp-c9468324-112b-44ca-8181-46906aecd4f2`

---

## 🎮 Architecture Overview

The User App is a **state-driven WebGL world** rendered in real-time above a 2D HTML HUD.

```
RewardFarmApp
├── Screen-space HTML layer (React DOM)
│   ├── Player HUD (currency, notifications)
│   ├── Bottom navigation (Farm | Campaign City | Tasks | Vault | Profile)
│   ├── Detail sheets (campaign info, task details, payout forms)
│   ├── Dialogs & modals
│   └── Location labels
│
└── World-space WebGL canvas (React Three Fiber)
    ├── Terrain (heightmap or plane)
    ├── Mountains (instanced rocks + silhouettes)
    ├── River (water mesh with animation)
    ├── Pine forest (instanced trees)
    ├── User farm estate (barn, silos, fields, fences)
    ├── Campaign City (HQs per active campaign, roads, signs)
    ├── Workers (animated, Firestore-linked)
    ├── Roads & bridges
    ├── Weather & lighting
    └── Interactive map targets (raycast hit areas)
```

---

## 📦 Phase 1: Foundation & Firestore Wiring

### Dependencies
```bash
npm install three @react-three/fiber @react-three/drei react-spring
```

### Directory Structure
```
src/features/world/
├── RewardFarmWorld.tsx          # Main canvas + scene root
├── WorldScene.tsx                # Scene composition
├── useWorldState.ts              # Real-time Firestore listeners
├── cameras/
│   ├── CameraController.tsx       # Orthographic camera management
│   └── cameraStates.ts            # Fixed camera positions (empire/estate/farm)
├── terrain/
│   ├── Terrain.tsx                # Ground mesh
│   ├── Mountains.tsx              # Mountain silhouettes + instanced rocks
│   ├── River.tsx                  # Water mesh with wave animation
│   └── Roads.tsx                  # Road network mesh
├── farm/
│   ├── FarmEstate.tsx             # User's owned farms collection
│   ├── FarmBuilding.tsx           # Barn/silo/farmhouse (GLB asset)
│   ├── CropPlots.tsx              # Instanced crop plots (linked to tasks)
│   └── ConstructionState.tsx      # Farm build-in animations
├── city/
│   ├── CampaignCity.tsx           # Campaign HQs & city roads
│   ├── CampaignHeadquarters.tsx   # Per-campaign HQ building mesh
│   └── CityRoads.tsx              # Road network in city district
├── actors/
│   └── WorkerInstances.tsx        # Animated worker instances (Firestore-linked)
├── interaction/
│   ├── MapTarget.tsx              # Raycast hit areas (invisible cylinders)
│   ├── WorldSelection.ts          # Selection state
│   └── useWorldNavigation.ts      # Navigation & camera transitions
├── effects/
│   ├── HarvestAnimation.tsx       # Task completion celebration
│   ├── Weather.tsx                # Rain/snow/sun effects
│   └── DayNightLighting.tsx       # Time-based lighting
└── hud/
    ├── WorldHud.tsx               # HTML overlay shell
    ├── MapLabels.tsx              # Location name overlays
    ├── CurrencyDisplay.tsx        # GEM balance (from ledger_entries)
    ├── TaskDetailSheet.tsx        # Task info modal
    ├── CampaignDetailSheet.tsx    # Campaign info modal
    └── ProfitLossWidget.tsx       # GEM earnings display
```

### Firestore → 3D Data Mapping

| Firestore Collection | React State | 3D Element | Interaction |
|---|---|---|---|
| `campaigns` | `campaigns[]` | `CampaignHeadquarters[]` | Click → zoom & detail sheet |
| `farms` | `ownedFarms[]` | `FarmEstate`, `CropPlots` | Click → estate view |
| `tasks` | `activeTasks[]` | `CropPlot.state` enum | Click → task detail |
| `submissions` | `submissions[]` | `CropPlot.progress` (visual) | Auto-update on change |
| `ledger_entries` | `balance` | HUD currency display | Animate on change |
| `payout_requests` | `payouts[]` | Vault UI | Create via form |

### Camera System

Three fixed orthographic camera states with smooth transitions:

```ts
const CAMERA_STATES = {
  empire: {
    position: [18, 20, 18],
    target: [0, 0, 0],
    zoom: 42,
    label: "World Map"
  },
  estate: {
    position: [11, 14, 11],
    target: [-2, 0, 2],
    zoom: 58,
    label: "Your Farm"
  },
  city: {
    position: [7, 8, 7],
    target: [12, 0, -8],
    zoom: 78,
    label: "Campaign City"
  }
};
```

**No free rotation or unrestricted camera control.** Only these 3 fixed views.

---

## 🌍 Phase 2: World Composition

### Terrain & Landscape

**Background:**
- Snow-covered mountain range (silhouette + instanced rocks)
- Distant pine forest (sprite-based or low-poly)

**Left Midground:**
- Pine forest cluster (1000+ trees via `InstancedMesh`)
- Winding road connecting farm to city
- River flowing from mountains

**Foreground Center-Left (User's Farm):**
- Farmhouse (GLB asset)
- Barn (stage-1, stage-2, stage-3 variants based on farm_id)
- Silos (instanced)
- Fields with crop plots (state-driven)
- Fences (instanced)
- Workers (instanced, animated based on task state)
- Paths & gates

**Right Midground (Campaign City):**
- Campaign HQs (one per published campaign)
- Neon towers (theme-based: default/cosmic/sunset/retro)
- District roads (instanced road sections)
- Campaign beacons (animated)
- Construction scaffolding (for paused/draft campaigns)
- Street signs & markers

**Across World:**
- River (water mesh with Gerstner waves)
- Bridge (connects farm to city)
- Main road network (dirt/stone based on zone)

### Instancing Strategy (Performance)

Use `InstancedMesh` for high-count, low-variation objects:

| Object | Count (Desktop) | Count (Mobile) | Geometry | Rationale |
|---|---|---|---|---|
| Trees | 1200 | 450 | Cone (7 segments) | Forest backdrop |
| Crops | 800 | 300 | Cube (morphed) | Field plots |
| Fence posts | 200 | 80 | Cylinder | Perimeter |
| Road lamps | 150 | 50 | Cylinder + sphere | Path lighting |
| City windows | 400 | 100 | Plane | Building detail |
| Rocks | 300 | 100 | Icosahedron | Mountain scatter |

**Target render budget:**
- Desktop: 60 FPS, 100K vertices max, 50 draw calls
- Mobile: 30 FPS, 30K vertices max, 20 draw calls, no post-processing

---

## 🏗️ Phase 3: State-Driven Rendering

### Task State → Crop Plot Visual

```ts
// Firestore Task + Submission state determines crop appearance:

STATES:
  "unavailable"     → Hidden (not published)
  "ready"           → Dry crop plot (available to click)
  "active"          → Watered plot (user watching)
  "verifying"       → Growing crop (manual review pending)
  "verified"        → Fruiting crop (approved, ready to harvest)
  "completed"       → Glowing harvest (payout credited)

PROGRESS:
  0-30 seconds watched → Color intensity reflects progress
  >= min_watch_seconds → Crop matures visually
```

### Farm Purchase → Construction Animation

```ts
// Firestore ledger_entry + farm ownership change triggers:

STATES:
  "locked"          → Grayed-out plot in city (can't afford)
  "available"       → Bright plot (purchasable)
  "purchasing"      → Excavator + dust animation (1s)
  "constructing"    → Scaffolding visible (3-5s)
  "completed"       → Building appears, scaffolding gone
```

### Campaign Status → HQ Appearance

```ts
STATES:
  "draft"           → Blueprints on ground (not visible to user)
  "published"       → Lights on, beacon active, sign animated
  "paused"          → Lights dimmed, beacon off, sign static
  "closed"          → Building grayed out, boarded up
```

---

## 🎯 Phase 4: Interaction & Navigation

### Raycast Targets

Every navigable location is an invisible mesh:

```ts
type WorldTarget = 
  | "your-farm"           → Camera to estate view
  | "campaign-city"       → Camera to city view
  | "pine-forest"         → Open forest detail (nature info)
  | "mountain-range"      → Open mountain detail (scenic background)
  | "riverside"           → Open riverside detail (nature & fishing tasks)
  | "vault"               → Switch to Vault nav tab
  | "media-barn"          → Switch to Tasks nav tab
  | "campaign-{id}"       → Open campaign detail sheet + zoom to HQ
  | "farm-{id}"           → Open farm detail sheet + zoom to farm
  | "task-{id}"           → Open task detail sheet + highlight crop plot
```

### Click Flow

1. User clicks on 3D world mesh
2. Three.js raycaster finds intersection
3. `WorldSelection` state updates
4. `useWorldNavigation` animates camera (if location requires zoom)
5. Detail sheet opens or nav tab changes
6. Firestore data populates the sheet

---

## 📱 Phase 5: HUD & Detail Sheets

### Bottom Navigation

Fixed bottom bar with 5 tabs:

- **Farm** → Estate view (your farm & owned buildings)
- **Campaign City** → City view (browse campaigns)
- **Tasks** → Task list view (published tasks for current farm)
- **Vault** → Wallet & payout form (GEM balance, withdrawal requests)
- **Profile** → User settings (display name, timezone, language, theme)

### Detail Sheets (Modal Overlays)

Each opens when corresponding world element is clicked:

**Campaign Detail Sheet:**
- Title, description, visual theme swatch
- Start date, end date
- Attached farms list
- Attached tasks count & preview
- "Enter Campaign" button → zoom to HQ

**Farm Detail Sheet:**
- Title, description
- GEM price (if purchasable)
- Capacity limit & current owners
- Activity level badge
- "Purchase Farm" button → subtract GEM, add to owned_farms

**Task Detail Sheet:**
- Title, instructions
- Reward (GEM cents)
- Minimum watch time
- Repeat schedule (once/daily/cooldown)
- "Start Task" button → open video player
- Progress bar (if in progress)

**Video Player (Media Barn):**
- YouTube iframe with progress tracking
- Seconds remaining counter
- Min watch time threshold
- "Claim Reward" button (appears when threshold met)
- Celebration modal on success (+X GEM, coins, particles)

---

## 🔗 Phase 6: Real-Time Sync & State Management

### useWorldState Hook

```ts
function useWorldState() {
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [farms, setFarms] = useState<Farm[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [ledgerEntries, setLedgerEntries] = useState<LedgerEntry[]>([]);
  const [ownedFarms, setOwnedFarms] = useState<string[]>([]);
  const [balance, setBalance] = useState(0);

  useEffect(() => {
    // Subscribe to all collections in parallel
    const unsubs = [
      onSnapshot(collection(db, 'campaigns'), snap => setCampaigns(...)),
      onSnapshot(collection(db, 'farms'), snap => setFarms(...)),
      onSnapshot(collection(db, 'tasks'), snap => setTasks(...)),
      onSnapshot(collection(db, 'submissions'), snap => setSubmissions(...)),
      onSnapshot(collection(db, 'ledger_entries'), snap => {
        const entries = snap.docs.map(d => d.data() as LedgerEntry);
        setLedgerEntries(entries);
        // Sum positive entries for user balance
        const total = entries.reduce((sum, e) => sum + e.amount_cents, 0);
        setBalance(total);
      }),
    ];
    return () => unsubs.forEach(unsub => unsub());
  }, []);

  return {
    campaigns,
    farms,
    tasks,
    submissions,
    ledgerEntries,
    balance,
    ownedFarms,
  };
}
```

### Data Flow
```
Firestore onSnapshot
  ↓
useWorldState (React state)
  ↓
RewardFarmWorld (passes as props)
  ↓
WorldScene + individual components (read state)
  ↓
3D meshes render based on state
  ↓
User clicks → mutation → Firestore updates
  ↓
onSnapshot fires → state updates → re-render
```

**Latency:** <100ms from Firestore change to visual update (WebSocket)

---

## 📊 Performance Budget

### Desktop Target
- **FPS:** 60
- **Memory:** <200 MB
- **Total vertices:** 100K max
- **Draw calls:** <50
- **Shadow map:** 2048x2048
- **Tree instances:** 1200
- **Crop instances:** 800

### Mobile Target
- **FPS:** 30
- **Memory:** <100 MB
- **Total vertices:** 30K max
- **Draw calls:** <20
- **Shadow map:** 1024x1024
- **Tree instances:** 450
- **Crop instances:** 300
- **Post-processing:** Disabled

### Optimization Checklist
- [ ] Use `InstancedMesh` for trees, crops, fence posts, lamps
- [ ] LOD (level-of-detail) for distant mountains
- [ ] Frustum culling for off-screen elements
- [ ] Texture atlasing for building materials
- [ ] Web Workers for Firestore queries (optional, Phase 2)
- [ ] React.memo on all component instances
- [ ] useCallback on all event handlers

---

## 🎨 Asset Strategy

### GLB Assets (to be created/sourced)

```
/public/world/
├── terrain/
│   ├── empire-terrain.glb        # Base plane or heightmap
│   ├── mountains.glb              # Mountain silhouette
│   └── river-banks.glb            # River bed mesh
├── farm/
│   ├── barn-stage-1.glb           # Foundation (fresh farm)
│   ├── barn-stage-2.glb           # Partial construction
│   ├── barn-stage-3.glb           # Completed barn
│   ├── silo.glb                   # Grain storage
│   ├── farmhouse.glb              # Player residence
│   ├── field-plot.glb             # Single crop plot (morphs color)
│   └── fence.glb                  # Fence segment
├── city/
│   ├── campaign-hq-default.glb    # Generic HQ building
│   ├── campaign-hq-tech.glb       # Tech theme variant
│   ├── campaign-hq-media.glb      # Media theme variant
│   ├── campaign-hq-cosmic.glb     # Cosmic theme variant
│   ├── campaign-hq-sunset.glb     # Sunset theme variant
│   └── road-section.glb           # Road segment
├── nature/
│   ├── pine-tree.glb              # Pine tree (cone + trunk)
│   ├── rock.glb                   # Rock scatter piece
│   └── bridge.glb                 # River crossing
├── characters/
│   └── worker.glb                 # Animated worker (rig + animations)
└── ui/
    └── campaign-beacon.glb        # Floating beacon above HQ
```

### Asset Loading
```ts
import { useGLTF } from "@react-three/drei";

useGLTF.preload("/world/farm/barn-stage-1.glb");

function Barn({ stage }: { stage: 1 | 2 | 3 }) {
  const { scene } = useGLTF(`/world/farm/barn-stage-${stage}.glb`);
  return <primitive object={scene.clone()} />;
}
```

---

## 🔄 Phase 7: Testing & Synchronization

### Sync Verification Checklist
- [ ] Admin publishes campaign → appears in User App world <100ms
- [ ] Admin creates task → crop plot appears in User App farm
- [ ] User watches video (in User App) → submission created
- [ ] Admin approves submission → crop glows, HUD shows "+12 GEM"
- [ ] User purchases farm → farm appears in User App, balance decreases
- [ ] Multiple clients sync simultaneously (open both apps side-by-side)

### Dev Tool: Firestore Inspector
- Add browser DevTools panel to inspect live Firestore collections
- Show real-time listener counts
- Display sync latency (timestamp diff)

---

## 📝 Development Log Location

All progress updates must be logged in:
- **`/DEV_MESSAGES.md`** — Entry #005 onwards (User Dev perspective)
- Include: Date/time, status, completed features, schema changes, blockers

---

## ✅ Ready to Build

This plan is **complete, feasible, and aligned with the Admin App architecture.**

**Next steps:**
1. Install dependencies (`three`, `@react-three/fiber`, `@react-three/drei`, `react-spring`)
2. Create `src/features/world/` directory structure
3. Build `RewardFarmWorld.tsx` with orthographic canvas
4. Wire `useWorldState()` to Firestore
5. Implement 3 camera states
6. Test real-time sync with Admin App

