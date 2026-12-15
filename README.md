# StudySprint — Smart Study Planner

**StudySprint** is a responsive, browser-based personal study planner and analytics web app built for the **Ignite AI Buildathon (IAIB) 2026**. It helps students log daily study sessions, monitor weekly and daily study goals, visualize subject-wise study time, identify neglected or weak subjects, and receive real-time smart revision alerts—without requiring any login or backend server.

---

## Core Features (F1 – F6)

- **F1 — Log Study Sessions with Strict Validation:**
  - Log **Date**, **Subject**, **Minutes Studied**, **Confidence Rating (1–5)**, and optional notes.
  - Enforces strict input validation: blocks blank subjects, future dates, non-integer/negative/zero minutes (accepts whole integers between `1` and `720`), daily totals exceeding 24 hours, and unprepared `5/5` confidence ratings.
- **F2 — Persistent Saved History:**
  - Displays all logged study sessions in reverse chronological order (newest first).
  - Saves all sessions and goals persistently in browser `localStorage`, remaining intact across page refreshes and browser restarts.
- **F3 — Instant Edit & Delete:**
  - Edit or delete any saved record with the same validation checks; all totals, charts, goal progress bars, weakest subject insights, and alerts update immediately.
- **F4 — Search & Multi-Filter:**
  - Quickly find past sessions by searching subject names or notes, filtering by specific subject categories, or filtering by a start and end date range.
- **F5 — Goals & Screen Time-Style Analytics Dashboard:**
  - Set a mandatory **Weekly Study Hours Goal** (rolling last 7 days: today + 6 previous days) alongside an optional **Daily (1-Day) Goal**, with built-in advisories if targets are set too low.
  - Interactive **Progress** view inspired by mobile Screen Time analytics, featuring a `Today` / `Last 7 Days` toggle, color-coded subject bar charts, and a subject distribution donut chart.
  - **Weakest Subject Detection:** Identifies the subject needing the most attention by evaluating both confidence ratings and total minutes studied.
- **F6 — Always-Visible Smart Alerts:**
  - Dynamic alert banners at the top of the dashboard that update automatically as data changes:
    - **Inactivity Alerts:** Reminds the student when a subject has not been studied for 3 or more days (disappears or updates once a new session is logged).
    - **Goal Progress Alerts:** Calculates exact remaining hours needed for both the weekly and daily targets.
    - **Consistency Guard:** Flags potential overconfidence if a high rating (`4` or `5`) is logged with minimal study time.

---

## Bonus Features

- **Subject-First Focus Timer:** Built-in countdown timer (enforcing a minimum 5-minute session with study guidance) that lets students select a subject first and log completed study minutes directly.
- **Study Streak Tracker:** Tracks consecutive days with at least one logged study session.
- **Exam Countdown:** Optional widget to set an upcoming exam name and date to track remaining preparation days.
- **Demo Controls:** Includes one-click **Load Sample Data** and **Clear All Data** options for easy testing.

---

## Tools, AI & Libraries Used

- **AI Tools & App Builders:**
  - **Lovable:** Used for full-stack frontend generation, UI layout, state management, and GitHub integration.
  - **Google Gemini:** Used for problem breakdown, UX/edge-case validation logic design, prompt engineering, and documentation drafting.
- **Frameworks & Open-Source Libraries:**
  - **React & TypeScript:** Core UI and application logic.
  - **Vite:** Frontend build tool and development server.
  - **Tailwind CSS:** Responsive mobile-first and desktop styling.
  - **Lucide React:** Open-source icon library.
  - **Recharts:** Interactive bar and donut data visualizations.
  - **Browser `localStorage` API:** Client-side data persistence without external servers or authentication.
  ---

## Screenshots

| Dashboard & Smart Alerts | Progress Charts |
| :---: | :---: |
| ![Dashboard](dashboard.jpg) | ![Progress](progress.jpg) |

