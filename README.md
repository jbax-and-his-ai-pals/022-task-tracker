# Household Momentum & Skill Matrix

A local-network, touch-friendly household task and skill-tracking web application designed for a shared wall/fridge touchscreen (landscape v1), with responsive support for companion editing on laptops and phones.

## Features
- **ADHD-Friendly Momentum:** Partial progress (`+10m`, `+25%`, `Did a bit`, `Done`), daily touch goals, no punitive overdue badges.
- **1-Tap Profile Switching:** `All`, `Adult`, and `Preteen` views with 5-minute idle reset to the Household Overview.
- **Preteen Mode:** Scoped routine cards with celebratory feedback and optional 4-digit parent PIN (`1234` default) for editing.
- **Dwarf Fortress-Style Skill Matrix:** 0–16 named proficiency scale, ramp-up stages (`seed` / `sprout` / `habit`), Minimum Viable Sessions (MVS), resource queues, and 1-tap level-up check-ins.
- **Deterministic Drift Engine:** Context filters (`I have 10m`, `Low Energy`, `Quick Finish`, `Try Something New`), rolling vs. fixed recurrence, and dual effort estimation.
- **Voice Brain Dump & PWA:** Browser-native Web Speech API quick capture and installable PWA manifest.

## Development

### Backend (FastAPI + SQLite)
```powershell
cd backend
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
```

### Frontend (Vite + React)
```powershell
cd frontend
npm run dev
```

## Single-Server LAN Kiosk Mode
Build the frontend once and serve both the API and static SPA from FastAPI on your local network:

```powershell
cd frontend
npm run build
cd ..\backend
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 0.0.0.0 --port 8000
```

Open `http://<host-ip>:8000` on your wall tablet or companion devices.
