# Timetraked — Extended Reference

This document contains detailed usage guides, technical architecture, and developer workflow information.
For the main overview, see [README.md](README.md).

---

## Table of Contents

- [How to Use](#how-to-use)
  - [Daily Workflow](#daily-workflow)
  - [Keyboard Shortcuts](#keyboard-shortcuts)
  - [Using Timetraked on a Phone](#using-timetraked-on-a-phone)
  - [Project Management](#project-management)
  - [Initiatives](#initiatives)
  - [Client Management](#client-management)
  - [Category Management](#category-management)
  - [Data Export & Import](#data-export--import)
  - [Markdown in Task Descriptions](#markdown-in-task-descriptions)
  - [Weekly Report](#weekly-report)
- [Progressive Web App](#progressive-web-app)
  - [Installing as an App](#installing-as-an-app)
  - [PWA Features](#pwa-features)
- [Authentication & Storage](#authentication--storage)
  - [Storage Modes](#storage-modes)
  - [How Data Storage Works](#how-data-storage-works)
  - [Setting Up Cloud Sync](#setting-up-cloud-sync)
  - [Authentication Flow](#authentication-flow)
  - [Security](#security)
- [Technical Architecture](#technical-architecture)
  - [Technology Stack](#technology-stack)
  - [Architecture Patterns](#architecture-patterns)
  - [Data Flow](#data-flow)
  - [Project Structure](#project-structure)
  - [Code Conventions](#code-conventions)
- [Theming](#theming)
- [Development Workflow](#development-workflow)
  - [Git Workflow](#git-workflow)
  - [Dependencies](#dependencies)
  - [Testing](#testing)
  - [Adding Features](#adding-features)
  - [Customizing Markdown Styles](#customizing-markdown-styles)
- [Documentation Index](#documentation-index)

---

## How to Use

### Daily Workflow

**Evening:**

1. Click "End day" on the Dashboard when finished.
2. Check the day's total and tasks. You can still edit or delete a task here.
3. Click "Post to Archive" to save permanently.

If a day was never ended, the app asks when you stopped the next time you open it.

**Ongoing:**

- View archived days on the **Archive** page, one month at a time or for any dates. Open a day to see its notes and tasks. **Edit day**, or pressing a task, opens one editor for the whole day: change anything, then **Save day** stores it all at once, and the day shows **Saved** with the time. Until then removed tasks can be put back, and closing the editor asks first. An end time before the start time is marked and can't be saved.
- With an account, the last 14 days load when the app opens. Press **Load older days** on the Archive, Weekly Report, or Initiatives page to see the rest. Downloads always include every day in the dates you choose.
- **Reopen day** moves an archived day back to the Dashboard. **Delete day** is in the day's More menu.
- Manage projects and rates via **Archive → Projects**.
- Customize categories on the **Categories** page.
- Export data via **Archive → Export**.
- Print your current day's tasks with your browser's print command.

**Morning:**

1. Click "Start day" on the Dashboard to start at the time shown, or "Change time" to pick another.
2. Or press Start or Resume on a task from your board, which starts the day and the task's timer together.

**Throughout the Day:**

1. Click "New Task" on the Tasks page to create a task.
2. Fill in task details:
   - **Title** (required) — brief description of the work
   - **Description** (optional) — detailed notes with markdown support
   - **Project** (optional) — assign to a client/project
   - **Category** (optional) — categorize the work type
3. Task duration calculates automatically. Durations are never negative: ending a day snaps its end time to the nearest 15 minutes but never earlier than the running task's start, and a task can't be saved ending before it starts.
4. Create new tasks as you switch between work items.

**Evening:**

1. Click "End day" on the Dashboard when finished.
2. Check the day's total and tasks. You can still edit or delete a task here.
3. Click "Post to Archive" to save permanently.

If a day was never ended, the app asks when you stopped the next time you open it.

**Ongoing:**

- View archived days on the **Archive** page.
- Manage projects and rates via **Archive → Projects**.
- Customize categories on the **Categories** page.
- Export data via **Archive → Export**.

### Keyboard Shortcuts

Available in both the web/PWA build and the Tauri desktop app:

| Shortcut | Action |
| --- | --- |
| `N` | Create a new task (Dashboard only — a no-op elsewhere, it never redirects you) |
| `Cmd/Ctrl+S` | Save changes (triggers a manual sync) — a toast confirms success or reports failure |
| `Cmd/Ctrl+K` | Open the command palette — jump to any page or run an action |
| `Cmd/Ctrl+P` | Print the page (on the Weekly Report, only the report) |
| `?` | Show the keyboard shortcuts help dialog |

New Task uses a plain `N` rather than `Cmd/Ctrl+N` in the web/PWA build because Chrome and Firefox reserve that combination for opening a new browser window and never deliver it to page JavaScript from a regular tab — it's unpreventable outside of an installed PWA. The command palette and help dialog are also reachable from the keyboard icon in the page header.

On the Tauri desktop build, `Cmd/Ctrl+S`/`Cmd/Ctrl+K`/`Cmd/Ctrl+P` are native menu accelerators (File/View menus, built in Rust) dispatched to the frontend as a `menu:action` event; New Task keeps the native `Cmd/Ctrl+N` accelerator there too, since a native app menu doesn't have the browser's reservation. `?` has no native accelerator but works identically on both platforms since it isn't intercepted by the OS menu layer.

### Editing Several Tasks at Once

1. On the **Tasks** page, choose **Table**. It lists tasks of every status, using the same sort and filters as the board.
2. Use **Filter** if you need to, for example by a client marked "(archived)", and tick the tasks to change. The checkbox at the top selects every listed task. Done tasks older than the "Completed tasks" filter are left out until you choose to show them.
3. Click **Edit N tasks**, pick a new project, client, status, or category, and update. Fields left at "No change" stay as they are.

A new project brings its client along unless you pick a different one. A new client applies to time you track from then on; time already tracked keeps its client. **Undo** in the confirmation puts the previous values back.

### Using Timetraked on a Phone

The layout adapts below the `md` breakpoint (768px):

- **Task Board** — shows one status column at a time. Pick To Do, In Progress, Blocked, or Done from the tab bar (each shows a live count), or swipe left or right on the column. The last tab you used is remembered on that device. The **Filter** button (with a count of active filters) and the **Display** menu (sort, grouping, and which details the cards show) sit above the tabs. In the table view that menu is named **Sort**.
- **Forms and dialogs** — every form, confirmation, and alert opens full screen, sized to the visible area so the on-screen keyboard never covers the fields, with Cancel and the main action side by side at the bottom of the screen. The field you are typing in scrolls clear of the buttons, even on very short screens such as a foldable's outer display. On larger screens they are the usual centered dialogs.
- **Navigation** — a tab bar for Dashboard, Tasks, Initiatives, and Archive. **More** opens everything else: Weekly Report (signed in), Search, Settings, Support, save status, and your account. While a task is being timed, it shows above the tabs on every page but the Dashboard; tap it to go back there.
- **Touch targets** — on touch devices (including tablets) buttons and fields are at least 44×44 px; with a mouse they keep their compact size at any window width.
- **Safe areas** — the tab bar, sheets, and dialogs keep clear of the notch, status bar, and home indicator when installed as a PWA.

### Sidebar Footer

Above Settings and Support, the task being timed shows with its time on every page but the Dashboard; select it to go back there. Below them:

- **Save status** — signed in, it shows saved, saving, or unsaved changes, and pressing it saves now. In guest mode it says the data is saved on this device.
- **Account** — sign in, or your email with Sign Out.

### Project Management

1. Go to **Settings → Projects**. Projects are listed under their client.
2. Click **Add project** (or **Add project** in a client's More menu, which fills in the client) and enter:
   - Project name, written beside the project's mark
   - **Client**: pick one, or **New client…** to type a new one, which is saved with the project
   - **Billable** or **Not billable**, and an hourly rate when it's billable. Revenue uses the project's current rate, so a new rate changes past days too
   - A color: one of ten named colors, or **Custom**
   - **Full Report style** (signed in only)
3. Assign projects to tasks when creating or editing them.
4. Press a project's row to edit it. Its More menu can archive or delete it. A new name also goes to the project's past tasks, today's tasks, and board tasks, so their hours and revenue stay together. Two projects can't share a name.
5. **Archive / Restore** — archived projects move under **Archived** at the end of the list; restore them from there at any time. Archiving keeps historical data intact while hiding the project from the active list. Cloud sync needs the `projects.archived` column: run `supabase/migrations/20261224_project_archived.sql` on existing Supabase projects. Until then, archived projects come back as active when the app next loads them.

Projects enable automatic revenue calculation, per-client invoice exports, and archive filtering.

### Initiatives

**Initiatives** (in the navigation, or the command palette) is where you plan outcomes for your projects and see the work on your Task board add up toward them. The initiatives link on a project in Settings opens this page filtered to that project.

1. Click **New initiative** and choose a **Project** (pre-filled when the page is filtered to one), then enter a name, an optional goal, an optional start date, and a deadline: either a specific date or a calendar quarter (shown on the timeline as that quarter's last day). The deadline pickers open pre-filled with today's date (specific date) or the current year (quarter), and the start date is left blank. The deadline can't fall before the start date. Leaving the start date blank uses the date the initiative was created; setting one lets you log past or future-dated work.
2. Status (Not started / In progress / On hold / Blocked / Done / Cancelled) is set manually; a new initiative is Not started unless you pick another. **On hold** is a deliberate pause and **Blocked** means waiting on something else. **Cancelled** is for dropped work: like Done, it no longer counts as active, is never flagged at risk, and isn't offered when linking new tasks, but its history stays.
3. Initiatives belong to one project, which can't be changed after creation because their linked tasks belong to that project. Deleting a project deletes its initiatives too, and unlinks their tasks.

The page has a **Table** and a **Timeline** view, and filters for a range (this week, this month, this quarter, or all time) and a project. The project and view are part of the page address, so you can bookmark a project's timeline.

- The figures at the top show the time tracked in the range, the share of it on tasks linked to an initiative, active initiatives, and initiatives at risk.
- **List** shows each initiative with its project, status, deadline and days left, hours in the range, and hours all time. Its linked tasks are drawn as a trail to a flag: filled stops are done, open stops are still ahead, and a red sign marks blocked tasks. With more than 12 tasks, one marker shows how far along you are instead. The counts are always written below the trail. An **At risk** line names the reason: past its deadline, has a blocked task, or due within 14 days with under half its tasks done. Done initiatives are never at risk. When space is short, each initiative is stacked instead of in columns.
- **Timeline** shows every project's initiatives against the same months, with a "Today" line. Each bar runs from start to deadline and fills to the share of tasks done; a bar that runs past the months shown is left open on that side. A **timeframe** control picks the window: this quarter, 6 months (last month through four ahead, the default), this year, or all dates (fitted to every initiative). Initiatives entirely outside the window are left off, with a count and a **Show all dates** link. Each bar spans from the initiative's start date (or its creation date) to its deadline, and each row shows how many linked tasks are done.
- **Unplanned time** lists tracked time not linked to any initiative, grouped by project.

Select an initiative's name (or its timeline row) to open its details: goal, deadline, risk, task progress, hours, and the Task board tasks linked to it, open ones first. From there you can unlink a task, **Add task** (a new board task already linked), **Link** open tasks from the same project (tasks you worked on during the initiative's dates are suggested and listed first), or **Edit** it, where you can also delete it (undoable, like other deletes in the app). The panel shows the time tracked on linked tasks for all time, this week, and last week (weeks start Sunday).

#### Linking tasks to initiatives

- In a Task board task's form, pick a **Project**, then an **Initiative** from that project's open initiatives. Changing the project clears a link to another project's initiative (the form tells you).
- Linked cards show the initiative (unless it is unchecked under **Show on cards** in the **Display** menu). The board's **Initiative** filter shows one initiative's tasks, or **Unlinked** to find loose ones. **Group by** Initiative in the **Display** menu splits each status column into sections, one per initiative, with tasks that have none last. The choice is remembered on that device.
- On the Dashboard, **Start new task** has a **From your board** switch that lists your open board tasks, so time you start there counts toward that task and its initiative. On phones the form then opens without the keyboard, so the switch is visible first.
- Deleting an initiative unlinks its tasks; **Undo** links them again.

Cloud sync of links needs the `planned_tasks.initiative_id` column: run `supabase/migrations/20261222_planned_task_initiative.sql` on existing Supabase projects. Until then the board keeps syncing without links.

Hours come from your archived days, so editing a past day's times updates them everywhere, including the board task's Time Spent. The **Full Report** on the Weekly Report page also uses your linked initiatives: work is grouped under initiative names and the report adds a "Time by initiative" section.

### Client Management

1. Go to **Settings → Projects** and click **Add client** at the end of the list. Only a name is required; an address and a contact are optional.
2. A client's More menu edits it, adds a project under it, or archives it. It can also email the contact, open the website, or show the address on a map when those are filled in. Renaming a client renames it on its projects and their tasks, so invoices under the new name include past work.
3. A client can't be archived while it still has active projects; the menu says so. Archived clients are under **Archived** at the end of the list, with a Restore button.

Clients populate the project form's client dropdown. On first run the client list is seeded automatically from the client names already referenced by existing projects.

### Category Management

1. Go to **Settings → Categories**.
2. Click **Add category** to create a category with a name, a short description, a color, and whether it's billable.

Cloud sync of descriptions needs the `categories.description` column: run `supabase/migrations/20261225_category_description.sql` on existing Supabase projects. Until then categories keep syncing without them.

**Default categories:** Meeting, Development, Design, Research, Administration, Testing, Documentation, Client Communication.

### Data Export & Import

**Exporting:**

1. Go to **Settings → Your data**.
2. Choose a format:
   - **Spreadsheet** — CSV, for spreadsheets or accounting software
   - **JSON** — for backup or programmatic access
   - **Invoice** — one client's billable time, as JSON
3. Choose all dates, this month, last month, this year, or your own first and last day (both are included), then click **Download**.

**Importing:**

Prepare a CSV using the [template format](docs/CSV_TEMPLATES_README.md), then use **Settings → Your data → Add from a file**, or run a test script:

```bash
pnpm test-csv-import
```

### Markdown in Task Descriptions

Task descriptions support **GitHub Flavored Markdown (GFM)**:

- **Bold** and _italic_ text
- Lists (bulleted and numbered), task lists with checkboxes
- Tables and ~~strikethrough~~
- Links and code blocks
- Headings with automatic line breaks

**Example:**

```markdown
## Client Meeting Notes

**Attendees:** John, Sarah, Mike

**Action Items:**

- [ ] Send meeting minutes
- [ ] Update project roadmap
```

### Weekly Report

The **Weekly Report** page writes a report for any week, or any custom dates, from your archived days. It opens on last week. Press the week's name to see every week with its hours and the reports already written for it.

- **Four kinds, as tabs**: Team update, Client update, Reflection, and Full report. A check mark means it's written, and the tab opens it.
- **What goes in it**: before writing, the page lists the projects, hours, and tasks the report draws from. Breaks, lunch, personal, and admin time are left out. Pick one project to write about it alone.
- **Notes for this week**: time entries don't show blockers or plans, so add them here. Every kind uses them.
- **Edit and Write again**: edits save as you type. Writing again keeps the earlier version until you leave the week, and Undo brings it back.

Reports and notes stay on the device they were written on, until you write a new version, delete them, or sign out. Every sign-out clears them. A week opens on the report you last had open there, or on one that's already written. **Print or PDF** asks what to include, then prints **only the report**, as a templated document:

- A standard header: the report type as the title (for example "Weekly Client Update"), the reporting period, and the author with their role. The client is left out until you check it. Author name and title are set in **Settings → Preferences**; the client comes from the selected project or the week's tasks.
- The report body (Overview, What was done, Strategic insights, Challenges, Up next) in normal flow, so multi-page reports paginate instead of clipping. Uncheck any section you don't need, such as Time by project.

Your choices are remembered on the device. They change only the printout, not the saved report.

The print shortcut (Cmd/Ctrl+P) produces the same document, and the saved PDF is named after the report type, the client if it's included, and the period. In the Mac and Windows apps it is also **File → Print…**, and downloads open a Save dialog.

---

## Progressive Web App

### Installing as an App

**Desktop (Chrome / Edge / Firefox):**

1. Open Timetraked in your browser.
2. Click the install icon (⊕) in the address bar.
3. Click "Install" — the app opens in its own window.

**iOS (Safari):**

1. Open Timetraked in Safari.
2. Tap the Share button (□↑) → "Add to Home Screen" → "Add".
3. Toggle "Open as Web App" to On.

**Android (Chrome):**

1. Open Timetraked in Chrome.
2. Tap the menu (⋮) → "Install app" or "Add to Home screen".

### PWA Features

**Offline Capability:** Without an account, everything works without internet. Signed in, keep the app open if the connection drops, and your changes are saved when it returns. Opening the app signed in without a connection shows a message instead of your time, so nothing can be saved over it.

**Mobile Optimized:** Bottom tab bar, 44×44 px minimum touch targets on touch devices (keyed to `pointer: coarse`, so tablets are included), safe-area support for notched devices, full-screen forms and dialogs that stay above the on-screen keyboard, a one-column Task Board with swipeable tabs, responsive layout, and a native OS picker (instead of an in-page popover) for dropdowns like category/project/client selection. See [Using Timetraked on a Phone](#using-timetraked-on-a-phone).

**Seamless Updates:** New versions install automatically with a refresh prompt; no data is lost.

**Native-Like Experience:** Standalone window, app icon, splash screen on launch.

**Sidebar Footer:** Collapses to icons; the footer holds the running task, Settings, Support, save status, and account.

---

## Authentication & Storage

### Storage Modes

| Mode                         | Description                                                                                                   |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------- |
| **Guest (default)**          | No account required. All data in `localStorage`. Full functionality, single-device only.                      |
| **Authenticated (optional)** | Sign in via Supabase. Data synced to PostgreSQL. Multi-device access with automatic `localStorage` migration. |
| **Self-hosted SQL (optional)** | Opt-in via `VITE_DATA_BACKEND=sql`. Talks to the small REST API in `server/` backed by your own Postgres or MySQL database. See [docs/SQL_BACKEND.md](docs/SQL_BACKEND.md). |

### How Data Storage Works

Timetraked uses an **action-triggered save** approach optimized for single-device usage:

1. **In-Memory First** — changes update React state immediately.
2. **Action Saves** — every task mutation (start, update, delete) and day lifecycle event (start day, end day) triggers an immediate `saveCurrentDay()` call with the freshly computed state, keeping localStorage and Supabase in sync without a debounce delay.
3. **Emergency Backups** — on web, `visibilitychange` and `beforeunload` write a synchronous localStorage snapshot as a last-resort fallback before JavaScript execution is suspended.
4. **Manual Sync** — the sync button in the navigation saves all data types (tasks, projects, categories, archived days, todos) in one batch, useful after recovering from an error. Bulk saves are upsert-only and never delete rows missing from the local snapshot — deleting a project, category, or todo persists immediately as its own explicit single-row delete, so a stale snapshot on one device can't wipe out data added from another.
5. **Desktop Disk Backups** — on the Tauri desktop build, the same save events (plus the app's quit-flush handshake) additionally write a JSON snapshot to a disk file under the OS app-data directory (pruned to the most recent 20), a failure domain independent of `localStorage`. No-ops on web/PWA builds.
6. **In-App Recovery** — in guest mode, Settings → Your data → "Restore a backup" lists the schema-mismatch `localStorage` backups and (on desktop) the disk snapshots above, with an entity-count preview before restoring. Restoring writes the backup back into the live storage keys and reloads the app.

When you sign in, your `localStorage` data automatically migrates to Supabase (timestamps compared to prevent overwriting newer data, no data loss). Signing out removes your data from this device, unless you check **Keep a copy of my time on this device**, which syncs Supabase data back to `localStorage`.

### Setting Up Cloud Sync

**1. Create a Supabase project** at [supabase.com](https://supabase.com).

**2. Get API credentials** from Project Settings → API (copy the Project URL and anon/public key).

**3. Configure your environment:**

```bash
cp .env.example .env
# Edit .env:
# VITE_SUPABASE_URL=https://your-project.supabase.co
# VITE_SUPABASE_ANON_KEY=your_anon_key_here
```

**4. Apply the database schema** from `supabase/migrations/` (see [Schema Compatibility](docs/SCHEMA_COMPATIBILITY.md)).

**5. Restart the dev server:** `pnpm dev`

> ⚠️ Never commit your `.env` file to version control.

### Setting Up a Self-Hosted SQL Backend

For local deployments that don't want Supabase, Timetraked can run against your own PostgreSQL or MySQL database via a small bundled REST API (`server/`). This mode is fully opt-in — leaving `VITE_DATA_BACKEND` unset keeps the existing Supabase/`localStorage` behavior unchanged.

**1. Configure the backend** in `.env` (see `.env.example` for the full list): `DB_CLIENT` (`pg` or `mysql2`), `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`.

**2. Apply the schema and seed default data:**

```bash
pnpm run db:migrate
pnpm run db:seed
```

**3. Start the backend API:**

```bash
pnpm run server:dev
```

**4. Point the frontend at it** in `.env`:

```bash
VITE_DATA_BACKEND=sql
VITE_SQL_API_URL=http://localhost:4001/api
```

**Access control:** the API listens on `127.0.0.1` and only allows CORS requests from `SQL_ALLOWED_ORIGINS` (default `http://localhost:8080`). Set `SQL_API_TOKEN` on the server and the same value as `VITE_SQL_API_TOKEN` on the frontend to require a bearer token. The server refuses to listen on any other `SQL_SERVER_HOST` without a token. The frontend token is bundled into the client, so this is meant for personal self-hosted setups.

See [docs/SQL_BACKEND.md](docs/SQL_BACKEND.md) for full setup details.

### Authentication Flow

**Sign In:** Click "Sign In" → enter credentials → data migrates from `localStorage`.

**Sign Out:** Click user menu → "Sign Out…" → "Sign out". Unsaved changes are saved to your account first, then your time-tracking data is removed from this device (UI preferences stay). Check "Keep a copy of my time on this device" to sync it back to `localStorage` instead. Weekly reports and their notes are cleared on every sign-out. If a session expires, reports are cleared too, but other data on the device stays.

### Security

- All API calls over HTTPS.
- Row-level security (RLS) enabled on Supabase — users access only their own data.
- Passwords hashed and salted by Supabase Auth (minimum 8 characters).
- Account data stays in `localStorage` after sign-out only if the user checks "Keep a copy of my time on this device", or if the session expired.
- The service worker does not cache Supabase API responses.
- Accounts are invite-only: there is no in-app sign-up or password reset (manage passwords in the Supabase dashboard), and self-sign-up should stay disabled in the Supabase dashboard. AI summaries require a signed-in account; the `ai-proxy` function rejects guest (anon-key) requests.
- The web build sends security headers from `public/_headers` (CSP with `frame-ancestors 'none'`, HSTS, `nosniff`, `Referrer-Policy`, `Permissions-Policy`).

See [docs/AUTHENTICATION.md](docs/AUTHENTICATION.md) and [docs/SECURITY.md](docs/SECURITY.md) for full details.

---

## Technical Architecture

### Technology Stack

| Category     | Technology                                  |
| ------------ | ------------------------------------------- |
| UI Framework | React 19 + TypeScript 6.0                   |
| Build        | Vite 8 + SWC                                |
| Routing      | React Router 6                              |
| Styling      | Tailwind CSS 4 + Radix UI + shadcn/ui       |
| Icons        | Radix Icons (primary), Lucide (fallback)    |
| Forms        | React Hook Form + Zod                       |
| Backend      | Supabase (optional) or localStorage         |
| PWA          | Vite PWA Plugin + Workbox                   |
| Testing      | Vitest + React Testing Library + Playwright |

### Architecture Patterns

#### 1. Context-Driven Architecture

```text
App.tsx
└── AuthProvider (authentication state)
    └── TimeTrackingProvider (time tracking state)
        └── OfflineProvider (offline queue)
            └── Pages & Components
```

#### 2. Service Layer Pattern

Data persistence is abstracted through a factory that returns `LocalStorageService`, `SupabaseService`, or `SqlApiService` depending on auth state and the `VITE_DATA_BACKEND` env var:

```typescript
interface DataService {
  loadCurrentDay(): Promise<DayData>;
  saveCurrentDay(data: DayData): Promise<void>;
  loadArchivedDays(): Promise<ArchivedDay[]>;
  saveArchivedDays(days: ArchivedDay[]): Promise<void>;
}

const service = createDataService(isAuthenticated);
```

#### 3. Custom Hooks Pattern

- `useAuth()` — authentication state and methods
- `useTimeTracking()` — time tracking state and operations
- `useLongPress()` — 500 ms hold detector for touch context menus
- `useReportStorage()` — the reports kept on this device, by week, project, and kind; `useReportNotes()` keeps the week's notes
- `useReportSummary()` — `write()` calls the Gemini API for a report, or a structured Full report (JSON via `responseSchema`, rendered to Markdown), and `jobs` holds each report's writing or failed state

#### 4. Dialog & Form Pattern

Every dialog and alert (`DialogContent`, `AlertDialogContent`) is full screen below `md` and a centered modal from `md` up, via the shared `ui/full-screen-panel.tsx`. The panel is sized to `window.visualViewport` (the iOS keyboard overlays the page without shrinking `dvh`), respects the safe-area insets, and its footer pins flush to the bottom edge with its buttons in one row (wrapping if they do not fit). `revealField` scrolls the focused field clear of the footer when the panel changes height or focus moves. Pass `fullScreenOnMobile={false}` to opt out, and put desktop sizing on `md:`-prefixed classes.

Every create/edit form uses the `FormDialog` shell: a modal dialog around a `noValidate` `<form>` that fills the panel, with Cancel and a submit button pinned to the bottom, an `isSubmitting` state, and an optional `secondaryAction` (for example Delete). Pressing either button does not blur the focused field, so blur validation cannot shift the layout out from under a click. react-hook-form forms (`ProjectDialog`, `ClientDialog`, `CategoryDialog`, `InitiativeDialog`) pass `onSubmit={form.handleSubmit(onSubmit)}`; the two task forms share `TaskFormFields` and `useTaskTitleField`. Sheets are no longer used for forms.

#### 5. Mobile & Touch Conventions

- Touch-target minimums key off the input device, not the viewport: `@media (pointer: coarse)` in `public/pwa.css` and Tailwind's `pointer-coarse:` variant in components.
- `public/pwa.css` is unlayered, so its rules beat Tailwind utilities (a mobile `textarea { min-height }` overrides `min-h-*`); size textareas with `rows`.
- A button that hides its text on small screens keeps an accessible name with `<span className="sr-only sm:not-sr-only">` (never `hidden sm:block`).
- Fixed or overlay UI uses `env(safe-area-inset-*)` and sits above the bottom nav with `bottom-[calc(var(--mobile-nav-clearance)+env(safe-area-inset-bottom,0px))]`.
- `cn()` relies on `tailwind-merge` v3, which understands Tailwind 4 syntax such as `w-(--var)`.

### Data Flow

```text
User Action
  ↓
Component Event Handler
  ↓
Context Method (useTimeTracking)
  ↓
State Update (React setState)
  ↓
UI Re-render
  ↓
(On critical events only)
  ↓
DataService.save()
  ↓
localStorage OR Supabase
```

**Save triggers:** every task mutation and day lifecycle event calls `dataService.saveCurrentDay()` directly; `postDay()` additionally saves archived days and todos; `visibilitychange` and `beforeunload` write synchronous localStorage backups; `forceSyncToDatabase()` (manual sync) saves all data types in parallel. On the Tauri desktop build, `postDay()` and `forceSyncToDatabase()` also write a disk-based JSON backup via a Tauri command, plus a final one on app quit — see "Desktop Disk Backups" above.

**Service Worker caching:**

```javascript
NetworkFirst:  Supabase API calls (fresh data preferred)
Precache:      App shell (HTML, CSS, JS, icons)
```

### Project Structure

```text
src/
├── components/
│   ├── ui/                       # Base components (50+ files, including adaptive-dialog, kbd, command, full-screen-panel)
│   ├── AppSidebar.tsx            # Navigation from `md` up
│   ├── archive/                  # The Archive page's days, filters, and day editor
│   ├── settings/                 # The Settings page's tabs, download, and import
│   ├── AuthDialog.tsx
│   ├── BackdatedEntryDialog.tsx  # Add past day
│   ├── CategoryDialog.tsx
│   ├── ClientDialog.tsx
│   ├── CommandPalette.tsx        # Cmd/Ctrl+K "jump to" navigation + actions (built on ui/command)
│   ├── DeleteConfirmationDialog.tsx
│   ├── FormDialog.tsx             # Shared shell for every create/edit form (modal, noValidate form, pinned footer)
│   ├── InitiativeDialog.tsx       # Add/edit/delete dialog for a project's planning Initiatives
│   ├── InitiativeList.tsx         # Initiatives list: one ruled sheet, stacked when narrow
│   ├── InitiativeTimeline.tsx     # Every project's initiatives against the same months
│   ├── InitiativeTrail.tsx        # Task progress drawn as a trail to a flag
│   ├── InstallPrompt.tsx
│   ├── KanbanBoard.tsx            # Kanban planning board
│   ├── KanbanBoardControls.tsx    # View toggle and sort/filter bar above the board, backed by useTaskBoardView
│   ├── KanbanColumn.tsx
│   ├── KeyboardShortcutsDialog.tsx # "?" help dialog listing shortcuts (uses ui/kbd)
│   ├── MarkdownDisplay.tsx
│   ├── MobileNav.tsx             # Phone tab bar and its More panel
│   ├── navigation/               # Shared nav rows, page list, running task link
│   ├── Navigation.tsx
│   ├── NewTaskForm.tsx
│   ├── PageLayout.tsx             # Delegates title/badge/description/actions to PageTitleContext
│   ├── PlannedTaskCard.tsx
│   ├── PlannedTaskDialog.tsx
│   ├── ProjectManagement.tsx
│   ├── ProjectDialog.tsx
│   ├── PwaUpdatePrompt.tsx
│   ├── StaleDayDialog.tsx
│   ├── StartDayDialog.tsx
│   ├── SyncStatus.tsx
│   ├── TaskFormFields.tsx         # Title, description, category, project fields shared by both task forms
│   ├── TaskEditDialog.tsx
│   ├── today/               # Dashboard: start of the day, day card (map cover and log), day complete
│   ├── TaskTrackingPanel.tsx
│   └── UserMenu.tsx
├── config/
│   ├── categories.ts             # Default categories
│   └── projects.ts               # Default projects
├── contexts/
│   ├── AuthContext.tsx
│   ├── OfflineContext.tsx         # Online/offline detection and toasts
│   ├── PageTitleContext.tsx
│   └── TimeTrackingContext.tsx
├── hooks/
│   ├── use-mobile.tsx            # Mobile-specific state management
│   ├── use-toast.tsx             # Toast notification state management
│   ├── useAuth.tsx               # Authentication state management
│   ├── useElectronMenuActions.ts # menu:action event (Tauri-bridged) → navigate/save/command-palette/help
│   ├── useHorizontalSwipe.ts     # Deliberate left/right swipe (drives the mobile Task Board tabs)
│   ├── useKeyboardShortcuts.ts   # Global web/PWA keyboard shortcuts (N, Cmd/Ctrl+S/K, ?)
│   ├── useLongPress.ts           # 500 ms hold detector
│   ├── usePageTitle.ts           # Page title state management
│   ├── useReportStorage.ts       # Persist generated report summaries
│   ├── useReportSummary.ts       # Gemini AI summary generation
│   ├── useTaskBoardView.ts       # Kanban board sort/filter and mobile status-tab state, persisted to localStorage
│   ├── useTaskTitleField.ts      # Required task title (error after blur or failed submit; focuses the field)
│   ├── useTimeTracking.tsx       # Time tracking state management
│   └── useVisualViewport.ts      # Visible-area box (shrinks when the iOS keyboard opens)
├── lib/
│   ├── electronMenuActions.ts     # Pending menu-action stash consumed by page-mount effects
│   ├── platform.ts                # isMac/modKey — shortcut hint glyph per platform
│   ├── supabase.ts               # Supabase client and call telemetry; inert placeholder client + isSupabaseConfigured without credentials
│   └── utils.ts                  # Helper functions
├── pages/
│   ├── Archive.tsx               # Archived days
│   ├── Index.tsx                 # Dashboard (start/end day, stats)
│   ├── NotFound.tsx              # 404 page
│   ├── Initiatives.tsx           # Initiatives: create/edit, list, timeline, risk, unplanned time
│   ├── Report.tsx                # AI weekly summary
│   ├── Settings.tsx              # Projects and clients, categories, preferences, your data
│   └── TaskList.tsx              # Active task list and NewTaskForm
├── services/
│   ├── localStorageService/      # localStorage implementation (per-entity modules)
│   ├── dataService.ts            # Factory — returns LocalStorage, Supabase, or SqlApi impl
│   ├── supabaseService.ts        # Supabase implementation (1100+ lines)
│   └── sqlApiService.ts          # REST client for the self-hosted server/ backend
├── utils/
│   ├── calculationUtils.ts       # Revenue and hours calculations
│   ├── checklistUtils.ts         # GFM checklist extraction
│   ├── exportUtils.ts            # CSV import/export
│   ├── initiativeTrail.ts        # Trail geometry for initiative progress
│   ├── initiativeUtils.ts        # Initiative start/deadline resolution (date/quarter) and local-date parsing
│   ├── reportUtils.ts            # Report grouping and formatting
│   └── timeUtil.ts               # Time formatting, 15-minute rounding, zero-floored `elapsedMs`, end-before-start check
├── App.css
├── App.tsx
├── index.css
└── main.tsx
```

### Code Conventions

| Rule        | Requirement                                          |
| ----------- | ---------------------------------------------------- |
| Indentation | Spaces (not tabs), width = 2 display width           |
| Quotes      | Double quotes always (`""`)                          |
| Imports     | `@/` alias — never relative paths (`../../`)         |
| Components  | PascalCase (`TodayCard.tsx`)                         |
| Hooks       | camelCase with `use` prefix (`useAuth.tsx`)          |
| Utilities   | camelCase (`timeUtil.ts`)                            |
| Constants   | UPPER_SNAKE_CASE (`STORAGE_KEYS`)                    |
| Forms       | New create/edit forms use `FormDialog` (a modal, never a Sheet); dialogs are full screen below `md`, so size them with `md:` classes |
| Touch       | Target sizes key off `pointer: coarse`, not viewport width; icon-only responsive buttons use `sr-only sm:not-sr-only` for their label |
| Styling     | Use the theme tokens defined in `src/index.css` (`bg-primary`, `bg-muted`, `text-muted-foreground`, `text-chart-2`). There are no numbered color scales: Radix steps like `bg-blue-9` generate no CSS, so the color silently disappears, and Tailwind palette colors like `bg-blue-500` are off theme. `pnpm check:design-tokens` rejects both. |

See [CLAUDE.md](CLAUDE.md) for comprehensive conventions.

---

## Theming

Tailwind CSS v4 (CSS-first config — no `tailwind.config.ts`). All theme tokens live in `src/index.css`:

- **`@theme` block** — maps semantic tokens (`--color-background`, `--color-primary`, `--color-border`, etc.) to CSS custom properties so Tailwind generates utilities like `bg-background` and `text-primary`.
- **`:root` / `.dark`** (`@layer base`) — define the actual HSL values for `--background`, `--foreground`, `--primary`, `--border`, `--ring`, `--sidebar-*`, etc. Switching themes = overriding these in `.dark`.
- **`components.json`** — `"tailwind": { "config": "" }` (v4 has no JS config), `cssVariables: true`, `baseColor: "neutral"`.

**Rules:**

- Use the theme tokens defined in `src/index.css` (`bg-primary`, `bg-muted`, `text-muted-foreground`, `text-chart-2`). There are no numbered color scales: Radix steps like `bg-blue-9` generate no CSS, so the color silently disappears, and Tailwind palette colors like `bg-blue-500` are off theme. `pnpm check:design-tokens` rejects both.
- Radix for behavior, our components for appearance. Don't restyle hand-authored CSS unless asked.
- Don't add a second design system (e.g. `@radix-ui/themes`) — its `<Theme>` wrapper sets its own `--color-background` etc. on `.radix-themes`, which collides with and overrides the shadcn `@theme` tokens above, breaking `bg-background` app-wide. Use Radix Primitives + shadcn/ui only.

To add a new theme color: add the HSL value to `:root`/`.dark`, then map it in `@theme` as `--color-<name>: hsl(var(--<name>))`.

---

## Development Workflow

### Dependencies

Direct dependencies are pinned to exact versions in `package.json`, and `saveExact: true` in `pnpm-workspace.yaml` makes `pnpm add` pin too, so `pnpm update` leaves them alone. Bump one deliberately with `pnpm add <pkg>@<version>` and commit `package.json` and `pnpm-lock.yaml` together. `minimumReleaseAge: 43200` (30 days, in minutes) in the same file also stops pnpm resolving any release younger than 30 days, direct or transitive, so `pnpm add` and `pnpm update` can only reach releases that have had a month in the registry. `minimumReleaseAgeExclude` lists exact versions that were already locked when the policy was added; remove each once it is 30 days old. `pnpm update` can still move transitive dependencies inside the lockfile (to releases at least 30 days old), and `pnpm update --latest` rewrites the pins, so review lockfile diffs before committing.

### Git Workflow

**Branch naming:**

```bash
feature/your-feature-name
fix/bug-description
refactor/area-name
```

**Commit messages:**

```bash
# Format: <type>: <description>
git commit -m "feat: add billable category option"
git commit -m "fix: resolve data recovery issue"
git commit -m "refactor: split localStorageService into modules"
```

**Release-triggering prefixes** (used in PR titles — determines CI version bump):

| Prefix                                     | Bump  | Approval required?                               |
| ------------------------------------------ | ----- | ------------------------------------------------ |
| `major:`                                   | Major | Yes (code owner via `major-release` environment) |
| `feat:` / `feature:` / `fix:`              | Minor | No                                               |
| `patch:`                                   | Patch | No                                               |
| `bump:` / `maint:` / `refactor:` / `a11y:` | Patch | No                                               |
| `docs:` / `chore:` / others                | None  | —                                                |

**Pull Requests:** Title format `[prefix]: Descriptive Title`. See [agents/pull_requests.md](agents/pull_requests.md) for full guidelines.

### Testing

**Manual checklist:**

- [ ] Guest mode (no auth)
- [ ] Authenticated mode
- [ ] Mobile viewport (DevTools with touch emulation, so `pointer: coarse` applies)
- [ ] Forms and dialogs on a phone: full screen, keyboard never covers the fields, submit works on the first tap
- [ ] Data persistence after page refresh
- [ ] Export/import functionality
- [ ] No console errors
- [ ] Responsive design

**PWA checklist:**

- [ ] Service worker registers (DevTools → Application → Service Workers)
- [ ] App works offline (DevTools → Network → Offline)
- [ ] Install prompt appears
- [ ] Update notification works

**Automated tests:**

```bash
pnpm test                 # Vitest unit tests
pnpm run test-csv-import      # Standard CSV import
pnpm run test-full-import     # Full CSV import
pnpm run test-error-handling  # CSV error handling
pnpm run screenshots:install  # Install Playwright (first time)
pnpm run screenshots          # Capture PWA screenshots
```

### Adding Features

**New component:**

```typescript
// Create in src/components/
// Use shadcn/ui components; import via @/ alias
import { MyFeature } from "@/components/MyFeature";
```

**New page:**

```typescript
// 1. Create in src/pages/
// 2. Lazy-load in App.tsx
const MyPage = lazy(() => import("./pages/MyPage"));
// 3. Add route
<Route path="/mypage" element={<MyPage />} />
// 4. Add navigation link in components/navigation/navItems.ts
```

**New context method:**

1. Define in context interface.
2. Implement in provider.
3. Export in context value.
4. Consume via the relevant hook.

### Customizing Markdown Styles

**Utility classes (recommended):**

```tsx
<MarkdownDisplay
  content={text}
  className="prose-p:text-blue-500 prose-headings:underline"
/>
```

**Global theme overrides (`src/index.css`, inside `@theme`):**

```css
@theme {
  --color-prose-body: #333;
  --color-prose-links: #3182ce;
}
```

---

## Documentation Index

| Document                                                               | Description                               |
| ---------------------------------------------------------------------- | ----------------------------------------- |
| [CLAUDE.md](CLAUDE.md)                                                 | Specific for Claude - references AGENTS.md |
| [AGENTS.md](AGENTS.md)                                                 | Comprehensive guide    |
| [agents/styles.md](agents/styles.md)                                   | UI/UX style guidelines                    |
| [agents/pull_requests.md](agents/pull_requests.md)                     | PR creation and review rules              |
| [docs/AUTHENTICATION.md](docs/AUTHENTICATION.md)                       | Auth setup and configuration              |
| [docs/AUTH_DATA_PERSISTENCE_FIX.md](docs/AUTH_DATA_PERSISTENCE_FIX.md) | Persistence implementation details        |
| [docs/SCHEMA_COMPATIBILITY.md](docs/SCHEMA_COMPATIBILITY.md)           | Database schema history                   |
| [docs/MIGRATION.md](docs/MIGRATION.md)                                 | Supabase data migration guide             |
| [docs/SQL_BACKEND.md](docs/SQL_BACKEND.md)                             | Self-hosted SQL (Postgres/MySQL) backend setup |
| [docs/SELF_HOSTING.md](docs/SELF_HOSTING.md)                           | Self-hosting the app and Supabase with Docker and Tailscale |
| [docs/SECURITY.md](docs/SECURITY.md)                                   | Security configuration and practices      |
| [docs/CSV_TEMPLATES_README.md](docs/CSV_TEMPLATES_README.md)           | CSV import/export format                  |
| [docs/FEATURES.md](docs/FEATURES.md)                                   | Feature requests and improvement notes    |
| [info/README-LOVABLE.md](info/README-LOVABLE.md)                       | Project origin and history                |

**External references:**

- [Radix UI](https://www.radix-ui.com) — component primitives
- [shadcn/ui](https://ui.shadcn.com) — component library
- [Tailwind CSS](https://tailwindcss.com) — CSS framework
- [React Router](https://reactrouter.com) — routing
- [Supabase Docs](https://supabase.com/docs) — backend
- [Vite](https://vitejs.dev) — build tool
