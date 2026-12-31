# Timetraked

> Previously TimeTracker Pro

A Progressive Web App (PWA) for time tracking built with React, TypeScript, and Tailwind CSS. Installable on desktop and mobile with full offline support. Built for freelancers, consultants, and professionals who need to track time, manage projects, and generate invoices.

![React](https://img.shields.io/badge/react-%2320232a.svg?style=for-the-badge&logo=react&logoColor=%2361DAFB) ![TypeScript](https://img.shields.io/badge/typescript-%23007ACC.svg?style=for-the-badge&logo=typescript&logoColor=white) ![Vite](https://img.shields.io/badge/vite-%23646CFF.svg?style=for-the-badge&logo=vite&logoColor=white) ![TailwindCSS](https://img.shields.io/badge/tailwindcss-%2338B2AC.svg?style=for-the-badge&logo=tailwind-css&logoColor=white) ![Supabase](https://img.shields.io/badge/Supabase-3ECF8E?style=for-the-badge&logo=supabase&logoColor=white)

![PWA](https://img.shields.io/badge/PWA-Enabled-5A0FC8?style=for-the-badge&logo=pwa&logoColor=white) ![Tauri](https://img.shields.io/badge/Tauri-Enabled-FFC131?style=for-the-badge&logo=tauri&logoColor=white)

![GitHub Release](https://img.shields.io/github/v/release/AdamJ/TimeTrackerPro?style=for-the-badge) ![GitHub Release Date](https://img.shields.io/github/release-date/AdamJ/TimeTrackerPro?style=for-the-badge) ![W3C Validation](https://img.shields.io/w3c-validation/default?targetUrl=https%3A%2F%2Ftimetrackerpro.adamjolicoeur.me&style=for-the-badge)

<a href="https://buymeacoffee.com/adamjolicoeur" alt="Link to buy me a coffee to support my work">
    <img src="public/bmc-full-logo-no-background.png" alt="Buy me a coffee brand image" height="40px" />
</a>
---

## Features

- **Daily Time Tracking** — start/stop your workday with clear daily boundaries
- **Today at a glance** — the running task on a contour map of your day, with earlier tasks logged below, newest first
- **Focus Timer** — optional focus sessions and breaks on the running task, with your own lengths; the task timer keeps running throughout
- **Task Management** — create, edit, and delete tasks with real-time duration tracking; tracked time is never negative, and an end time earlier than its start is rejected in every form
- **Projects & Clients** — organize work by project with per-project hourly rates; projects and clients can be archived and restored
- **Client Management** — maintain a managed client list with address and contact details; add, edit, and archive clients (blocked while they still have active projects); pick clients from a dropdown when creating projects
- **Revenue Tracking** — automatic earnings calculation based on hourly rates
- **Custom Categories** — color-coded, billable/non-billable categorization
- **Rich Text Notes** — GitHub Flavored Markdown in task descriptions
- **Archive & Export** — permanent record with CSV, JSON, and invoice export formats; signed in, the app opens with the last 14 days and loads older ones when you ask or download
- **Backdated Entry Creation** — log work for past days directly from the Archive page via "Add past day"
- **CSV Import** — bring in existing time data from other tools
- **Weekly Report** — AI-written team updates, client updates, and reflections, or a structured Full report with time by project, challenges, and next steps, all with your own notes for the week; Print / PDF outputs only the report as a templated document with a standard header (report type, client, period, author, role)
- **Keyboard Shortcuts** — `N` new task, `Cmd/Ctrl+S` save, `Cmd/Ctrl+K` command palette, `?` for the shortcuts help dialog (web and Tauri desktop; the desktop app's native menu also offers `Cmd/Ctrl+N` for new task); the sidebar footer now includes a Print button for quick printing
- **No Account Required** — full functionality with local storage; optional cloud sync via Supabase
- **Self-Hosted SQL Backend** — optionally run against your own PostgreSQL or MySQL database instead of Supabase or local storage (see [docs/SQL_BACKEND.md](docs/SQL_BACKEND.md))
- **Self-hosting on a Mac**: run the app with its own Supabase in Docker and reach it over Tailscale (see [docs/SELF_HOSTING.md](docs/SELF_HOSTING.md))
- **Project Planning View** — set a goal, status, optional start date, and deadline (date or quarter) for initiatives scoped to a project, visualized as a Roadmap-style timeline
- **Initiatives** — plan initiatives for any project from one page, with a list (progress drawn as a trail to a flag) or timeline view filtered by timeframe, and hours by week per initiative; group the Task board by initiative; link board tasks to them, then see each initiative's task progress, hours, deadline, and risk, how much tracked time counts toward an initiative, and where the rest went; the Full Report groups work by your initiatives too
- **Mobile-First Interface** — every form and dialog goes full screen on phones and stays above the on-screen keyboard, the Task Board shows one status column at a time with swipeable tabs, the bottom tab bar respects notches and home indicators, and buttons and fields get 44px touch targets on touch devices
- **PWA** — installable on desktop/mobile

---

## Quick Start

```bash
git clone https://github.com/AdamJ/TimeTrackerPro.git
cd TimeTrackerPro
pnpm install
pnpm dev
```

Open [http://localhost:8080](http://localhost:8080) in your browser.

**First run:** click "Start day" to begin tracking. No configuration required.

**Optional — cloud sync:** copy `.env.example` to `.env` and add your Supabase credentials (see [Authentication & Storage](README-EXT.md#authentication--storage)).

---

## Available Commands

```bash
# Development
pnpm dev                 # Start dev server (localhost:8080)
pnpm build               # Production build
pnpm preview             # Preview production build

# Code Quality
pnpm lint                # ESLint
pnpm check:design-tokens # Flag non-token color classes
pnpm check:a11y          # Accessibility lint (jsx-a11y)
pnpm lint:markdown       # Markdown lint
pnpm test                # Vitest unit tests (594 tests across 60 files)

# PWA Screenshots
pnpm screenshots:install   # Install Playwright (first time)
pnpm screenshots           # Capture screenshots (headless)

# CSV Import Testing
pnpm test-csv-import
pnpm test-full-import
pnpm test-error-handling

# Self-Hosted SQL Backend (optional)
pnpm db:migrate          # apply schema to your Postgres/MySQL database
pnpm db:seed             # seed default categories/projects
pnpm server:dev          # run the backend API in watch mode
pnpm server:start        # run the backend API
```

---

## Development Setup

**Prerequisites:** Node.js 18+ and pnpm. Supabase account is optional (guest mode works without it).

```bash
pnpm install
pnpm dev
```

Before committing:

```bash
pnpm lint && pnpm build
```

See [AGENTS.md](AGENTS.md) for code style requirements (tabs, double quotes, `@/` imports). See [README-EXT.md](README-EXT.md) for full developer documentation.

---

## For Developers

Detailed documentation lives in [README-EXT.md](README-EXT.md):

- [How to Use](README-EXT.md#how-to-use) — daily workflow, project/category management, export/import, markdown
- [Progressive Web App](README-EXT.md#progressive-web-app) — install instructions and PWA feature details
- [Authentication & Storage](README-EXT.md#authentication--storage) — storage modes, cloud sync setup, auth flow, security
- [Technical Architecture](README-EXT.md#technical-architecture) — stack, patterns, data flow, project structure, conventions
- [Development Workflow](README-EXT.md#development-workflow) — git workflow, testing, adding features
- [Documentation Index](README-EXT.md#documentation-index) — links to all docs

### Contributing

When creating an issue or pull request, utilize the templates provided by this repository.

When creating a pull request, make sure that the commit message contains one of the accepted prefixes:

| Prefix                                     | Type                    | Release                 |
| ------------------------------------------ | ----------------------- | ----------------------- |
| `major`                                    | **MAJOR**               | Runs _after_ approval   |
| `feat:` / `feature:` / `fix:`              | **MINOR (FIX/FEATURE)** | Runs _without_ approval |
| `patch:`                                   | **PATCH (FIX)**         | Runs _without_ approval |
| `bump:` / `maint:` / `refactor:` / `a11y:` | **PATCH:**              | Runs _without_ approval |
| `docs:`                                    | -                       | No release              |

> **MAJOR** version bumps require approval from code owners.

---

## Changelog

See [CHANGELOG.md](CHANGELOG.md) for the full history of changes.

**Recent highlights:**

- **Mobile usability pass** — full-screen dialogs that sit above the iOS keyboard, a one-column Task Board with swipeable, remembered status tabs, a compact bottom nav that no longer balloons in an installed iOS PWA, a sidebar that can be closed, touch targets sized by input device (`pointer: coarse`), and unlabeled icon-only buttons fixed for screen readers
- **One form pattern** — task, project, client, category, and initiative forms share a single modal `FormDialog` (replacing the mix of side sheets and dialogs), with inline validation, actionable button labels, and first-tap-safe submit buttons
- **Guest mode without Supabase credentials** — the app now starts with no `VITE_SUPABASE_*` variables instead of rendering a blank page
- **Security and sign-in hardening** — self-hosted SQL API locked to loopback with an optional bearer token, a rate-limited AI proxy, security headers for the web build, and a keep-or-remove choice at sign-out
- **Project planning view** — per-project goal/start/deadline/status "Initiatives" shown on a GitHub-Projects-style Roadmap timeline (every project on the same months, "Today" line)
- **Keyboard shortcuts** — global `N`/`Cmd/Ctrl+S`/`Cmd/Ctrl+K` shortcuts and a `?` help dialog in the web/PWA build, plus native `Cmd/Ctrl+N`/`Cmd/Ctrl+S`/`Cmd/Ctrl+K` menu accelerators in the Tauri desktop build
- **Guest-mode data durability** — schema-mismatch backups, write-failure toasts, undo for hard deletes, Tauri desktop disk-based backup snapshots (independent of `localStorage`, including a final flush on app quit), and an in-app "Restore a backup" UI in Settings to preview and restore those backups
- **Self-hosted SQL backend** — opt-in PostgreSQL/MySQL support via a small REST API (`server/`), alongside the existing Supabase and local storage modes
- **Backdated entry creation** — "Add past day" button on Archive page opens the day editor's layout to log a whole past day at once
- **Kanban planning board** — drag-and-drop task planning view (`KanbanBoard`, `KanbanColumn`, `PlannedTaskCard`); start the day (and a task) straight from the board with each card's one-click Start/Resume button, or pick one on the Dashboard before the day starts (`today/BoardTasks`); sort and filter controls (by date or title, and by project/client/category) apply across all columns and persist to `localStorage`; on phones the board shows one column at a time with swipeable tabs; a **Table** view (`TaskTable`) lists every task with multi-select and bulk edit of project, client, status, and category
- Persistent report summaries saved to localStorage; markdown preview/export in the report output panel
- `AppSidebar` collapsible sidebar (a tab bar on phones) with the running task on every page but the Dashboard; `PageTitleContext` decouples page header state from layout

---

## License

MIT License — open source and free to use.

---

## Credits

- Originally started with [Lovable](https://lovable.dev) — [learn more](info/README-LOVABLE.md)
- Badges from [markdown-badges](https://github.com/Ileriayo/markdown-badges)
- UI components from [shadcn/ui](https://ui.shadcn.com) on [Radix UI](https://www.radix-ui.com)
- Icons from [Radix Icons](https://www.radix-ui.com/icons) and [Lucide](https://lucide.dev)
- Built with [React](https://react.dev), [Vite](https://vitejs.dev), and [Supabase](https://supabase.com)
