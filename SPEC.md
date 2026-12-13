# SPEC.md — Household Momentum & Skill Matrix App

## 1. Project Overview
A local-network, touch-friendly household task and skill-tracking web application designed for a **shared wall/fridge touchscreen (landscape v1)**, with responsive support for companion editing on laptops/phones and a future path to Android/iOS via PWA + Capacitor.

### Core Design Philosophy
- **ADHD-Friendly Momentum (Not a Rigid Schedule):** No punitive red overdue badges. Users weave freely between chores, big projects, and personal skills. Partial progress is first-class.
- **Role-Appropriate Views on One Device:** Zero login friction—1-tap profile switching between **All/Home**, **Adult**, and **Preteen** views, with automatic idle return to the Household Overview.
- **Dwarf Fortress-Inspired Skill Matrix:** Personal and household skills tracked on a fluid **0–16 named proficiency scale** with ramp-up stages and Minimum Viable Sessions (MVS) to eliminate starting friction.

---

## 2. Tech Stack & Architecture
- **Frontend:** React 18+ (Vite, TypeScript) + Tailwind CSS, configured as a **PWA** (`vite-plugin-pwa`).
- **Backend:** Python 3.11+ with **FastAPI**, **SQLAlchemy**, and **SQLite** (`household.db`).
- **Voice Capture:** Browser-native **Web Speech API** (zero external keys required for v1).
- **Optional LLM Collaborator:** Pluggable backend service (`llm_service.py`) supporting any OpenAI-compatible local endpoint (e.g., Ollama) or cloud API via `.env` config. App must function 100% deterministically if no LLM is configured.
- **Deployment:** Single local server serving the API + built static frontend on the LAN (e.g., `http://<host-ip>:8000`) so the wall tablet runs in fullscreen kiosk mode while laptops/phones use the same URL for keyboard-heavy editing.

---

## 3. UI & Touch Ergonomics (Landscape v1)

### Global Rules
- **Minimum Touch Target:** `56px × 56px` for all buttons, checkboxes, and increment pills. No hover-only menus or right-click dependencies.
- **Top Bar:**
  - 1-tap Profile Switcher pills (`All`, `Adult(s)`, `Preteen`).
  - Large **Mic / Quick Capture** button (opens Brain Dump modal with voice-to-text + optional keyboard input; requires only a title).
  - View tabs: **Today**, **Brain Dump**, **Projects**, **Skill Matrix**.
- **Idle Reset:** After 5 minutes of inactivity, auto-return to the `All` Today view.

### Main Views
1. **Today (3-Zone Landscape Dashboard):**
   - **Quick Context Filter Bar:** 1-tap pills (`All`, `I have 10m`, `Low Energy`, `Quick Finish`, `Try Something New`) powered by the Drift Engine.
   - **Left/Main Column (Active Momentum):** Unified list of today's household tasks, the **next single uncompleted subtask** of active big projects (with `Step X of Y` badge), and 1–2 active Skill sessions. Capped to ~6–8 visible cards with a "Show more" toggle.
   - **Right Column:**
     - **Preteen Routine Strip:** High-contrast daily habit cards (Music, Reading, Schoolwork, Chores) with a visual completion bar and gentle streak counter.
     - **Skill Pulse:** 2–3 suggested skills based on recency/cadence with a 1-tap **"Pick for Today"** button (`Quick MVS` | `Standard` | `Explore/Prep`).
2. **Preteen Mode (when Preteen profile is tapped):**
   - Scoped strictly to their routines, school habits, and assigned chores.
   - Extra-large cards with celebratory visual feedback on completion.
   - Optional 4-digit parent PIN (`parent_pin` in settings) to gate *editing/deleting* routine rules, while checking off tasks remains unrestricted.
3. **Projects & Brain Dump:**
   - **Brain Dump:** Unsorted inbox for raw thoughts. 1-tap actions to convert to a Task, break into Subtasks, assign to a Profile, or archive.
   - **Projects:** Recursive tree view of multi-step adult tasks (e.g., *Get oil changed* → *Check mileage* → *Find coupon* → *Book appointment*).
4. **Skill Matrix (Dwarf Fortress Style):**
   - **Grid:** Rows = Household Members; Columns = Skills grouped by color-coded category headers (`Music`, `Languages`, `Kitchen`, `School/Life`).
   - **Cells:** Show numeric level (`0–16`), color heat fill intensifying with rank, and a subtle **recency dot** (bright = practiced this week; faded = untouched recently; never punitive).
   - **1-Tap Cell Drawer:** Displays named rank (e.g., *Adept — Aerophone*), fluid progress bar toward next rank, editable benchmark note, next queued resource, and 1-tap `+5m MVS` / `Pick for Today` buttons.

---

## 4. Core Behavioral Engines

### A. Partial Progress & Free Weaving
- Tasks support `progress_pct` (0–100) rather than binary done/undone.
- Task cards feature 1-tap touch increments (`+10m`, `+25%`, `Did a bit`, `Done`).
- **Daily Touch Goals:** A task can define a daily threshold (e.g., `daily_goal_pct = 25` or `daily_goal_mins = 15`). Once met for the day, the card dims out of the active spotlight even if overall `progress_pct < 100`.

### B. Dual Effort Estimation
- **Manual Estimate (`manual_est_mins`):** Quick-pick sizes (`Tiny ~5m`, `Small ~15m`, `Medium ~45m`, `Big ~120m`) or custom minutes.
- **Calculated Estimate (`calc_est_mins`):**
  1. For parent tasks: sum of uncompleted subtasks' estimates.
  2. For recurring tasks: rolling average of total `WorkLog.minutes_logged` across the last 5 completed cycles.
- The Suggestion Engine prefers `calc_est_mins` when historical data exists, falling back to `manual_est_mins`.

### C. Recurrence Modes
- **Fixed:** Resets on specific days of the week or calendar intervals (e.g., Mon/Wed/Fri music practice).
- **Rolling (Completion-Based):** Next target date calculates `N` days *after last completion* (e.g., air filter every 90 days, oil change every 180 days). Never accumulates overdue debt.

### D. Deterministic Drift & Suggestion Engine
Computes a background `heat_score` for each active task/skill:
- **Drift:** Time since `last_touched_at` relative to rolling cadence or weekly skill target.
- **Quick-Finish Bonus:** Boosts tasks at `progress_pct >= 70%`.
- **Friction / Ramp-Up:** For `seed`-stage skills or unfamiliar tasks, favors short `MVS` or `prep` sessions.
- **Context Filters:**
  - `I have 10m`: `effective_est_mins <= 15` or MVS skill sessions.
  - `Low Energy`: `energy_level == 'low'` or `progress_pct >= 75%`.
  - `Try Something New`: `ramp_stage == 'seed'` or untouched skills/tasks.

### E. Fluid 0–16 Skill Proficiency Scale
| Level | Rank | Default General Bar |
| :--- | :--- | :--- |
| 0 | Untouched | Never tried; on the wishlist |
| 1 | Dabbling | Tried once or twice; learning basic terms/tools |
| 2 | Novice | Follows beginner tutorials/guided lessons with effort |
| 3 | Apprentice | Knows fundamentals; does simple drills |
| 4 | Adequate | Completes basic real-world tasks slowly |
| 5 | Competent | Comfortable with core basics; independent practice |
| 6 | Skilled | Handles everyday variety smoothly; self-corrects |
| 7 | Proficient | Reliable and consistent; tackles intermediate material |
| 8 | Talented | Fluid; adapts or improvises when off-script |
| 9 | Adept | Strong command; can teach a beginner the basics |
| 10 | Expert | Deep fluency; low cognitive load on complex tasks |
| 11 | Professional | Work/performance-ready consistency under pressure |
| 12 | Accomplished | Broad mastery across sub-areas |
| 13 | Great | Rare depth; creates original work effortlessly |
| 14 | Master | Top-tier craft; deep intuition |
| 15 | High Master | Elite authority within the domain |
| 16 | Grandmaster | World-class ceiling |

- **Leveling:** `WorkLog` entries increment `bar_progress_pct` (faster curve at levels 0–4 for habit-forming, slower at 5+). At ~100% (or manually anytime), UI offers a 1-tap check-in prompt to advance rank—never forced, and levels never decay.

---

## 5. SQLite Data Model

```sql
-- Household members (no auth required)
profiles (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  role TEXT CHECK(role IN ('adult', 'preteen')) NOT NULL,
  avatar_color TEXT,
  view_prefs_json TEXT
)

-- Unified tasks, subtasks, projects, and scheduled skill sessions
tasks (
  id INTEGER PRIMARY KEY,
  title TEXT NOT NULL,
  notes TEXT,
  status TEXT CHECK(status IN ('inbox', 'active', 'done', 'archived')) DEFAULT 'active',
  parent_id INTEGER REFERENCES tasks(id) ON DELETE CASCADE,
  assignee_id INTEGER REFERENCES profiles(id),
  skill_id INTEGER REFERENCES skills(id),
  session_size TEXT CHECK(session_size IN ('mvs', 'standard', 'prep')),
  progress_pct INTEGER DEFAULT 0,
  daily_goal_pct INTEGER,
  daily_goal_mins INTEGER,
  manual_est_mins INTEGER,
  calc_est_mins INTEGER,
  energy_level TEXT CHECK(energy_level IN ('low', 'med', 'high')) DEFAULT 'med',
  due_date DATETIME,
  last_touched_at DATETIME,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
)

-- Fixed & rolling recurrence rules
recurrence_rules (
  id INTEGER PRIMARY KEY,
  task_id INTEGER REFERENCES tasks(id) ON DELETE CASCADE,
  mode TEXT CHECK(mode IN ('fixed', 'rolling')) NOT NULL,
  interval_days INTEGER,
  days_of_week TEXT -- JSON array e.g. ["mon","wed","fri"]
)

-- Momentum & effort history (feeds calculated estimates & skill bars)
work_logs (
  id INTEGER PRIMARY KEY,
  task_id INTEGER REFERENCES tasks(id) ON DELETE CASCADE,
  user_id INTEGER REFERENCES profiles(id),
  skill_id INTEGER REFERENCES skills(id),
  minutes_logged INTEGER DEFAULT 0,
  progress_delta INTEGER DEFAULT 0,
  timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
)

-- Skill Matrix columns
skills (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  default_bars_json TEXT
)

-- Skill Matrix cells (per-person progress)
user_skills (
  id INTEGER PRIMARY KEY,
  user_id INTEGER REFERENCES profiles(id) ON DELETE CASCADE,
  skill_id INTEGER REFERENCES skills(id) ON DELETE CASCADE,
  level INTEGER DEFAULT 0 CHECK(level BETWEEN 0 AND 16),
  bar_progress_pct INTEGER DEFAULT 0,
  next_bar_note TEXT,
  ramp_stage TEXT CHECK(ramp_stage IN ('seed', 'sprout', 'habit')) DEFAULT 'seed',
  mvs_description TEXT,
  target_per_week INTEGER DEFAULT 2,
  last_practiced_at DATETIME,
  UNIQUE(user_id, skill_id)
)

-- Curated learning content queue per skill
skill_resources (
  id INTEGER PRIMARY KEY,
  skill_id INTEGER REFERENCES skills(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  url_or_app TEXT,
  status TEXT CHECK(status IN ('queued', 'active', 'done')) DEFAULT 'queued',
  notes TEXT
)
```

---

## 6. REST API Endpoints (FastAPI)

- `GET/POST/PATCH /api/profiles`
- `GET/POST/PATCH/DELETE /api/tasks` (supports filtering by `assignee_id`, `status`, `context_filter`)
- `POST /api/tasks/{id}/log` — Logs `minutes_logged` / `progress_delta`, updates `progress_pct`, recalculates `calc_est_mins`, and advances `user_skills.bar_progress_pct` if linked.
- `GET /api/dashboard/today` — Returns ranked Today tasks, Preteen routine strip, and Skill Pulse suggestions from the Drift Engine.
- `GET/POST/PATCH /api/skills` & `GET/PATCH /api/skills/matrix` — Returns full matrix payload (`profiles × skills + cells`).
- `POST /api/skills/{skill_id}/resources` — Manage skill resource queue.
- `POST /api/assistant/suggest` — Optional LLM endpoint for breaking down avoided tasks into micro-starters or suggesting a tailored skill drill. Returns deterministic fallback if no LLM key/URL is configured.

---

## 7. Phased Implementation Plan for IDE Agent

- **Phase 1 — Foundation & Kiosk Shell:** Scaffold FastAPI + SQLite + seed data (sample Adult/Preteen profiles, sample household tasks, sample skills: Aerophone, Bass, Finnish, Japanese, Treble Clef, New Recipes). Build React/Vite/Tailwind landscape dashboard with 1-tap profile switcher and 56px touch targets.
- **Phase 2 — Momentum, Partial Progress & Projects:** Implement `WorkLog` increments (`+10m`, `+25%`, `Did a bit`), recursive subtasks ("next step only" in Today view), rolling vs. fixed recurrence, and dual effort estimation.
- **Phase 3 — Dwarf Fortress Skill Matrix:** Build the interactive matrix grid, 0–16 named rank scale, 1-tap cell drawer, ramp-up stages (`seed`/`sprout`/`habit`), MVS logging, resource queue, and level-up check-in prompt.
- **Phase 4 — Drift Engine, Voice Capture & PWA:** Implement context filters (`I have 10m`, `Low Energy`, `Try Something New`), Web Speech API Brain Dump modal, optional LLM collaborator stub, and PWA manifest for mobile/tablet installation.
