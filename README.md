# Studysprint Goal Glow

Build a responsive, browser-based web application named "StudySprint — Smart Study Planner" that works seamlessly on both mobile phones and desktop screens without any login, sign-up, or backend server. Store all user data and goals persistently in browser localStorage using sample study sessions on first load (no real personal data). Use a modern dark mode UI with deep slate/charcoal cards, teal and orange accents, and clear visual hierarchy.



Include all six mandatory features (F1–F6):



1. F1 — Add an Entry:

Provide a clean form with:

- Date (default today, reject impossible/future dates beyond today)

- Subject (dropdown or text input with quick chips like Physics, Chemistry, Mathematics, Computer Science, Bengali, English, or custom subject; reject blank)

- Minutes studied (positive number > 0; reject blank, zero, or negative numbers)

- Confidence rating (1 to 5 selector)

Validate all fields strictly and show clear inline error messages on invalid input.



2. F2 — Saved History:

Display all saved study sessions in reverse chronological order (newest first), persisting across page refreshes and browser restarts via localStorage.



3. F3 — Edit and Delete:

Allow editing or deleting any saved session. Immediately recalculate and update all dashboard metrics, charts, goal progress, weakest subject analysis, and smart alerts.



4. F4 — Filter and Search:

Provide search by subject/notes, filter by subject category, and filter by a start/end date range so users can find records quickly.



5. F5 — Goal and Dashboard:

- Allow setting a weekly study-hours goal (where "this week" / last 7 days includes today and the 6 days before it).

- Show total hours studied in the last 7 days and a progress bar toward the weekly goal.

- Include a Screen Time-style analytics section with a quick toggle between "Today" and "Last 7 Days", displaying a bar chart of study time and a subject-wise chart (donut/bar) showing time per subject.

- Highlight the Weakest Subject based on the lowest confidence rating, while also factoring in low study minutes so a high confidence rating with very few minutes does not mask a neglected subject.



6. F6 — Smart Alerts:

Display dynamic, real-time alert banners that update automatically whenever data changes, including:

- Inactivity alert when a subject (such as Science or any logged subject) has not been studied for 3 or more days (e.g., reminding to revise it; disappears or updates when a recent session is added).

- Remaining hours alert toward the weekly goal (e.g., showing how many hours are still needed).

- A smart consistency warning if a user logs a high confidence rating (4 or 5) on very low study minutes (e.g., under 20 minutes) for a subject, prompting a quick revision check.



Bonus Feature:

- Include a clean Focus Timer widget (e.g., 25-minute countdown with Start, Pause, Reset, and subject selection) with an optional "Log Completed Time" button that pre-fills minutes into the session log.



Make sure the layout has no login wall, no API keys or secrets, clean mobile spacing without horizontal overflow, and crisp charts.

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://studysprint-goal-glow.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/bc0a433a-9e5e-47d6-a3b8-c14dbfaa7df5).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
