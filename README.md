# CampusMate — Student Academic Companion

CampusMate is a beginner-friendly, modern, and responsive web application built with **HTML**, **CSS**, and **Vanilla JavaScript**. It helps college students manage their daily academic life in one place, with zero build tools or backend required.

## Features

1. **Student Dashboard** — Personalized greeting (morning/afternoon/evening), live date & time, KPI summary cards, today's classes preview, next exam countdown spotlight, upcoming assignments checklist, and attendance health bars.
2. **Attendance Tracker** — Tracks attended vs. total classes per subject, calculates live percentages, highlights status (`On Track`, `Needs Focus`, `Critical`), gives smart insights (how many classes you can skip or must attend to reach your goal), and includes one-click `+1 Present` / `+1 Absent` buttons plus full add/edit/delete.
3. **Assignment Manager** — Create, edit, complete/uncomplete, delete, search, sort (due date, priority, subject, recently added), filter (`All`, `Pending`, `Completed`, `High Priority`), and clear completed tasks with a live completion progress bar.
4. **Daily Class Timetable** — Monday–Saturday day tabs with Today indicator, lectures/labs/tutorials/seminars styled cleanly, quick "Go to Today" button, and full add/edit/delete support.
5. **Exam Countdown** — Live ticking countdown timers (`Days`, `Hours`, `Minutes`, `Seconds`) sorted by soonest exam, urgency badges, syllabus notes, past exams section, and full add/edit/delete support.
6. **Responsive Navigation & Theme** — Collapsible desktop sidebar, mobile slide-out drawer, mobile bottom tab bar, and persistent light/dark mode toggle.
7. **LocalStorage Persistence + Backup** — Everything is saved automatically in your browser's `localStorage`. Open **Settings & Data** to edit your student profile, customize your attendance target %, export a JSON backup, import a backup, or reset to sample data.

## Project Structure

```text
campusmate/
├── index.html     # Semantic page structure, views, and modals
├── styles.css     # Modern responsive CSS design system (light & dark mode)
├── data.js        # Default sample student data (easy to customize)
├── app.js         # Interactive JavaScript logic & LocalStorage persistence
├── favicon.svg    # App icon
├── vercel.json    # Static hosting configuration for Vercel
├── .gitignore     # Git ignore rules
└── README.md      # Project documentation & setup guide
```

## How to Run Locally

Because CampusMate uses pure HTML, CSS, and JavaScript, you can run it in seconds:

### Option 1: Open directly
Double-click `index.html` to open it in your browser.

### Option 2: VS Code Live Server (Recommended for beginners)
1. Open the `campusmate` folder in VS Code.
2. Install the **Live Server** extension.
3. Right-click `index.html` and choose **Open with Live Server**.

### Option 3: Local HTTP Server via Terminal
Using Python:
```bash
cd campusmate
python -m http.server 3000
```
Then visit `http://localhost:3000`.

Using Node.js:
```bash
cd campusmate
npx serve .
```

## Deploy to Vercel

CampusMate is ready for direct static deployment on Vercel with no build command needed:

### Option A: GitHub + Vercel Dashboard
1. Push this folder to a GitHub repository.
2. Go to [vercel.com](https://vercel.com) and click **Add New → Project**.
3. Import your repository.
4. Keep **Framework Preset** as **Other** and leave Build Command empty (Output Directory: `./`).
5. Click **Deploy**.

### Option B: Vercel CLI
```bash
npm i -g vercel
cd campusmate
vercel
```

## How LocalStorage Works

CampusMate stores your profile, theme, subjects, assignments, timetable, and exams under a single key (`campusmate_state_v1`) in your browser's LocalStorage. Every change you make is saved immediately, so refreshing or reopening the browser keeps your data intact.
