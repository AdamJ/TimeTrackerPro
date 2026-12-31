# AGENTS.md - AI Assistant Codebase Guide

**Last Updated:** 2026-12-23
**Version:** 2.8.0

Timetraked is a React 19 + TypeScript time tracking PWA for freelancers and consultants, with dual storage (localStorage guest mode and optional Supabase cloud sync).

---

## Rules

- NEVER add any "Co-Authored-By:" text to commits
- ALWAYS run the `pnpm check:design-tokens`, `pnpm lint:markdown`, and `pnpm check:a11y` before committing any code

---

## Output Style

- Be terse and direct. Avoid walls of text and verbose explanations.
- When reviewing issues or code, lead with conclusions, not exploration narrative.
- Skip preamble like "I'll now..." or "Let me explore..."

## Documentation

- After completing a feature, bug fix, or security fix, automatically run the doc-sync workflow to update CHANGELOG.md, README.md, README-EXT.md, and AGENTS.md.
- Use `feat:` / `fix:` / `security:` prefixes on PRs to trigger releases.

## Testing & Verification

- Always run the test suite (and lint/build) before committing.
- When fixing a bug, add a regression test as part of the same change.
- Verify version alignment between related dev tools (e.g., vitest + @vitest/coverage) when test errors appear.

### Test File Inventory (~1100 JS/TS tests across 104 files, plus 22 Rust unit tests across `src-tauri/src/backup.rs`/`menu.rs`/`quit_flush.rs`/`text_output.rs` run via `cargo test`)

| File | Coverage |
|---|---|
| `src/utils/calculationUtils.test.ts` | `getDayStats`, hours/revenue/billable per-day and per-period, plus legacy negative durations being ignored |
| `src/utils/checklistUtils.test.ts` | `parseTaskChecklist`, `toggleDescriptionChecklistItem` |
| `src/utils/exportUtils.test.ts` | `exportToCSV`, `exportToJSON`, `generateInvoiceData`, `parseCSVImport` |
| `src/utils/reportUtils.test.ts` | Report generation utilities |
| `src/utils/timeUtil.test.ts` | Time formatting utilities (one `formatDuration`: "1h 27m"; `splitClockTime`), `elapsedMs` zero floor, `isEndBeforeStart` |
| `src/utils/progressUtils.test.ts` | Archive-over-stored durations, range windows, timeline timeframe windows and overlap, weekly hours, linked tasks and dangling links, link suggestions, at-risk rule order (never for Done/Cancelled/On hold), day counting, rollups and linked/unplanned totals, deadline sort |
| `src/pages/Initiatives.test.tsx` | Initiatives page summary cards, progress, blocked count and risk in words, no trail without tasks, detail panel → Edit, New initiative preset from `?project=` and required Project, URL project filter, List/Timeline switch grouped by project, timeline timeframe filter with hidden count and Show all dates, `PlanningRedirect`, Unplanned time list, empty state |
| `src/components/InitiativeDetailDialog.test.tsx` | Detail panel content, hours for all time and the last two weeks, done tasks folded after three, unlink, Link opening a suggested-first list, Edit visibility, Add task preset, scrolls within the viewport as a centered modal |
| `src/components/PlannedTaskDialog.initiative.test.tsx` | Initiative field: disabled until a project, project-scoped open initiatives, preset, cleared-on-project-change notice, Done kept when current, Cancelled hidden unless current, dangling link |
| `src/components/NewTaskForm.boardTask.test.tsx` | Start new task "From your board" switch: open tasks in progress first and preselected, the running one left out, start vs resume, no new task created, typed text kept, focus on the dialog (no keyboard) on phones with board tasks, on the title otherwise, and on the switch after switching |
| `src/contexts/TimeTracking.test.tsx` | Full context: day/task/archive management, todos, planned tasks, project CRUD, category CRUD, `discardDay`, `adjustTaskTime` (incl. end-before-start clamp), `endDay` never producing negative durations, `addBackdatedDay`, client archive/restore |
| `src/contexts/TimeTrackingContext.forceSync.test.tsx` | `forceSyncToDatabase` behavior, and a client that can't be saved: reported, and the rest still loads |
| `src/contexts/TimeTrackingContext.guestMigration.test.tsx` | Full guest migration only on the first signed-in load per account (and after guest use), later loads only recover the current-day crash copy with no extra reads, failed migration retried |
| `src/contexts/TimeTrackingContext.crossDevice.test.tsx` | Signed-in cross-device reconcile: no Unfinished Work Day prompt for a day archived elsewhere, Discard deletes nothing once the server has moved on, a local day that never reached the server is kept |
| `src/contexts/TimeTrackingContext.saveSafety.test.tsx` | A failed load saves nothing and is retried on request or once online, a failed open-day save reported by `forceSyncToDatabase` and shown once, the device copy, a recovered day shown (and marked unsaved if it can't be uploaded), `hasUnsavedChanges` only while something isn't saved, a task from another device shown on return, end time of a day posted after a reload |
| `src/App.test.tsx` | Running task on the phone bar when the app opens on a page other than the Dashboard |
| `src/components/LoadFailed.test.tsx`, `DiscardDayButton.test.tsx` | Failed-load page and its Try again; Discard Day says what is lost and asks, unless there are no tasks |
| `src/contexts/TimeTrackingContext.archiveWindow.test.tsx` | Opening with the last 14 days: reads sent together, older days read once and kept apart from newer edits, retry after a failure, exports and CSV import, backends that load everything |
| `src/contexts/TimeTrackingContext.rename.test.tsx` | A renamed project or client on its past, open, and board tasks, revenue and invoices unchanged, projects saved before timed tasks, projects that share a name kept apart |
| `src/services/dataService.test.ts` | `LocalStorageService` save/load round-trips |
| `src/services/supabaseService.test.ts` | Upsert-only bulk saves and single-row deletes, `saveCurrentDay` refusing tasks already archived (`CurrentDayArchivedError`), migration dropping a stale local day instead of re-uploading it, `recoverLocalCurrentDay` (no calls without a larger crash copy, uploads a larger one, clears an archived one), archived projects saved and read back with a fallback for a missing column, (`saveProjects`, `deleteProject`, `saveCategories`, `deleteCategory`, `saveTodos`), plus `getCurrentDay`/`saveCurrentDay`, `getArchivedDays` task pagination past the 1000-row PostgREST cap, `checkNewSchema` schema detection, sending only changed rows (after a load, a failed save, Undo, `updateArchivedDay`, and for the open day with a task from another device), and `migrateFromLocalStorage` (no-op/no-existing-data/client-name-reconcile/error-swallow paths) |
| `src/services/localStorageService/recovery.test.ts` | Listing/summarizing/restoring localStorage schema-mismatch backups and full-snapshot disk backups |
| `src/services/localStorageService/utils.test.ts` | Versioned read/write helpers, stale-key backup, write-failure notification |
| `src/hooks/useReportStorage.test.ts` | Reports from earlier versions still open, save/replace/remove, out-of-room fallback, no saves after a sign-out, written kinds per week, which report a week opens on, old custom-date reports moved to their new key, notes per week |
| `src/hooks/useReportSummary.test.ts` | `write`: Full Report JSON request and Markdown rendering, malformed-JSON error, notes in the shorter kinds, separate state per report; proxy error messages |
| `src/utils/reportUtils.fullReport.test.ts` | Full Report prompt/context, notes cap, `parseFullReport`, `getProjectHours`, `buildFullReportMarkdown`, `stripReportTitleBlock` |
| `src/lib/reportProfile.test.ts` | Report author/context read from auth metadata, email fallback, `updateUser` skipped when unchanged |
| `src/hooks/useBackgroundNotificationSetting.test.ts` | Background timer notification setting persistence |
| `src/hooks/useDataRecovery.test.ts` | Unified browser + desktop (Tauri) disk backup listing/preview/restore |
| `src/hooks/useElectronBackup.test.ts` | `writeBackupDebounced` and the renderer-side desktop backup bridge (Tauri-backed via `tauriElectronApiShim.ts`; hook keeps its historical `Electron` name) |
| `src/hooks/useElectronMenuActions.test.ts` | `menu:action` listener dispatch (event bridged from the Rust menu, not IPC; hook keeps its historical `Electron` name) |
| `src/hooks/useKeyboardShortcuts.test.ts` | Global keyboard shortcut handling (new task, save, command palette, help) |
| `src/hooks/useUndoableDelete.test.ts` | Undo-delete toast/timeout hook |
| `src/hooks/useSafeAreaPadding.test.ts` | Menu padding: default gap, covered edges added to the gap, following a turn of the device |
| `src/hooks/useVisualViewport.test.ts` | Visible-area box follows `visualViewport` resize/scroll (keyboard open/close), null when disabled or unsupported, cleans up listeners |
| `src/components/ui/dialog.test.tsx` | `DialogContent` full screen on mobile by default (`fullScreenOnMobile={false}` opts out), centered modal classes from `md` up, sized to the visual viewport; `DialogFooter` pins to the bottom only inside a full-screen panel |
| `src/components/ui/full-screen-panel.test.tsx` | Focused field scrolls clear of the pinned footer when the keyboard shrinks the panel or focus moves, buttons and wide screens left alone, no height transition, footer buttons in one row |
| `src/components/ui/alert-dialog.test.tsx` | `AlertDialogContent` full screen on mobile by default, keeps `size`/group styling for the centered layout from `md` up, `AlertDialogFooter` pins to the bottom, opt-out and wide-screen behavior |
| `src/components/ui/slots.test.tsx` | `data-slot` styling hooks on Button (kept when a trigger wraps it), Dialog, AlertDialog, Badge, Input, Label |
| `src/components/AppSidebar.test.tsx` | Sidebar: one group of pages in order, only the current one marked, Weekly Report signed in only, running task on other pages and its hidden states, search and collapse with links still named, save when pressed, not rendered on phones |
| `src/components/UserMenu.test.tsx` | Signing out: keeps nothing by default, the keep-a-copy box, unsaved changes saved first, a failed save and Sign out anyway |
| `src/components/MobileNav.test.tsx` | Phone tab bar: four pages plus More, More's contents by sign-in state, closes on navigation and on the first Escape (focus back on More), closes before search or sign in opens, sign-out confirmation opens over it, running task strip |
| `src/components/PageLayout.test.tsx` | `PageLayout` renders children, delegates title/description/actions to context |
| `src/components/report/WrittenReport.test.tsx` | Saved time and out-of-room message, edits saved on Done, after a pause, and on leaving, delete, .txt/.md downloads, copy/share, print copy mounted in `<body>` only while printing with the standard header, bullets and numbers in print, title-block stripping, `document.title`, `beforeprint`, print options (client off by default, a section left out and remembered, Cancel), native copy and save in the desktop app, failures said, print permission present |
| `src/utils/reportPrint.test.ts` | Report sections listed and removed, details under the title, remembered print choices |
| `src/pages/Report.test.tsx` | Weekly Report page: opens on last week, Previous works on the first press, week menu, custom dates and their errors, no tracked time, writing with notes and focus after it, tabs opening saved reports, one project, reports still in view after changing weeks or leaving the page, Undo after Write again, failed write keeps the report, delete, signed out, empty and loading states |
| `src/utils/reportWeeks.test.ts` | Neighbor weeks, custom dates in the local time zone (runs as New York), storage keys, week names, work hours, ridge stops by day/week/month/year, reading "Time by project" back out of a report |
| `src/utils/weekRidge.test.ts` | Summit spacing and height, layers start and end on the ground |
| `src/components/NewTaskForm.test.tsx` | Form render, submit, validation (error linked to the title, focus returns to it), Enter submits, labelled description, dialog name/description and Escape, cancel, FAB toggle |
| `src/components/PlannedTaskDialog.test.tsx` | Board task create/edit dialog: inline title error, created in the column's status or another, Enter submits, cancel/Escape, a client that differs from the project's kept |
| `src/components/TaskEditDialog.test.tsx` | Edit task: only changed fields saved, details and times in one call, end before start, running task, work past midnight, description preview |
| `src/components/BackdatedEntryDialog.test.tsx` | Add past day: one save for the whole day, copy and remove, errors marked and focused (also in a folded task on phones), failed save keeps what was typed, previews |
| `src/components/TaskTrackingPanel.test.tsx` | To-do panel: add, check off, delete, and clear with focus kept; checklists in today's tasks |
| `src/components/FormDialog.test.tsx` | Shared form shell: named/described modal dialog, `noValidate` form that fills the panel, submit via button or Enter, Cancel/Escape, `submitDisabled`, submitting state, buttons keep focus in the field (no blur-validation layout shift), focus back on the opener after closing |
| `src/components/ProjectDialog.test.tsx`, `ClientDialog.test.tsx`, `CategoryDialog.test.tsx` | Entity form dialogs: named/described dialog with a real form, required-field errors with focus on the first invalid field, add/edit submit paths, email validation and renaming a client on its projects and tasks (client), names already taken, a typed client saved with the project, rate hidden when not billable, rate change hint, named and custom colors, Full Report style signed in only and saved by project id (project) |
| `src/utils/entityColors.test.ts` | Contrast of the named colors, first unused color, reading and showing hourly rates |
| `src/components/InitiativeTimeline.test.tsx` | Rows under their project, the hidden chart said in words, bar fill, start and open edges, deadline label placement, name button, year labels, no Today mark outside `timelineWindow` |
| `src/utils/initiativeTrail.test.ts` | Trail stops by status, one marker past 12 tasks, blocked sign never overlaps the marker |
| `src/components/ReturnFocus.test.tsx` | Focus returns to the first opener when one dialog hands over to another |
| `src/components/InitiativeDialog.test.tsx` | Initiative dialog: named/described dialog, required name, deadline validation (date vs quarter, start/creation floors), pre-filled defaults, optional start date, Delete in edit mode only |
| `src/components/today/TodayCard.test.tsx` | Dashboard day card: running task on the cover, log newest first, resumed older task, log alone when nothing runs, details, map hidden from screen readers, edit, delete confirm, right-click menu, one More menu on phones |
| `src/utils/trailMap.test.ts` | Trail stops spaced by start time, overlapping stops dropped, trailhead and future-start edges, route ends on the peak, contour bands |
| `src/components/today/BoardTasks.test.tsx` | Dashboard board tasks: ordering, filtering, start and resume, list cap, empty text |
| `src/pages/Index.test.tsx` | Dashboard before a day starts (one press, another time, from a board task) and Day complete (delete a task, post, the posted end follows task edits) |
| `src/components/PlannedTaskCard.test.tsx` | Card one-click Start/Resume button: start-day-and-pull, pull, resume, hidden for done/stale/unposted days; "Timing now" instead of Resume on the running task; More menu statuses, and focus back on More after a dialog it opened; `hiddenBadges` leaves off only those details |
| `src/components/KanbanBoard.test.tsx` | Completed-task range (default 30 days, 7d/hide/all, hidden count, mobile Done tab count), Category filter labels by name, stale saved filter reset (not while loading), filtered-out empty state and visible count, one-column-at-a-time status tabs on mobile (remembered last tab, swipe left/right with clamping, short/vertical/edge gestures ignored, directional slide-in that is skipped on first load and under reduced motion) vs the full board on wider screens, group by initiative (by name, No initiative last), table view (all statuses, archived client label, hidden Done tasks, select one/all, filtered-out tasks excluded from the bulk edit), filter bar (active count on Filter, Clear all, chip removal keeps focus), Show on cards checkboxes reach every column and are board only |
| `src/hooks/useTaskBoardView.test.ts` | Default sort, `doneRange` default/persist/invalid fallback, legacy `priority` sort migration, batched filter updates, persisted active status tab with invalid-value fallback, persisted `groupBy` (none/initiative), persisted `hiddenBadges` with unknown values dropped |
| `src/components/BulkEditTasksDialog.test.tsx` | Bulk edit: active clients/projects only, nothing-chosen error, client-only change and field-level Undo, project brings its client and unlinks other projects' initiatives, picked client wins |
| `src/components/KanbanColumn.test.tsx` | "Show N hidden tasks" button only when tasks are hidden, "Add task" in every column opens the new-task dialog with that column's status, labelled sections when `groups` is given |
| `src/components/StaleDayDialog.test.tsx`, `src/pages/NotFound.test.tsx` | Unfinished work day has no Close button and ignores Escape, starts with no time, shows the total, rejects a time before recorded work; Page not found has one named heading |
| `src/pages/Archive.test.tsx` | Archive page: latest month and its totals, days opening and closing, category filter, editing from a task, Saved status (and when the day moved out of view), delete and reopen confirmations, going to an added past day, printing every day in full, empty state |
| `src/components/archive/FoldedText.test.tsx` | Short text shown whole, long text folding with Show more / Show less, opening when a link inside gets focus, measured again when the width changes |
| `src/components/archive/ArchiveEditor.test.tsx` | Day editor: every edit saved in one call, change count, "changed from" text, Put back, missing title and end-before-start errors with focus on the field, failed save kept and retried, locked while saving, Discard with Undo, prompt before closing, folded tasks on phones |
| `src/utils/archiveDraft.test.ts` | Day editor logic: change counts, unchanged values kept exactly, last task's end rounded with the day's, client from a new project, cleared notes, date change moving every task, work past midnight |
| `src/utils/archiveUtils.test.ts` | Archive months and date ranges by local date, weeks from Sunday and their names, day strip blocks |
| `src/components/MarkdownDisplay.test.tsx` | Inline code and fenced blocks, bullets and numbers, checklists without bullets |
| `src/components/dateParsing.test.ts` | Date parsing utilities |
| `src/components/BackgroundTimerNotifier.test.tsx` | Document title/OS notification updates while a timer runs in the background, quiet during a focus session |
| `src/utils/focusTimer.test.ts` | Focus timer rules: a round, the long break, catching up after sleep, minutes left, reading stored settings and sessions |
| `src/components/FocusTimerNotifier.test.tsx` | Focus timer notices in the app and as system notifications, one after sleep, none twice across tabs, carries on through a task switch, stops with the day |
| `src/components/today/FocusControl.test.tsx` | The focus button on the running task: start, panel, break now, skip, stop, keyboard focus kept |
| `src/components/CommandPalette.test.tsx` | `Cmd/Ctrl+K` command palette actions and navigation, focus returned to its opener |
| `src/components/DataRecoveryDialog.test.tsx` | Settings → Restore a backup dialog list/preview/restore flow |
| `src/components/KeyboardShortcutsDialog.test.tsx` | `?` shortcuts help dialog content |
| `src/components/TimerLiveRegion.test.tsx` | Screen-reader `aria-live` announcements for day/task start-stop transitions |
| `src/pages/Settings.test.tsx` | Tabs in the URL, projects under clients, blocked client archive, focus kept after archiving, restore, delete warnings, Timer reminder, focus timer switch and lengths, report author saved once on leaving the fields, backups and Delete everything without an account only, download dates and invoice errors, adding a file |
| `src/utils/settingsUtils.test.ts` | Grouping projects by client, download periods in local time with the last day included, file names, invoice clients, safe website links |
| `src/components/AuthDialog.test.tsx` | "Use on device" button doesn't submit sign-in, autofill attributes, show/hide password, readable errors linked via `aria-describedby` |
| `src/contexts/AuthContext.test.tsx` | `signOut` runs the `setBeforeSignOut` handler before `supabase.auth.signOut()`, passes the keep/remove choice, still signs out if the handler throws or exceeds `BEFORE_SIGN_OUT_TIMEOUT_MS`, and calls the `setOnSignOutFailed` handler only when Supabase fails to sign out; `signIn` returns a clear error without calling Supabase when `isSupabaseConfigured` is false; saved reports are cleared on `SIGNED_OUT` only |
| `src/services/localStorageService/clearLocalData.test.ts` | Clearing the device at sign-out (data keys, backups, reports removed; UI prefs kept), clearing only reports and notes, legacy service-worker cache deletion, and `eraseThisDevice` surviving the save on `beforeunload` |
| `server/app.test.ts` | SQL API bearer-token enforcement, open `/api/health`, CORS origin allowlist, `parseAllowedOrigins` (`// @vitest-environment node`) |
| `src/lib/pwaCss.test.ts` | Every 44px touch-target rule in `public/pwa.css` sits under `(pointer: coarse)` (not a max-width query), safe-area padding kept while scrolling is locked, and `tailwind-merge` replaces `w-full` with the later `w-(--var)` shorthand |
| `src/lib/fonts.test.ts` | Fonts are WOFF2 files that exist and are kept by the service worker |
| `src/lib/checkDesignTokens.test.ts` | `check:design-tokens` rejects numbered Radix and Tailwind palette classes, accepts theme tokens |
| `src/lib/supabase.test.ts` | Per-user data cache keying (projects/categories/clients) |
| `src/lib/supabase.unconfigured.test.ts` | Regression: importing `@/lib/supabase` with no `VITE_SUPABASE_*` vars must not throw (it used to blank the app) and reports `isSupabaseConfigured` correctly |
| `src/lib/electronMenuActions.test.ts` | Menu action pending-action/navigate pattern (name predates the Tauri migration; still applies to both web and desktop menu actions) |
| `src/lib/tauriElectronApiShim.test.ts` | `installTauriElectronApiShim` — populates `window.electronAPI` from Tauri `invoke`/`listen`, `onMenuAction` unsubscribe race guard |
| `src/lib/tauriUpdater.test.ts` | `checkForUpdatesSilent`/`checkForUpdatesManual` — exponential backoff, download/install/relaunch prompts |
| `src-tauri/src/backup.rs` (`cargo test`, inline `#[cfg(test)] mod tests`) | Backup filename validation, disk write/list/read and prune-threshold logic |

### Context Test Pattern

Context integration tests must gate on `loading` before running mutations — the async `loadData()` call can overwrite state set before it completes:

```tsx
const { result } = renderHook(() => useTimeTracking(), { wrapper });
await waitFor(() => expect(result.current.loading).toBe(false));
// now safe to call mutations
```

### Component Test Mocking Pattern

For components that use `useTimeTracking`, `useLongPress`, or dialogs:

```tsx
vi.mock("@/hooks/useTimeTracking", () => ({
  useTimeTracking: () => ({ projects: [], categories: [] })
}));
vi.mock("@/hooks/useLongPress", () => ({ useLongPress: () => ({}) }));
```

## Investigation Discipline

- When a query returns unexpected results (e.g., $0, empty rows), check BOTH semantic mappings AND data shape constraints (column truncation, row limits, type coercion) before declaring a fix complete.

## Git Workflow

Always create feature branches for changes instead of committing directly to main. Never commit directly to main unless explicitly told to.

## Quality Checks

After implementing changes, run lint and tests before considering a task complete. Fix any failures before reporting success.

---

## Technology Stack

| Layer        | Technology                                                                                                                         |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------------- |
| UI Framework | React 19 + TypeScript 6.0                                                                                                          |
| Build        | Vite 8 + SWC                                                                                                                       |
| Routing      | React Router 6                                                                                                                     |
| Styling      | Tailwind CSS 4 + Radix UI (behavior) + our components; `cn()` uses tailwind-merge 3 (needed for `w-(--var)`)                                       |
| Icons        | Radix Icons (primary), Lucide (fallback)                                                                                           |
| Forms        | React Hook Form + Zod                                                                                                              |
| Backend      | Supabase (optional) or localStorage                                                                                                |
| PWA          | Vite PWA Plugin + Workbox                                                                                                          |
| Testing      | Vitest + React Testing Library + Playwright                                                                                        |

---

## Critical Code Style — NON-NEGOTIABLE

⚠️ **These are hard project requirements enforced by the linter. Violating them causes build failures.**

- **PNPM**: Use `pnpm` for package management — never `npm` or `yarn`
- **Pinned dependencies, 30-day release age**: every direct dependency in `package.json` is an exact version (no `^`/`~`), and `saveExact: true` in `pnpm-workspace.yaml` keeps `pnpm add` pinning, so `pnpm update` leaves direct dependencies alone. `minimumReleaseAge: 43200` (30 days, in minutes) also makes pnpm refuse to resolve any release younger than that, direct or transitive, including during `pnpm update` and `pnpm add`. Bump one on purpose with `pnpm add <pkg>@<version>` and commit the lockfile. There is no exclusion list; do not add one just to get an install through. `pnpm update` can still move transitive dependencies in the lockfile (to releases at least 30 days old), and `pnpm update --latest` rewrites the pins, so review any lockfile diff before committing
- **Indentation**: Spaces (not tabs), width = 2
- **Quotes**: Always double quotes (`""`) — never single quotes (`''`)
- **Imports**: Always use `@/` alias — never relative paths like `../../`
- **Colors**: Use the theme tokens defined in `src/index.css` (`bg-primary`, `bg-muted`, `text-muted-foreground`, `text-chart-2`). There are no numbered color scales: Radix steps like `bg-blue-9` generate no CSS, so the color silently disappears, and Tailwind palette colors like `bg-blue-500` are off theme. `pnpm check:design-tokens` rejects both.
- **Components**: Radix for behavior, our components for appearance. Use the components in `src/components/ui` for anything interactive (focus, keyboard, dismissal, ARIA), and never rebuild that behavior on raw HTML. Appearance is ours and does not have to look like stock shadcn/ui
- **Hand-authored CSS**: Don't restyle it, or convert it to utilities, unless asked. Ask before editing anything in `src/components/ui`

```typescript
// ✅ CORRECT
export const MyComponent = () => {
  return <div className="bg-primary text-primary-foreground">Hello</div>;
};

// ❌ WRONG — spaces, single quotes, Tailwind palette color (use a theme token instead)
export const MyComponent = () => {
  return <div className='bg-blue-500'>Hello</div>;
};
```

---

## Mobile & Dialog Conventions

- **Dialogs are full screen on phones.** Every `DialogContent`/`AlertDialogContent` fills the screen below `md` and is a centered modal from `md` up (`ui/full-screen-panel.tsx`); put desktop sizing on `md:`-prefixed classes, and pass `fullScreenOnMobile={false}` only to opt out.
- **Forms are dialogs, never Sheets.** Build create/edit forms on `FormDialog` (modal + `noValidate` `<form>` + pinned Cancel/submit + `isSubmitting` + optional `secondaryAction`). Do not write your own footer; for react-hook-form pass `onSubmit={form.handleSubmit(fn)}`. `ui/sheet.tsx` is only for the Dashboard's to-do list.
- **Taps must not lose their target.** Never let an error message or other content appear between press and release of a submit button; `FormDialog` prevents `mousedown` on its buttons so blur validation cannot shift the layout. Keep the submit button enabled and show errors (do not disable it to block validation).
- **One `<main>`.** `ui/sidebar`'s `SidebarInset` is the page's main landmark, so `#main-content` in `App.tsx` is a plain `div`. Give every page a `PageLayout` `title`: it is the page's only `<h1>`.
- **Touch targets key off the input device.** Use `@media (pointer: coarse)` (CSS) or the `pointer-coarse:` variant (Tailwind), never a viewport max-width, for 44px minimums. `public/pwa.css` is unlayered and beats Tailwind utilities, so size textareas with `rows`, not `min-h-*`.
- **Keep `Suspense` around the pages only** (`App.tsx`). Around the whole shell, the memoized `MobileNav` can miss a context change that lands in the same render as a page still being fetched.
- **Header actions must be memoized.** `PageLayout` puts `actions` in the app header, which re-renders the page; a new element on every render loops forever.
- **Icon-only on small screens still needs a name.** Use `<span className="sr-only sm:not-sr-only">Label</span>`, never `hidden sm:block`.
- **Safe areas and the bottom nav.** Fixed or overlay UI pads with `env(safe-area-inset-*)` and sits above `MobileNav` with `bottom-[calc(var(--mobile-nav-clearance)+env(safe-area-inset-bottom,0px))]`, which grows when the running task shows.
- **Menus and safe areas.** The shared menu, popover, and select content use `useSafeAreaPadding` for `collisionPadding`, since Radix ignores safe areas. Pass `collisionPadding` to change the gap; the covered edge is added to it. Safari can't identify a device such as the iPhone Duo, so always use the insets.
- **Class merging.** `cn()` depends on tailwind-merge v3; with v2 a later `w-(--var)` silently failed to replace an earlier width.

---

## Key Files

| File                                          | Purpose                                                                            |
| --------------------------------------------- | ---------------------------------------------------------------------------------- |
| `src/contexts/TimeTrackingContext.tsx`        | Main application state and logic (1200+ lines)                                     |
| `src/services/dataService.ts`                 | Data persistence factory — returns `LocalStorageService`, `SupabaseService`, or `SqlApiService` |
| `src/services/supabaseService.ts`             | Supabase data persistence implementation (1100+ lines)                             |
| `src/services/localStorageService/`           | localStorage data persistence implementation (split into per-entity modules)       |
| `src/services/sqlApiService.ts`               | `DataService` implementation that talks to the self-hosted `server/` REST API over `fetch` |
| `server/`                                     | Optional self-hosted SQL backend (Express + Knex, Postgres/MySQL) — see `docs/SQL_BACKEND.md` |
| `self-host/`                                  | Docker setup for running the app with its own Supabase (Postgres, Auth, REST) on a Mac behind Tailscale: `compose.yaml`, `manage.sh`, and `db/apply-schema.sh`, which replays `supabase/schema.sql` and new files in `supabase/migrations/`. A migration that repeats something in `schema.sql` must be safe to run twice. See `docs/SELF_HOSTING.md` |
| `src/contexts/AuthContext.tsx`                | Authentication state management                                                    |
| `src/lib/supabase.ts`                         | Supabase client configuration and caching; builds an inert placeholder client and exports `isSupabaseConfigured` when env vars are missing (local-storage-only mode) |
| `src/config/categories.ts`                    | Default category definitions, in colors from `entityColors.ts`                      |
| `src/config/projects.ts`                      | Default project definitions                                                        |
| `src/components/settings/` | The Settings page's parts. `ProjectsTab` lists projects under their client (clients have no page of their own), `CategoriesTab`, `PreferencesTab` (`ReportAuthorFields` saves on leaving both fields), and `DataTab` (`DownloadTime`, `ImportTime`). `SettingsLine` is one setting, `SettingsMenu` a More menu whose `blocked` items say why, `SettingsConfirm` the confirmation that returns focus |
| `src/pages/Settings.tsx` | `/settings?tab=projects\|categories\|preferences\|data`; hosts the project and category dialogs. `/projectlist`, `/clients`, and `/categories` redirect here |
| `src/components/PageTabs.tsx` | Tabs above a page's sheet, shared by Settings and the Weekly Report; styled in `tasks.css` (`page-bar`, `page-tabs`) |
| `src/utils/settingsUtils.ts` | `groupProjectsByClient`, `getDownloadSpan` (local time, last day included), `getInvoiceClients`, `getSafeUrl` |
| `src/styles/settings.css` | The look of the Settings page. Layout follows the sheet's width (container queries). The sheet, lines, and tabs come from `tasks.css` |
| `src/hooks/useSignOut.ts` | Saves unsaved changes, then signs out; shared by `UserMenu` and Settings |
| `src/components/ClientDialog.tsx`             | Add/edit client form (react-hook-form + zod, address and contact) in a `FormDialog`; handles both modes via `mode` prop |
| `src/components/ProjectDialog.tsx`            | Add/edit project form (react-hook-form + zod, inline "add client") in a `FormDialog`; handles both modes via `mode` prop |
| `src/components/CategoryDialog.tsx`           | Add/edit category form (react-hook-form + zod) in a `FormDialog`; handles both modes via `mode` prop |
| `src/components/entity-form/` | Parts shared by the project, client, and category forms: `NameField` (written on a line beside its mark), `TextField`, `BillingField`, `ColorField`, `FieldError`, `showNotSavedToast`. These forms validate on submit, not on blur, so an error can't move a button being pressed |
| `src/styles/entity-form.css` | The look of those forms and of `FormDialog`'s `titleBar` (fields scroll, title and buttons stay). Tokens at the top |
| `src/utils/entityColors.ts`, `src/components/EntityMark.tsx` | The ten named colors (3:1 or better on the page, tested) and the marks drawn with them. Colors saved earlier are kept and show as Custom |
| `src/components/InitiativeDialog.tsx`         | Add/edit/delete form for a planning `Initiative` (react-hook-form + zod) in a `FormDialog`: required Project (preset by `projectId`, disabled when editing), with Delete as the shell's `secondaryAction`; deadline pickers pre-fill with today / the current year; optional `startDate` (supersedes the creation-date floor on the deadline) plus a deadline that is a specific date or a calendar quarter |
| `src/components/InitiativeTimeline.tsx`       | Every project's initiatives (`groups`) against the same months, "Today" line; the chart is `aria-hidden` and each row says it in words. Bars fill to the share done and run from `startDate` (else `createdAt`) to the deadline |
| `src/utils/initiativeUtils.ts`                | `resolveInitiativeDeadline`/`resolveInitiativeStart`/`parseLocalDate` — date-vs-quarter deadline and start-date resolution without the UTC-midnight day-shift bug; `isDeadlineBeforeStart` backs the form's start-vs-deadline validation; `toLocalDateString` formats the local day for date-input defaults |
| `src/utils/progressUtils.ts`                  | Initiative rollups for the Initiatives page (table and timeline rows): `buildSessionIndex` (archived + open-day timed tasks by id), `getPlannedTaskSessions` (archive first, stored `timeEntries` as fallback), `getRangeWindow`, `getLinkedTasks`, `resolveTaskInitiative`, `getSuggestedInitiativeTasks` (link suggestions only), `getInitiativeRisk`, `getInitiativeProgress`, `getProgressSummary` |
| `src/hooks/useInitiativeProgress.ts`          | Memoized rows + summary from context data only (no reads); optional `projectId` scope |
| `src/pages/Initiatives.tsx`                   | `/initiatives` (replaces the per-project Planning page): header **New initiative**, range + project filters, List/Timeline switch (`?project=&view=timeline` in the URL; the list is still `table` in code), figures, Unplanned time by project; rows open `InitiativeDetailDialog`, whose Edit opens `InitiativeDialog` |
| `src/components/InitiativeList.tsx`           | The list view: columns when there is room, stacked when not (container query). Headings are drawn only, so each value names itself for screen readers |
| `src/components/InitiativeTrail.tsx`, `src/utils/initiativeTrail.ts` | Task progress as a trail to a flag; pure geometry in the util. Decorative, keep the counts beside it. `MAX_TRAIL_STOPS` (12) is where stops give way to one marker |
| `src/styles/initiatives.css`                  | The look of the Initiatives page. The sheet, hand-drawn rules, and switch come from `tasks.css` |
| `src/components/PlanningRedirect.tsx`         | Redirects the old `/projects/:id/planning` route to `/initiatives?view=timeline&project=:id` |
| `src/components/InitiativeDetailDialog.tsx`   | Initiative panel (Initiatives page): goal, risk, trail, hours for all time, this week, and last week, linked tasks with Unlink, **Link** (opens a list, suggested first), Add task (preset `defaultInitiativeId`), optional Edit |
| `supabase/migrations/20261222_planned_task_initiative.sql` | Nullable `planned_tasks.initiative_id` + index |
| `src/services/localStorageService/clients.ts` | Client persistence module for guest mode (versioned localStorage blob)             |
| `supabase/migrations/20260530_clients.sql`    | `clients` table + RLS + one-time backfill from distinct project clients            |
| `src/components/OlderDays.tsx` | "Showing the last 14 days" with a Load older days button; nothing once every day is loaded |
| `src/components/AppSidebar.tsx`               | Navigation from `md` up, built in the `ui/sidebar` panel (collapse, Cmd/Ctrl+B): search, pages, running task, Settings, Support, `SyncStatus`, `UserMenu`. Returns nothing on phones |
| `src/components/navigation/`                  | Shared by the sidebar and phone nav: `navItems.ts` (page list, edit it to add or move a page), `NavRow.tsx` (`NavLinkRow`, `NavButton`, and `RailTooltip`, which must stay closed unless the sidebar is collapsed, since an open tooltip takes the first Escape), `RunningTaskLink.tsx` (holds its own clock) |
| `src/styles/navigation.css`                   | The look of the sidebar, tab bar, More panel, running task, and page title. Tokens at the top, including `--mobile-nav-clearance` |
| `src/components/SyncStatus.tsx`               | Save status row (saved/saving/unsaved, press to save; guest mode is plain text). Reads context itself |
| `src/contexts/PageTitleContext.tsx`           | `PageTitleProvider` — holds title, badge, description, actions state for the page header     |
| `src/contexts/page-title-context.ts`          | Context object + default value + `PageTitleContextType` interface                  |
| `src/hooks/usePageTitle.ts`                   | `usePageTitle()` hook — consumed by `PageLayout` (write) and the page header in `App.tsx` (read) |
| `public/pwa.css`                              | Unlayered global CSS loaded from `index.html`: safe-area insets, nav clearance, 44px touch-target minimums under `(pointer: coarse)`, iOS input-zoom fix, reduced-motion-safe smooth scroll. Unlayered, so it beats Tailwind utilities |
| `src/components/MobileNav.tsx`                | Phone tab bar (`md:hidden`) with a More panel (Radix popover anchored to the bar, so the tabs still work while it is open). The running task sits above the tabs except on the Dashboard and on very short screens. Actions in More that open a dialog go through `closeMoreThen` so focus can return to the More button |
| `src/components/PageLayout.tsx`               | Thin page wrapper — delegates title/badge/description/actions to `PageTitleContext` via `usePageTitle` |
| `src/components/BackdatedEntryDialog.tsx`     | Add past day: the Archive editor's fields (`ArchiveDayFields`, `ArchiveTaskFields`) under a title bar, for a day that isn't saved yet. Its rules are in `src/utils/pastDayDraft.ts`; saves with one `addBackdatedDay` |
| `src/hooks/useLongPress.ts`                   | 500 ms hold detector for context menu trigger on touch                             |
| `src/hooks/useVisualViewport.ts`              | Visible-area `{ top, height }` from `window.visualViewport` (shrinks when the iOS on-screen keyboard opens, unlike `dvh`); consumed by `useFullScreenPanel` |
| `src/components/ui/full-screen-panel.tsx`     | Shared mobile full-screen dialog logic: panel/footer class constants, `FullScreenContext`, and `useFullScreenPanel` (full screen below `md`, sized to the visible area). Every `DialogContent` and `AlertDialogContent` uses it by default, so all dialogs are full screen on phones and the usual centered modal from `md` up; `fullScreenOnMobile={false}` opts out. Use `md:` prefixes for desktop sizing classes on dialogs. `DialogFooter`/`AlertDialogFooter` pin to the bottom of the screen inside a full-screen panel, buttons in one wrapping row. `revealField` keeps the focused field clear of that footer on height changes and focus moves; never add a height transition to the panel |
| `src/hooks/useHorizontalSwipe.ts`             | Touch handlers reporting a deliberate horizontal swipe (60px, mostly horizontal, ignores screen-edge and portaled-child touches); drives swipe between `KanbanBoard`'s mobile status tabs |
| `src/components/ui/responsive-select.tsx`     | `ResponsiveSelect` — branches on `useIsMobile()` to render a native `<select>` on mobile (OS picker) vs the Radix `Select` on desktop; flat `options` array API shared by `NewTaskForm`, `ProjectDialog`, `BackdatedEntryDialog`, `PlannedTaskDialog`, `ArchiveTaskFields`, `ArchiveControls`, `KanbanBoardControls` |
| `src/components/FormDialog.tsx`               | Shell shared by every create/edit form (`NewTaskForm`, `PlannedTaskDialog`, `ProjectDialog`, `ClientDialog`, `CategoryDialog`, `InitiativeDialog`): modal `Dialog` (full screen on phones) around a `noValidate` `<form>` that fills the panel, with Cancel + submit pinned to the bottom, an `isSubmitting` state, an optional `secondaryAction` (e.g. Delete), an optional `titleBar` (plus `wide` for two columns), and `mousedown` prevented on both buttons so pressing them can't blur-validate and shift the layout under the click. Use it for new forms; `ui/sheet.tsx` is only for the Dashboard's to-do list |
| `src/components/TaskFormFields.tsx`           | Fields shared by every task form: title on a line (inline error), description, category, project. `besideProject` (initiative) and `besideCategory` (status) pair up with them. `NO_SELECTION` (`"none"`) is the select sentinel |
| `src/components/MarkdownField.tsx`            | Label, Preview/Edit link, and textarea. Use it for every field that takes Markdown |
| `src/hooks/useNextFocus.ts`                   | Where focus goes after a button removes itself or its row |
| `src/components/TaskTrackingPanel.tsx`, `src/styles/todo.css` | The Dashboard's to-do panel and its look. Lists in dialogs use `data-slot="ruled-list"` / `"ruled-row"` for the hand-drawn lines (`tasks.css`) |
| `src/hooks/useTaskTitleField.ts`              | Required-title state: error after blur or a failed submit (never while typing); a failed submit focuses the field |
| `src/components/today/`                       | The Dashboard's open day as one card. `TodayCard` puts the running task on `RunningTaskCover` (contour map from `TrailMap`) and lists the rest as `LogEntry` rows, newest first; `TaskActions` wraps both with the edit/delete buttons (one More menu on phones), context menu, long press, and dialogs. Replaced `TaskItem.tsx` |
| `src/styles/primitives.css`                   | The look of Button (radius, offset shadow on the default variant), Card (quiet when nested in a card or dialog), and Dialog/AlertDialog (frame, shadow, overlay; none when full screen). Tokens at the top. Change appearance here, not with classes in `src/components/ui` |
| `src/styles/form-dialog.css`                  | Start new task's map cover, the New task / From your board switch, the board task list, and the written-on title. `FormDialog`'s `cover` prop turns it on (`data-cover`); the cover shrinks when the panel is short (keyboard open) |
| `src/styles/markdown.css` | The look of `MarkdownDisplay` (descriptions, notes, previews, reports): list markers, spacing, checklists, links. `@tailwindcss/typography` isn't loaded, so `prose-*` classes generate no CSS; don't use them |
| `src/components/BoardTaskPicker.tsx`          | Radio list of open board tasks in Start new task |
| `src/styles/today.css`                        | All of the day card's styling: component tokens at the top, parts selected by `data-slot`, in the `components` layer. Layout follows the card's width (container query), not the window's. Keep cover text inside `--cover-clear` so it stays off the lighter bands (4.5:1) |
| `src/utils/trailMap.ts`                       | Pure geometry for the map: contour bands, the trail, and one stop per task by start time (`placeTrailStops`) |
| `src/styles/tasks.css`                        | The look of the Tasks page: the ruled sheet (board and table), status signs, Board/Table switch, bulk bar. Tokens at the top. The board has four columns or two by the sheet's width, and the table moves Category under the title when narrow (container queries) |
| `src/components/PlannedTaskActions.tsx`       | Wraps a board task's layout (card or table row) with the More menu, the same menu on right-click or long press, the quick Start/Resume action, `isRunning`, and the edit/delete dialogs. Dialogs opened from a menu wait for `onCloseAutoFocus` so focus can return to the More button |
| `src/components/ReturnFocus.tsx`              | Gives focus back to the opener when a dialog without a Radix trigger closes (Radix doesn't), or to the first dialog's opener when one hands over to another. Already in `FormDialog`, `DeleteConfirmationDialog`, and `CommandPalette`; put it inside the content of any other dialog opened from state |
| `src/components/StatusSign.tsx`               | Status icon with its own shape per status (decorative, keep the words beside it) |
| `src/hooks/useLongPressMenu.ts`               | Long press opens the element's context menu at the pressed point; shared by `today/TaskActions` and `PlannedTaskActions` |
| `src/components/today/StartDayCard.tsx`, `BoardTasks.tsx`, `DayDoneCover.tsx` | The Dashboard before a day starts (one press at the time shown), the open board tasks on it and on an empty started day (`startDayAndPullPlannedTask` handles both), and the ended day's cover on `TodayCard`. `TrailMap`'s `end` prop says where the trail stands. Task Board cards and the Tasks page header can also start the day |
| `src/hooks/useTaskBoardView.ts`               | Kanban board sort (oldest/newest/title; legacy saved `priority` maps to oldest), filter (project/client/category), completed-task range (`doneRange`: hide/7d/30d/all, default 30d — hides old Done tasks by `updatedAt`, never counts as an active filter), card badges left off (`hiddenBadges`, stored as the hidden ones so new badges default to shown), and mobile active status tab state; `KanbanBoard` resets saved filters that no longer match any task once data loads; persisted to `localStorage` (`timetracker_task_board_view`) only, never synced to Supabase. Consumed by `KanbanBoard.tsx`/`KanbanBoardControls.tsx` |
| `src/components/KanbanBoardControls.tsx`      | Tasks page bar, one row: Filter popover (five filters, active count, Clear all), removable chips from `md` up only, Display popover (sort, plus grouping and Show on cards badge checkboxes on the board; labelled Sort in the table view), Board/Table switch |
| `src/components/TaskTable.tsx`                | Tasks page table view (`viewMode: "table"` in `useTaskBoardView`): every status in one list with multi-select; a stacked list on phones. Selection is always intersected with the listed tasks, so filtered-out tasks are never edited |
| `src/components/BulkEditTasksDialog.tsx`      | Changes project/client/status/category on several board tasks through `updatePlannedTasks` (one batched save, returns the previous tasks for Undo) |
| `src/components/archive/` | The Archive page's parts. `ArchiveDay` is a day's line that opens to its notes, tasks, and actions; `FoldedText` folds its long notes and descriptions (more than 5 lines) to 3; `ArchiveControls` picks dates and filters; `ArchiveEditor` edits a whole day with one Save day (a single `updateArchivedDay`), with `ArchiveDayFields` and an `ArchiveTaskFields` per task, both shared with Add past day. Mount the editor anew for each day: it reads `day` only when it opens |
| `src/utils/archiveDraft.ts` | What the day editor holds while editing (`DayDraft`), and the pure functions around it: `getChangeCount`, `getTaskChanges`, `getDraftErrors`, and `buildDayUpdate`, which turns the draft into one update. Fields that weren't changed keep their exact saved value |
| `src/utils/archiveUtils.ts` | Archive months, date ranges, weeks (`groupByWeek`), and the day strip's blocks |
| `src/styles/archive.css` | The look of the Archive page and its editor. The sheet and lines come from `tasks.css` |
| `src/pages/Report.tsx`, `src/components/report/` | `/report`: `WeekCover` (week, menu, ridge) over `WeekReports` (kinds as tabs in the bar above the sheet, project, notes, writing, Undo; mount it anew per week), which shows `WrittenReport` once there is one |
| `src/utils/reportWeeks.ts` | `REPORT_KINDS` (names for each `ReportTone`), neighbor weeks, custom dates (`getRangeWeek`), `getReportKey`, work hours, ridge stops, `splitReportHours`. Pure ridge geometry is in `src/utils/weekRidge.ts` |
| `src/styles/report.css` | The look of the Weekly Report page. Layout follows the sheet's width (container queries). The sheet comes from `tasks.css` |
| `src/services/localStorageService/recovery.ts` | Lists/previews/restores (a new kind of data must be added here and to both snapshots in `TimeTrackingContext`) localStorage schema-mismatch backup keys and desktop (Tauri) disk-backup snapshots; the read side of the write-only backup safety nets |
| `src/hooks/useDataRecovery.ts`                | Unifies browser (`recovery.ts`) and desktop (`useElectronBackup`'s `listDiskBackups`/`readDiskBackup`, Tauri-backed) backup sources behind one list/preview/restore API |
| `src/components/DataRecoveryDialog.tsx`       | Settings → Your data → "Restore a backup" (guest mode only): lists backups, previews entity-count diffs against current state, restores and reloads |
| `src/hooks/useKeyboardShortcuts.ts`           | Global web/PWA `keydown` listener: `N` new task (plain key — `Cmd/Ctrl+N` is unpreventable in a regular browser tab), `Cmd/Ctrl+S` save, `Cmd/Ctrl+K` command palette, `?` shortcuts help; ignores typing targets except save/palette |
| `src/hooks/useElectronMenuActions.ts`         | `menu:action` event listener (bridged from the Rust-built native menu by `tauriElectronApiShim.ts`; hook keeps its historical `Electron` name — see "Tauri Desktop Build" below); `new-task`/`export`/`settings` use the navigate+pending-action pattern, `save`/`command-palette`/`shortcuts-help` call their callback directly (no page to mount into) |
| `src/components/SignOutDialog.tsx`            | Sign-out confirmation: removes data from the device unless "Keep a copy of my time on this device" is checked (off each time). `useSignOut` first saves unsaved changes with `forceSyncToDatabase`, and offers "Sign out anyway" if that fails. Passes `keepLocalCopy` to `AuthContext.signOut`, which `TimeTrackingContext` reads via `shouldKeepLocalCopy()` on the logout transition |
| `src/services/localStorageService/clearLocalData.ts` | `clearSavedReports()` removes all `ttp_report_*` entries on every Supabase `SIGNED_OUT` event (`AuthContext`), and `getReportClears()` lets `useReportStorage` refuse late saves from a page opened before it; `clearLocalAppData()` removes entity blobs, their `_v<n>_backup_` copies and `ttp_report_*` summaries (keeps UI prefs); `clearSupabaseResponseCache()` deletes the legacy `supabase-api-cache` service-worker cache |
| `public/_headers`                             | Cloudflare Pages security headers for the web build (CSP with `frame-ancestors`, HSTS, `nosniff`, `Referrer-Policy`, `Permissions-Policy`, COOP). Keep its CSP in sync with the meta CSP in `index.html` |
| `src/components/CommandPalette.tsx`           | `Cmd/Ctrl+K` dialog (shadcn `Command`/`cmdk`) listing New Task/Save actions and page navigation destinations |
| `src/components/KeyboardShortcutsDialog.tsx`  | `?` help dialog listing all shortcuts via the `Kbd`/`KbdGroup` components |
| `src/components/ui/kbd.tsx`                   | shadcn `Kbd`/`KbdGroup` components — key-cap styling used by the command palette and shortcuts help dialog |
| `src/lib/platform.ts`                         | `isMac`/`modKey` — platform-appropriate shortcut glyph (`⌘` vs `Ctrl`) for the UI above; `isIOS` — distinguishes iPadOS (which spoofs a "Macintosh" user agent since iPadOS 13, detected via touch-point count) from a real Mac, used to gate desktop-only Tauri behavior (native menu, self-hosted updater) |
| `src-tauri/src/menu.rs`                       | Builds the native app menu; `File` has New Task/Save Changes/Print accelerators (`print` calls `window.print()` in the shim, not in the hook), `View` has the Command Palette accelerator, `Help` has a Keyboard Shortcuts entry — all dispatched as a `menu:action` event picked up by `tauriElectronApiShim.ts`. Desktop-only (`#[cfg(desktop)]`) — no menu bar concept on iOS |

---

## Time Tracking Invariants

- **Tracked time is never negative.** Compute durations with `elapsedMs(start, end)` from `@/utils/timeUtil` (zero-floored), never a bare `end.getTime() - start.getTime()`. Rounding one end of a span to 15 minutes can push it before the other.
- An ended day's end is its last task's end (`postDay`), so edits made on Day complete count. It isn't stored separately.
- `endDay` clamps its rounded end time to the latest of the day start, the running task's start, and the latest recorded task end.
- To change a task's details and times together, pass the details to `adjustTaskTime` as `updates`. `updateTask` right before it is undone, since both start from the same `tasks`.
- `adjustTaskTime` collapses an end-before-start edit to a zero-length task; calculation and format helpers ignore or zero any negative value already in storage.
- The Archive day editor rejects an end before the start (`getDraftErrors`, `END_BEFORE_START_MESSAGE`). It compares dates, not "HH:MM", so a day that already ran past midnight is fine. Equal times are allowed, since rounding can collapse a short task to zero length.
- Show durations with `formatDuration` from `@/utils/timeUtil` ("1h 27m", whole minutes, rounded down, never seconds). Don't add another formatter; `formatDurationLong` is for text read as a sentence.

## Focus Timer

- It runs beside the task timer and never changes it: a break is not a pause, and nothing about it is stored with tasks. Keep it out of `TimeTrackingContext` and out of Supabase.
- `src/utils/focusTimer.ts` has the rules (pure). Everything is worked out from the stored `endsAt`, never by counting ticks, so a suspended or reloaded window catches up.
- Settings and the session are in localStorage (`timetracker_focus_settings`, `timetracker_focus_session`), read through `useFocusTimer`. The exported `beginFocus`, `beginBreak`, and `stopFocusTimer` read storage when called, so a button on an old notice is safe.
- Only `FocusTimerNotifier` (mounted once in `App.tsx`) moves a session on when time runs out, gives notices, and stops it when no day is open.
- `showSystemNotification` (`src/lib/systemNotifications.ts`) is for computers only: phones throw on `new Notification()`.
- `FocusControl` sits on `RunningTaskCover`, `FocusTimerLine` in Settings → Preferences; both are styled in `src/styles/focus.css`.

## Saving the Open Day

- Save the open day only through `saveDay` in `TimeTrackingContext`, never `dataService.saveCurrentDay` directly (`restoreArchivedDay` and `postDay` handle their own failures). It resolves to `false` when the day didn't reach storage, marks it unsaved, writes the device copy, and says so once.
- `loadedServiceRef` is the service whose data is in memory. Until it matches the current service (loading, or `loadFailed`), nothing may be saved: memory holds an empty day, and saving it deletes the account's tasks. Pages aren't shown then; `App.tsx` renders `LoadFailed` instead.
- `saveCurrentDay` deletes server tasks missing from the list it gets, so whatever a load uploads from the device must also be shown (`showDay`).

## Sending Only What Changed

- `SupabaseService` keeps a `SavedRows` per table (`src/services/savedRows.ts`) of the row objects it loaded or stored, and list saves send only the others. Rows are compared by identity: never change state in place, and never copy a loaded row without changing it, or it counts as edited and can overwrite newer work. The localStorage and SQL backends still replace whole lists, so always pass the full list.
- `updateArchivedDay(id, updates, updatedDay)`: `updatedDay` must be the object the context keeps.
- The open day is compared with `savedCurrentDay`. Only changed or missing tasks are sent, and a server task this device never had is left alone. Archiving or deleting a day resets it, so everything is sent again.
- `hasUnsavedChanges` is the open day's flag (set by `saveDay`) or everything else's (`setHasUnsavedChanges`). Save single rows with `saveInBackground`, which sets the latter on failure.

## Loading the Archive

- `loadData` sends its reads together (`Promise.all`). Don't await them one by one again: that made opening the app take 4 to 6 seconds. `getCachedUser` reads the saved session, so it costs no request.
- Signed in, only the last 14 days load (`getRecentArchivedDays`, `ARCHIVE_WINDOW_DAYS`). `archiveSince` is the start of what is loaded, or null once every day is. `loadFullArchive()` reads the rest once and resolves to null if that failed.
- Await `loadFullArchive()` before anything that must see or change every day (renames, CSV import, downloads), and stop if it returns null. Show `OlderDays` wherever totals or lists would otherwise look complete.
- Only backends whose saves accept part of the archive may have `getRecentArchivedDays`. The localStorage and SQL backends replace the whole list, so a partial one would delete the rest.
- Recent tasks are read by `day_record_id`, never by start time: saving a day deletes the tasks missing from it.

## Cross-Device Current Day

- When the server has the same day and nothing here is unsaved, `reconcileCurrentDay` shows the server's version, so tasks added on another device appear.
- Task ids survive archiving: `saveArchivedDays` upserts the same `tasks` rows with `is_current = false`. So `SupabaseService.saveCurrentDay` first reads its rows with `.or(is_current.eq.true,id.in.(...))` (replacing the old current-ids read, so no extra call) and throws `CurrentDayArchivedError` before writing anything if any incoming task is archived. Never bypass this: re-saving an archived task as current is how a later Discard used to delete archived work.
- `reconcileCurrentDay` (signed-in only) compares the local open day with the server's by `dayStartTime`. On a mismatch it adopts the server's day only if the local day has no tasks or its tasks are archived; otherwise it keeps the local day. It runs before the Unfinished Work Day prompt opens (`isDayStale` waits for it), on returning to the app with a day open (throttled to 30s), before `discardDay`, and when a save hits `CurrentDayArchivedError`.
- `postDay`, `discardDay`, and adopted server days overwrite the signed-in localStorage crash copy, since signed-in loads upload that copy when it has more tasks than the server.
- The full guest migration (`migrateFromLocalStorage`) runs once per sign-in: `localStorageService/guestMigration.ts` stores the migrated user id under `timetracker_guest_migrated_user`, cleared on any guest-mode load and on restoring a local backup. Other signed-in loads call `recoverLocalCurrentDay(serverDay)` with the day `loadData` already read (no extra reads); it goes through `migrateLocalCurrentDay`, so the archived-day guard still applies.
- `updateArchivedDay` deletes tasks missing from the list it gets, so always send the day's full task list, as `buildDayUpdate` does. `ArchiveEditor` closes after a save, so it never edits an old copy. Pass `notes: ""` (not `undefined`) to clear notes.
- `restoreArchivedDay` calls `deleteArchivedDay` before `saveCurrentDay`, and puts the day back in the archive if the save fails.

## Initiative Progress (Planning ↔ Task board)

- `PlannedTask.initiativeId` (optional) links a board task to one `Initiative` of the same project. Stored in localStorage, Supabase `planned_tasks.initiative_id` (nullable text, no FK; `20261222_planned_task_initiative.sql`), and the SQL backend (added on startup via `hasColumn`). Planned tasks store `project` as a **name**, initiatives store `projectId`.
- `SupabaseService.upsertPlannedTaskRows` retries once without `initiative_id` when PostgREST reports the column missing (`isMissingColumnError`, `PGRST204`/`42703`) and then omits it for the session, so an unmigrated database keeps syncing. Always send `null` (never omit) to clear a link, since upsert merges.
- Always resolve links with `resolveTaskInitiative`: a link to an initiative that no longer exists reads as unlinked (it can be deleted on another device). `clearInitiativeLinks` unlinks in one batched `upsertPlannedTasks` on initiative delete and project cascade; `restoreDeletedInitiative` re-links those tasks (ids kept in `clearedInitiativeLinksRef`).
- Save a subset of board tasks with `upsertPlannedTasks`, never `savePlannedTasks`: in guest mode and the SQL backend the latter replaces the whole list, so a partial list deletes the rest.
- `PlannedTask.client` normally follows the project, but a bulk edit can set it on its own. `PlannedTaskDialog` therefore only re-derives it when the project changes.
- Counting uses explicit links only (`getLinkedTasks`). `getSuggestedInitiativeTasks` (same project + session or creation inside the initiative span) only orders "Link existing tasks" suggestions in `InitiativeDetailDialog`.
- Hours always come from the timed `Task` in `archivedDays`/`tasks` by `timeEntries[].taskId` (`buildSessionIndex`); the stored entry duration is a fallback (`timeEntries[].date` is a UTC day). `updateArchivedDay` calls `syncPlannedTaskTimeFromTasks` so stored entries and `timeSpent` follow archive edits.
- Full Report: `getWeekInitiatives(week, plannedTasks, initiatives, projects)` maps the week's timed tasks to initiatives and is passed as `FullReportOptions.initiatives`; it adds a prompt section and a local "Time by initiative" Markdown section.
- The Initiatives page (list, timeline) and the detail panel read context state only: no new Supabase calls.
- `InitiativeStatus` is `not_started | in_progress | on_hold | blocked | done | cancelled` (plain text in every backend, no constraint). `isClosedInitiativeStatus` (Done/Cancelled) drives "active" counts, days-left text, and which initiatives the task form offers; `getInitiativeRisk` also skips On hold.
- Timeline timeframes: `getTimelineWindow(timeframe, initiatives)` (whole months; `six_months` is the original default) feeds `InitiativeTimeline`'s `timelineWindow`; `overlapsTimelineWindow` decides which initiatives the Initiatives page draws. `getWeeklyHours(linkedTasks, index)` backs the panel's This week and Last week.
- Task board `groupBy: "initiative"` (in `useTaskBoardView`, localStorage only) passes `groups` to `KanbanColumn`; grouping is by `resolveTaskInitiative`, so dangling links land in "No initiative".
- `InitiativeDialog` has a required Project field (`projectId` prop only presets it in add mode); it is disabled in edit mode because linked board tasks belong to the initiative's project.

## Weekly Report

- Reports and notes are cleared on every sign-out, whatever is chosen in the dialog.
- Reports are localStorage only: `ttp_report_<key>_<tone>`, where `getReportKey` gives the week's Sunday (`2026-12-13`), or `<from>_to_<to>` for custom dates, plus `_<project>`. Don't change these keys without moving what is stored; `adoptOldRangeReports` does that for old custom-date reports.
- Parse picked dates with `parseLocalDate` (see `getRangeWeek`), never `new Date("YYYY-MM-DD")`, which is UTC and lands a day early in the Americas.
- `useReportSummary().write` returns the text and saves nothing, so a failed write leaves the saved report alone. `WeekReports` keeps the replaced version for Undo until the week changes.
- A week opens on the kind and project it last showed, else on a report that is already written (`getOpeningReport`), so a saved report never looks lost.
- `ReportTone` includes `"report"` (Full Report). `write(id, { week, tone: "report", todos, notes, fullReport: { context, meta, initiatives } })` sends `responseMimeType: "application/json"` + `FULL_REPORT_RESPONSE_SCHEMA` in `generationConfig` (forwarded untouched by `ai-proxy`), validates with `parseFullReport`, and stores Markdown from `buildFullReportMarkdown`, so saving, editing, and export reuse the summary path. Hours come from `getProjectHours`, never the model.
- Report author (name, job title) and per-project report contexts live in Supabase auth `user_metadata` (`report_author_name`, `report_author_title`, `report_project_contexts` keyed by project id) via `src/lib/reportProfile.ts`. No table or schema change; reads come with the session; writes are one `auth.updateUser` and are skipped when unchanged. Signed in only.
- Notes go into every kind of report and are localStorage only (`ttp_report_notes_<weekKey>[_<project>]`), cleared with the other `ttp_report_*` keys.
- Print / PDF: `WrittenReport` portals a templated print document into `<body>` only while printing — `ReportPrintDocument` renders a standard header (report type title, client, period, author, role) above the report body, with the generated `# Title`/meta block stripped via `stripReportTitleBlock` so the header is the only title. `public/print.css` hides every other body child under `print-summary-mode`. Browser print shortcuts (`beforeprint`) mount the same document, and `document.title` is set to "Title — Client — Period" so the saved PDF is named. What prints is picked in `PrintOptionsDialog`; `src/utils/reportPrint.ts` removes the parts left out and remembers them in `timetracker_report_print_left_out` (standard headings only, never ones the user typed, since the key outlives sign-out). `printMeta` comes from `WeekReports` (`REPORT_KINDS`, `resolveReportClient`, report profile). List and paragraph spacing in print is set there too, since Tailwind's reset removes it.

## Renaming Projects and Clients

- Tasks, archived tasks, and board tasks store their project and client by **name**, and revenue, exports, and invoices look them up by it. `updateProject` with a new `name`, and `renameClientEverywhere`, rename them in state; the caller saves with `forceSyncToDatabase()`. Never change these names any other way.
- `forceSyncToDatabase` saves projects before timed tasks, because `project_id` is looked up by name in the saved projects. It reads `archivedDaysRef`, so it can run right after a rename.
- Check `isNameTaken` (`src/utils/settingsUtils.ts`) before saving a name: two projects or clients that share one can't be told apart afterwards.

## Category Descriptions

`categories.description` (`20261225_category_description.sql`) is saved with one retry without the column, like `projects.archived`. Category changes go through `changeCategories`, which updates `categoriesRef` at once, so `forceSyncToDatabase()` can run right after them.

## Client Management

Clients are a managed entity (added in the client-management feature) that backs the project form's client dropdown.

- **`Client` type** (`src/contexts/TimeTrackingContext.tsx`): `{ id: string; name: string; archived: boolean; createdAt: string; addressStreet?: string; addressCity?: string; addressState?: string; addressZip?: string; addressCountry?: string; contactName?: string; contactEmail?: string; contactWebsite?: string }`. Exported alongside `Project` and consumed by `dataService.ts`.
- **`STORAGE_KEYS.CLIENTS`** (`"timetracker_clients"`): added in both `localStorageService/constants.ts` and the context's local key map. Persisted via `getClients()` / `saveClients()` on `DataService`. Guest mode uses the localStorage blob (`localStorageService/clients.ts`); authenticated mode uses a dedicated Supabase `clients` table (`supabase/migrations/20260530_clients.sql`) so clients sync across devices. The migration backfills the table once from each user's distinct project client names.
- **Seeding/reconcile guard**: on every load the context init block reconciles the client list against the unique `client` name strings on `projects` — any project client name not already present (active or archived) is appended as an active client and the list is saved. Idempotent; covers both first run and clients introduced later (e.g. CSV import). Silent, runs in-app only.
- **`archived` on `Project`**: stored in Supabase as `projects.archived` (`20261224_project_archived.sql`; `saveProjects` retries once without it when the column is missing, like `initiative_id`). Optional field, normalized at load time with `project.archived ?? false` so legacy projects need no migration. Project archiving was introduced **as part of this feature to support the client archive guard** (a client cannot be archived while it still owns active projects) rather than as a standalone feature.
- **Context methods**: `clients`, `addClient(data)`, `updateClient(id, data) → Client | null`, `archiveClient(id) → string | null` (returns an error message naming blocking active projects, or `null` on success), `restoreClient(id)`, `archiveProject(id)`, `restoreProject(id)`. Project methods don't auto-save — consumers call `forceSyncToDatabase()` (same pattern as `addProject`).
- **Edit flow**: `updateClient(id, data)` merges partial data into the existing client (preserves `id`, `createdAt`, `archived`), updates `clientsRef.current` + `setClients`, returns the updated `Client`. Caller then calls `persistClient(updated)` — same single-row upsert path as add (**1** Supabase call). A new name also goes to the client's projects and tasks through `renameClientEverywhere(from, to)`, followed by one `forceSyncToDatabase()`.
- **Client persistence**: to minimize Supabase calls, clients are **not** part of `forceSyncToDatabase`'s bulk save. The three client mutations keep a `clientsRef` in sync synchronously, and consumers persist explicitly (both persist methods resolve to `false` on failure; say so and undo the change):
  - **Add/Edit** both use `persistClient(client)` → `dataService.upsertClient` — a single-row upsert (**1** Supabase call). `addClient(data)` returns the created `Client` (or `null` if name blank); `updateClient(id, data)` returns the updated `Client` (or `null` if not found).
  - **Archive/restore** use `persistClients()` → `dataService.saveClients` — the full-list reconcile (select-missing + upsert = **2** calls).
  - `SupabaseService.getClients`/`saveClients`/`upsertClient` share the read-cache (`getCachedClients`/`setCachedClients` in `src/lib/supabase.ts`), so a load is one read on cache miss and free thereafter; `upsertClient` updates the cache in place.

---

## Tauri Desktop & iOS Build

The app can also be packaged as a native Mac (DMG), Windows (NSIS), or iOS app via Tauri 2 (a Rust-backed native shell, replacing the earlier Electron build — see `docs/superpowers/plans/2026-07-23-tauri-migration.md` for the desktop migration plan). The Rust app logic lives in a shared library crate (`src-tauri/src/lib.rs`) so the same backup/quit-flush code runs on desktop and iOS; desktop-only pieces (native menu, self-hosted updater, updater-triggered restart) are compiled out on mobile via `#[cfg(desktop)]`, since iOS has no menu bar and App Store review requires distribution/updates to go through the App Store rather than a self-hosted updater.

**Key files:**

| File | Purpose |
| ---- | ------- |
| `src-tauri/Cargo.toml` | Rust crate manifest — declares both a `[lib]` (`timetraked_lib`, `crate-type = ["staticlib", "cdylib", "rlib"]`, required for `tauri ios`/`tauri android` builds) and the default binary. `tauri` core plus the `dialog`/`opener` plugins are cross-platform deps; `tauri-plugin-updater`/`tauri-plugin-process`/`tauri-plugin-notification` are scoped to `[target.'cfg(not(any(target_os = "android", target_os = "ios")))'.dependencies]` since none of them applies on mobile. `regex`/`chrono`/`tokio` back the backup/menu/quit-flush logic |
| `src-tauri/src/lib.rs` | `pub fn run()`, annotated `#[cfg_attr(mobile, tauri::mobile_entry_point)]` — builds the Tauri app: registers plugins, manages `BackupState`/`QuitState`, wires the `invoke_handler` (backup commands + `before_quit_flush_done`), hooks `on_window_event`, and always calls `app.run(quit_flush::handle_run_event)`. The native menu build/`set_menu`/`on_menu_event`, plus the updater, process, and notification plugins, are gated `#[cfg(desktop)]` |
| `src-tauri/src/main.rs` | Thin entry point — `fn main() { timetraked_lib::run(); }` plus the Windows-only `windows_subsystem` attribute |
| `src-tauri/src/backup.rs` | `backup_write`/`backup_list`/`backup_read`/`backup_clear` Tauri commands — disk snapshots under the OS app-data dir (cross-platform via `app.path().app_data_dir()`, including iOS's sandboxed container), pruned to the most recent 20, filename-pattern validated against path traversal; `backup_clear` deletes every snapshot for "Remove from this device" at sign-out; has inline `#[cfg(test)]` unit tests run via `cargo test` |
| `src-tauri/src/menu.rs` | Builds the native app menu (`File`/`Edit`/`View`/`Help`, plus a macOS-only `Timetraked` app-name submenu — no separate `Window` menu) with `tauri::menu` builders; menu clicks are emitted as a `menu:action` event rather than dispatched over IPC (except macOS's custom "quit" item, which calls `AppHandle::exit()` directly so it reliably fires `RunEvent::ExitRequested` instead of bypassing Tauri via the native `terminate:` selector). Only compiled on desktop (`#[cfg(desktop)]` in `lib.rs`) — iOS has no menu bar |
| `src-tauri/src/text_output.rs`, `src/lib/textOutput.ts` | `copy_text` and `save_text_file` (Save dialog, desktop only), and the `copyText`/`downloadFile` functions that use them in the app and the browser otherwise. Always copy and download through `textOutput.ts`: WKWebView cancels `<a download>` without a word |
| `src-tauri/src/quit_flush.rs` | Intercepts window close (`WindowEvent::CloseRequested`) *and* app-level exit (`RunEvent::ExitRequested` — Cmd+Q, the Quit menu item, any `AppHandle::exit()`) to emit a `before-quit-flush` event and hold the quit (3s timeout fallback) until the renderer acks via `before_quit_flush_done`, then re-issues a real quit — mirrors the old Electron `before-quit` handshake, but unlike Electron needs its own trigger on both paths (see the module's doc comments for why) |
| `src-tauri/tauri.conf.json` | Base app config — window size, dev/build commands (`pnpm dev`/`pnpm build`), CSP (`security.csp`, replacing the Electron main-process CSP header), bundle targets (`dmg`, `nsis`) and icons, and the `updater` plugin's release-feed endpoint + public key. Desktop-only `identifier` (`com.brimfieldlabs.timetraked`) |
| `src-tauri/tauri.ios.conf.json` | iOS platform-override config (Tauri deep-merges `tauri.<platform>.conf.json` over the base file for that target) — overrides `identifier` to the App Store bundle ID `com.adamjolicoeur.timetraked`, kept separate from the desktop identifier so existing desktop installs' app-data dir/keychain/updater identity are undisturbed |
| `src/lib/tauriElectronApiShim.ts` | Populates `window.electronAPI` from `@tauri-apps/api` `invoke`/`listen` calls, matching the shape `electron/preload.ts` used to expose — so `useElectronBackup.ts`/`useElectronMenuActions.ts`/`electron.d.ts` needed **no changes** and keep their historical `Electron` names. No-ops when `__TAURI_INTERNALS__` isn't present (web/PWA builds); the silent startup update check is further gated off on iOS (`!isIOS`) since self-hosted updates have no App Store equivalent |
| `src/lib/tauriUpdater.ts` | Frontend-driven signed auto-update: `checkForUpdatesSilent()` (called on prod desktop startup, exponential backoff up to 24h on repeated failures) and `checkForUpdatesManual()` (Help menu → "check-updates"), both using `@tauri-apps/plugin-updater`'s `check()` + `downloadAndInstall()` and `@tauri-apps/plugin-dialog`/`@tauri-apps/plugin-process` for the confirm/relaunch prompts. Desktop-only in practice — the Help menu that triggers the manual check doesn't exist on iOS |
| `src-tauri/capabilities/default.json` | Cross-platform permission grants for the main window (`core:default`, `opener:default`, `dialog:default`) — Tauri's allow-list replacement for Electron's all-or-nothing `nodeIntegration`/`contextIsolation` flags |
| `src-tauri/capabilities/desktop.json` | Desktop-only permissions (`updater:default`, `process:allow-restart`, `notification:default`, and `core:webview:allow-print`, since Tauri replaces `window.print()` on macOS with a command that returns a promise), scoped via `"platforms": ["macOS", "windows", "linux"]` so iOS doesn't request permissions for plugins it doesn't register |

**npm scripts:**

```bash
pnpm tauri             # raw Tauri CLI passthrough (e.g. `pnpm tauri icon`)
pnpm tauri:dev          # start vite dev + launch the Tauri window (runs `pnpm dev` as beforeDevCommand)
pnpm tauri:build        # full production build + package signed DMG/NSIS installers (runs `pnpm build` as beforeBuildCommand)
pnpm tauri:ios:init     # scaffold the Xcode project under src-tauri/gen/apple (gitignored, regenerate as needed)
pnpm tauri:ios:dev      # launch in iOS Simulator (or a connected device) with hot reload
pnpm tauri:ios:build    # build the iOS app bundle — requires Xcode + an Apple Developer signing identity, macOS only
```

**Architecture notes:**

- The app uses `BrowserRouter` (not `HashRouter`), same as under Electron. Dev mode loads `http://localhost:8080` (`devUrl` in `tauri.conf.json`); production serves `dist/` (`frontendDist`) through Tauri's own asset protocol — no custom `app://` protocol registration needed, unlike the old Electron main process
- All privileged logic lives in Rust (`src-tauri/src/`) instead of a Node main process; the frontend never gets Node APIs — it only reaches Rust through `@tauri-apps/api`'s `invoke`/`listen`, gated by the `src-tauri/capabilities/*.json` files
- `tauri-plugin-notification` replaces the web view's `window.Notification`, so ordinary `new Notification()` calls show native notifications and there is no npm package for it. `backgroundThrottling: "disabled"` in `tauri.conf.json` keeps timers running in a hidden window on macOS 14+; Windows ignores it
- Signed auto-updates are frontend-driven (`tauriUpdater.ts` + `tauri-plugin-updater`) rather than main-process-driven (`electron-updater`); the updater's release feed and Ed25519 public key live in `tauri.conf.json`'s `plugins.updater` block, with the matching private key held in CI secrets for `tauri:build` signing. Desktop only — not registered on iOS
- `src-tauri/target/` (Rust build output) and `src-tauri/gen/` (generated schemas/bindings, including `gen/apple` — the `tauri ios init`-generated Xcode project) are both gitignored
- `.github/workflows/release.yml` handles the whole release in one workflow: `detect` (bump type from PR/commit titles) → `approve-major` (gated environment) → `release` (version bump, tag, changelog, GitHub Release) → `desktop` (matrix of `macos-latest`/`windows-latest` building signed DMG/NSIS installers via `tauri-apps/tauri-action` and attaching them to that same release). The `desktop` job checks out the new tag, so `tauri.conf.json`'s `"version": "../package.json"` picks up the bumped version. Replaces the old separate `tauri-release.yml`/`electron-release.yml` `workflow_run` chain. **iOS is not yet part of CI** — App Store Connect signing/submission automation is a deliberate follow-up, not wired up; `pnpm tauri:ios:build` is a local-only flow for now
- `src/lib/platform.ts`'s `isIOS` (touch-point-qualified user-agent check, since iPadOS spoofs a "Macintosh" UA) is the frontend's one platform-gating signal for iOS-specific behavior — prefer extending it over ad hoc `navigator.userAgent` checks elsewhere

**When adding Tauri-specific features:**

- Add new privileged operations as `#[tauri::command]` functions in a `src-tauri/src/*.rs` module and register them in `lib.rs`'s `invoke_handler` — never reach for Node-style IPC
- Grant any new plugin/command permission in `src-tauri/capabilities/default.json` (cross-platform) or `capabilities/desktop.json` (desktop-only, via `"platforms"`); nothing is available to the frontend by default
- If a new feature is desktop-only (native menu, window management, self-hosted updates), gate its registration in `lib.rs` with `#[cfg(desktop)]` rather than letting it fail silently or error at runtime on iOS
- The frontend never imports `@tauri-apps/api` directly outside `src/lib/tauriElectronApiShim.ts` and `src/lib/tauriUpdater.ts` — extend those two files (or add a sibling `src/lib/tauri*.ts` file) rather than sprinkling `invoke`/`listen` calls through components
- Keep `useElectronBackup.ts`/`useElectronMenuActions.ts`/`electron.d.ts` named as-is; renaming them would be a pure churn diff since the shim's whole purpose is presenting the pre-migration `window.electronAPI` shape unchanged

---

## Pre-Commit Checklist

1. `pnpm lint` — fix all errors
2. `pnpm typecheck` — `tsc -b` must pass (`pnpm build` is `vite build` only, no type checking)
3. `pnpm check:design-tokens` — no default Tailwind palette (`bg-blue-500`), numbered Radix scale (`bg-blue-9`), or hex (`text-[#fff]`) classes in `src/` (skips `src/components/ui`; suppress a line with a `design-allow` comment)
4. `pnpm check:a11y` — `eslint-plugin-jsx-a11y` recommended rules via `eslint.a11y.config.js`
5. `pnpm lint:markdown` — `markdownlint-cli2` per `.markdownlint-cli2.jsonc` (`pnpm exec markdownlint-cli2 --fix` autofixes most issues)
6. `pnpm build` — ensure no type errors
7. Test changed functionality manually
8. Verify spaces (not tabs) and double quotes throughout

---

## Agent Sub-Documents

Read these files proactively based on what you're working on:

| When you're working on...                                       | Read this file                             |
| --------------------------------------------------------------- | ------------------------------------------ |
| Architecture, data flow, auth flow, contexts, DataService       | `agents/architecture.md`                   |
| Naming conventions, TypeScript patterns, UI/styling rules       | `agents/conventions.md`                    |
| Dev setup, npm commands, git workflow, Supabase                 | `agents/workflow.md`                       |
| Adding components, pages, context methods, data service methods | `agents/operations.md`                     |
| Testing, QA checklists, code quality requirements               | `agents/testing.md`                        |
| Debugging, common mistakes, architecture gotchas, Gemini errors | `agents/pitfalls.md`                       |
| UI/styling rules and Radix component usage                      | `agents/styles.md`                         |
| Pull request guidelines                                         | `agents/pull_requests.md`                  |
| Adding a new feature (TDD workflow)                             | `.claude/skills/new-feature/SKILL.md`      |
| Syncing docs before a PR                                        | `.claude/skills/sync-docs/SKILL.md`        |

---

**Note**: When in doubt, follow existing patterns and ask clarifying questions rather than making assumptions.
