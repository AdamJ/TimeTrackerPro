# Changelog

All notable changes to Timetraked will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- **Self-hosting on a Mac.** `self-host/` runs the app with its own Supabase (Postgres, Auth, and the REST API) in Docker, reached over Tailscale with HTTPS. It creates the tables from the SQL files in the repository, can copy an account and its data from the hosted project, and keeps daily backups. AI reports are optional; for them, `ai-proxy` accepts extra addresses from `AI_PROXY_ALLOWED_ORIGINS`, and is unchanged where that isn't set. Nothing changes for the hosted app or its database
  — `self-host/` (new), `docs/SELF_HOSTING.md` (new), `supabase/functions/ai-proxy/index.ts`
- **Focus timer (optional).** Turn it on in Settings → Preferences and the running task's map gets a **Start focus** button, which then shows the minutes left and offers **Break now** and **Stop**. Breaks start by themselves, every fourth one is long, and the next focus waits for you. The task timer keeps running throughout, and nothing is added to the day, reports, or invoices. Notices show in the app, and as system notifications on computers when the window isn't in use. The minutes left also show on the running task on other pages. The lengths and the session stay on the device, so there are no Supabase calls or schema changes. The Timer reminder stays quiet during a session. To adjust the look, change `src/styles/focus.css`
  — `src/utils/focusTimer.ts` (new), `src/hooks/useFocusTimer.ts` (new), `src/lib/systemNotifications.ts` (new), `src/components/FocusTimerNotifier.tsx` (new), `src/components/today/FocusControl.tsx` (new), `src/components/settings/FocusTimerLine.tsx` (new), `src/styles/focus.css` (new), `src/components/today/RunningTaskCover.tsx`, `src/components/navigation/RunningTaskLink.tsx`, `src/components/settings/{PreferencesTab,SettingsLine}.tsx`, `src/components/BackgroundTimerNotifier.tsx`
- **Native notifications in the Mac and Windows apps.** The Timer reminder in Settings now goes through the system's own notifications. The desktop window also keeps its timers running while it is hidden or minimized (macOS 14 and later; Windows has no such setting, so a reminder there can be up to about a minute late). iOS is not included, since it suspends the app in the background
  — `src-tauri/{Cargo.toml,Cargo.lock,tauri.conf.json}`, `src-tauri/src/lib.rs`, `src-tauri/capabilities/desktop.json`

- **New look for the rest of the forms.** **Edit task** is one form instead of two tabs, with the times and the length they make below the details. **Add past day** is laid out like the Archive's day editor: every task's fields are live at once, a bar at the bottom adds up the day, and missing fields are marked where they are. **New task** on the board also picks a status, and **New initiative** too. An initiative's panel shows its trail, its hours for all time, this week, and last week (instead of every week), and its linked tasks on ruled lines, with **Link** to add more. The **To-do** panel has larger targets, puts new to-dos in with Enter, and names the task each checklist comes from. No Supabase or schema changes
  — `src/components/{TaskEditDialog,BackdatedEntryDialog,PlannedTaskDialog,TaskFormFields,InitiativeDialog,InitiativeDetailDialog,TaskTrackingPanel}.tsx`, `src/components/archive/ArchiveDayFields.tsx` (new), `src/utils/pastDayDraft.ts` (new), `src/hooks/useNextFocus.ts` (new), `src/styles/todo.css` (new), `src/styles/{entity-form,initiatives,archive,tasks}.css`
- **Preview on every field that takes Markdown.** Task descriptions and day notes all have the same **Preview** link, now also in Edit task, Add past day, and the Archive's day editor
  — `src/components/MarkdownField.tsx` (new)
- **New look for the start and end of the day.** Before a day starts, the Dashboard shows today's date, this week's hours, and one card: **Start day** starts at the time shown, **Change time** picks another, and up to four open board tasks can start the day and their timer in one press. The last archived day is linked below. The six count cards are gone. **Day complete** is the same card with the day's total and its tasks, which you can still edit or delete before **Post to Archive**. **Unfinished work day** asks when you stopped instead of filling in 11:59 PM, shows the total that makes, and doesn't accept a time before work already recorded. No Supabase or schema changes
  — `src/pages/Index.tsx`, `src/components/today/{StartDayCard,BoardTasks,DayDoneCover}.tsx` (new, replace `src/components/{DaySummary,PlannedTaskPicker}.tsx`), `src/components/today/{TodayCard,TrailMap}.tsx`, `src/components/{StartDayDialog,StaleDayDialog,DiscardDayButton}.tsx`, `src/styles/{today,entity-form}.css`, `src/utils/trailMap.ts`
- **Choose what goes in the printed Weekly Report.** **Print or PDF** now asks first: pick the details under the title (client, project, period, author, role) and the report's sections, such as Time by project. The client is off to start with, also in the PDF's file name. Choices are remembered on the device and used by the browser's print shortcut too. The saved report doesn't change
  — `src/components/report/PrintOptionsDialog.tsx` (new), `src/utils/reportPrint.ts` (new), `src/components/report/WrittenReport.tsx`, `src/components/ReportPrintDocument.tsx`, `src/styles/report.css`
- **New project, client, and category forms.** The name is written on a line beside the mark it gets in the list, in the color you pick. Ten named colors replace the plain color box, all easy to see on the page, with **Custom** for one of your own; colors you already have stay as they are. **Billable / Not billable** is one switch, and the hourly rate only shows when it's used. Changing a rate says that past days use the new one too. **New client…** in a project's client list is a plain text field, and the client is saved with the project instead of before it. A client's contact and address sit side by side, so the form fits without scrolling. The title and buttons stay put while the fields scroll. To adjust the look, change the tokens in `src/styles/entity-form.css`
  — `src/components/entity-form/` (new), `src/components/EntityMark.tsx` (new), `src/components/{ProjectDialog,ClientDialog,CategoryDialog,FormDialog}.tsx` (`titleBar`, `wide`), `src/styles/entity-form.css` (new), `src/utils/{entityColors,hourlyRate}.ts` (new)
- **New Settings page, with projects, clients, and categories on it.** Settings has four tabs: **Projects**, **Categories**, **Preferences**, and **Your data**. Projects are listed under their client, so clients no longer need a page of their own, and pressing a project's row edits it. Each client and project has one More menu, and a client that can't be archived yet says why. Downloads and adding a file are right on the page: pick a spreadsheet, JSON, or an invoice, and all dates, this or last month, this year, or your own dates. The report author saves when you leave its fields. Everything that can't be undone asks first and says what is lost. The old project, client, and category addresses open the matching tab
  — `src/pages/Settings.tsx`, `src/components/settings/` (new), `src/styles/settings.css` (new), `src/utils/settingsUtils.ts` (new), `src/hooks/useSignOut.ts` (new); replaces `src/pages/{ProjectList,Clients,Categories}.tsx` and `src/components/{ClientManagement,ExportDialog,ReportAuthorDialog}.tsx`
- **The Weekly Report's tabs sit above the card**, like the ones in Settings, with the project menu beside them on wider windows
  — `src/components/PageTabs.tsx` (new), `src/pages/Report.tsx`, `src/components/report/WeekReports.tsx`, `src/styles/{tasks,report}.css`
- **New look for the Weekly Report, and the report is the page.** The week sits on a green cover with a ridge of its daily hours. Below it, Team update, Client update, Reflection, and Full report are tabs that open the saved report right away, with a check mark on the ones already written. Before anything is written, the page shows the projects, hours, and tasks that go in. The week menu lists every week with its hours and reports, and long custom dates show one summit per week, month, or year. **Notes for this week** now go into all four kinds, not only the Full report. **Write again** keeps the earlier version, so Undo brings your edits back, and a failed try leaves the report as it was. Each week opens on the report you last had open there, or one that is already written, with its project. Saved reports carry over. No new Supabase calls
  — `src/pages/Report.tsx`, `src/components/report/` (new, replaces `src/components/SummaryOutput.tsx`), `src/styles/report.css` (new), `src/utils/{reportWeeks,weekRidge}.ts` (new), `src/hooks/{useReportStorage,useReportSummary}.ts`, `src/utils/reportUtils.ts` (`buildSummaryPrompt` notes)
- **New look for the Archive, and one editor with one save.** Archived days are lines on one ruled sheet, grouped by week, with a strip that shows when the day's work happened. Opening a day shows its notes and tasks, and pressing a task opens the editor at that task. The editor has the date, hours, notes, and every task's fields live at once. On a wide window each task is one line, and on smaller ones two, so most days fit without scrolling. A bar at the bottom counts your changes, and **Save day** stores all of them together; the day then says **Saved** with the time. Changed fields are outlined and say what they were, removed tasks can be put back until you save, Discard can be undone, and closing with changes asks first. A failed save keeps your changes. On phones each task folds to one line. The page shows the latest month by default, with a menu for other months, all dates, or custom dates. **Restore** is now **Reopen day**, and deleting a day is in its More menu. The Summary tab and the average rate are gone. Printing the page prints every listed day in full
  — `src/pages/Archive.tsx`, `src/components/archive/` (new, replaces `src/components/{ArchiveItem,ArchiveFilter,ArchiveEditDialog,ArchivedTaskRow}.tsx`), `src/utils/{archiveDraft,archiveUtils}.ts` (new), `src/styles/archive.css` (new), `src/styles/tasks.css`, `src/utils/calculationUtils.ts` (`totalMs`, `billableMs`, `nonBillableMs`)
- **New look for the Initiatives page.** Initiatives are one ruled sheet, like the Tasks page, and progress is a trail to a flag: a stop for each linked task, filled when it's done, with blocked tasks marked by a sign. With more than 12 tasks the stops give way to one marker for how far along you are. The number of blocked tasks now shows next to the number done. The **Timeline** puts every project on one sheet with the same months, and each bar fills to the share of tasks done; it no longer groups by status, which each row says instead. The summary is four plain figures, and Unplanned time is a short list. The whole row opens an initiative. Closing an initiative's panel or edit form now returns keyboard focus to its row. To adjust the look, change the tokens in `src/styles/initiatives.css`. No Supabase or schema changes
  — `src/styles/initiatives.css` (new), `src/components/{InitiativeList,InitiativeTrail}.tsx` (new), `src/utils/initiativeTrail.ts` (new), `src/components/{InitiativeTimeline,InitiativeDetailDialog,ReturnFocus}.tsx`, `src/utils/progressUtils.ts` (`blockedCount`), `src/pages/Initiatives.tsx`
- **New look for the Tasks page.** The board and the table are each one ruled sheet instead of cards inside tinted columns. Every status has a sign with its own shape, the task you're timing is highlighted and says **Timing now** (it no longer offers Resume), and categories show as painted markers. The number of open and in-progress tasks sits under the page title. Table rows get the same More menu as cards, project and client share a column, and the selection bar turns dark with an **Edit N tasks** button. The board shows two columns on tablets and four when there is room; phones keep one status at a time, with the tabs now directly above the list. To adjust the look, change the tokens at the top of `src/styles/tasks.css`
  — `src/styles/tasks.css` (new), `src/components/{PlannedTaskActions,StatusSign}.tsx` (new), `src/components/{KanbanBoard,KanbanBoardControls,KanbanColumn,PlannedTaskCard,TaskTable}.tsx`, `src/hooks/useLongPressMenu.ts` (new), `src/components/PageLayout.tsx` (`description`), `src/pages/TaskList.tsx`; `src/utils/colorUtils.ts` removed (unused)
- **New navigation.** The sidebar is one flat list with **Archive** added and **Search** at the top, and a painted marker shows the current page. Phones get a full-width tab bar (Dashboard, Tasks, Initiatives, Archive, and **More**) in place of the floating bar and slide-out sidebar; More holds Weekly Report, Search, Settings, Support, save status, and your account. The task being timed now shows in the navigation on every page but the Dashboard and links back to it. Page titles are larger, and the Dashboard's title is the date while a day is open. The keyboard shortcuts button moved from the header into the command palette (`?` still works). To adjust the look, change the tokens at the top of one file. No Supabase or schema changes
  — `src/components/{AppSidebar,MobileNav,SyncStatus,UserMenu,CommandPalette}.tsx`, `src/components/navigation/` (new), `src/styles/navigation.css` (new), `src/components/today/TrailMap.tsx`, `src/utils/trailMap.ts`, `src/App.tsx`, `src/pages/Index.tsx`, `public/pwa.css`
- **Start new task has the map on top and shows your board.** The form opens under a contour map with today's trail and says which task's timer will stop. A New task / From your board switch replaces the dropdown, and board tasks show as a list with their project and status, in progress first. The task you're already timing is left out. The map shrinks when a phone's keyboard is open
  — `src/components/{NewTaskForm,BoardTaskPicker,FormDialog}.tsx`, `src/components/today/TrailMap.tsx`, `src/styles/form-dialog.css` (new), `src/utils/trailMap.ts`
- **One Preview button for descriptions.** It replaces the Edit and Preview tabs in Start new task and the board's task form, and what you typed stays put
  — `src/components/TaskFormFields.tsx`
- **New look for buttons, cards, and dialogs.** Buttons have 12px corners, and the main action sits on a solid offset shadow that presses flat when clicked. Cards and desktop dialogs get a 2px frame, 20px corners, and an offset shadow; cards inside a card or dialog stay flat. Dialogs on phones are still full screen with no frame. End Day is now a plain outlined button. To adjust the look, change the tokens at the top of one file
  — `src/styles/primitives.css` (new), `src/components/ui/{button,card,dialog,alert-dialog,full-screen-panel}.tsx`, `data-slot` hooks also on `badge.tsx`, `input.tsx`, and `label.tsx`, `src/pages/Index.tsx`
- **New look for the Dashboard's open day.** The "Day In Progress" card and the stack of task cards are now one card. The running task sits on a contour map, with a trail that marks when each of the day's tasks started, and earlier tasks are logged below it, **newest first** (the list used to run oldest first). Above the card are the date, the day's total, and the End Day and Add Task buttons. Categories show as a painted marker beside the name instead of white text on the category color. Phones get one More menu per task instead of two buttons. No Supabase or schema changes
  — `src/components/today/` (new, replaces `src/components/TaskItem.tsx`), `src/styles/today.css` (new), `src/utils/trailMap.ts` (new), `src/utils/timeUtil.ts` (`splitClockTime`), `src/index.css` (`--trail-moss-deep`, `--trail-sage`, `--shadow-deep`), `src/pages/Index.tsx`
- **Choose the badges on task cards.** The board's **Display** menu has a **Show on cards** list: Category, Project, Initiative, Client, and Time tracked. All are on by default, and unchecking one removes it from every card right away. The choice is remembered per device and makes no Supabase calls. Filters, grouping, and the table view are unaffected
  — `src/hooks/useTaskBoardView.ts` (`hiddenBadges`), `src/components/KanbanBoardControls.tsx`, `src/components/PlannedTaskCard.tsx`
- **Simpler filter bar on Tasks.** One row replaces the wall of dropdowns: a **Filter** button opens all five filters, a **Display** menu holds sort and grouping (named **Sort** in the table, which has no grouping), and Board / Table sit at the end. The Filter button shows how many filters are active. From `md` up, each active filter is also a chip that removes it with one click; phones show only the count. **Clear all** in the panel resets every filter, including completed tasks
  — `src/components/KanbanBoardControls.tsx`, `src/components/KanbanBoard.tsx`, `src/hooks/useTaskBoardView.ts` (`DEFAULT_DONE_RANGE`)
- **Table view and bulk edit for Tasks.** A **Board / Table** toggle on the Tasks page lists every status in one table (a compact list on phones) with the same sort and filters. Select tasks one by one or all listed at once, then **Edit selected** changes the project, client, status, or category on all of them, for example to move an archived client's tasks to a new client. Fields left at "No change" stay as they are, a new project brings its client along unless another is picked, and Undo restores the previous values. Only active projects and clients are offered, and archived clients are marked in the table and the client filter. Tasks hidden by a filter are never edited. Time already tracked keeps its client. The bulk actions appear once a task is selected. The view is remembered per device; a bulk edit is one Supabase upsert of only the tasks that changed. No schema change
  — `src/components/TaskTable.tsx` (new), `src/components/BulkEditTasksDialog.tsx` (new), `src/utils/plannedTaskUtils.ts` (new), `src/components/KanbanBoard.tsx`, `src/components/KanbanBoardControls.tsx`, `src/hooks/useTaskBoardView.ts` (`viewMode`), `src/contexts/TimeTrackingContext.tsx` (`updatePlannedTasks`), `src/components/ui/checkbox.tsx` (mixed state)
- Planning initiatives now connect to the Task board, and a new **Initiatives** page replaces the per-project Planning view. **Run `supabase/migrations/20261222_planned_task_initiative.sql` on existing Supabase projects** (adds a nullable `planned_tasks.initiative_id`; until it runs, saves leave the link out and keep working). The self-hosted SQL backend adds the column on startup
  - **Link tasks to initiatives.** The board task form gains an **Initiative** field after Project, listing that project's open initiatives (disabled with a hint until a project is chosen; changing the project clears a link to another project's initiative and says so). Cards show the initiative as a badge, and the board gains an **Initiative** filter with an "Unlinked" option, narrowed by the project filter. A link to an initiative deleted on another device reads as unlinked. Deleting an initiative (or its project) unlinks its tasks in one batched save, and Undo links them again
  - **Initiatives page** (`/initiatives`, under Planning in the sidebar and in the command palette) is now where initiatives are created and managed across all projects, instead of a Planning page reached through each project. **New initiative** asks for a **Project** (pre-filled from the project filter; fixed once created, since linked tasks belong to it). A **Table / Timeline** toggle brings the roadmap timeline onto the page, one timeline per project under "All projects", with a **timeframe** control (this quarter, 6 months, this year, all dates) that leaves off initiatives entirely outside the window and offers "Show all dates". Project, view, and timeframe live in the address (`?project=&view=timeline&timeframe=`); the old `/projects/:id/planning` address and each project card's link (now **Initiatives**) open that project's timeline here
  - **Initiative details.** Selecting an initiative on the Initiatives page (table, card, or timeline row) opens a panel with its goal, deadline, risk, task progress, hours, and linked tasks grouped by status. Unlink a task there, add a new task already linked, or link existing open tasks from the project, with tasks worked on during the initiative's dates suggested first. **Edit initiative** opens the edit form. **Hours by week** shows time on linked tasks per Sunday-start week (latest eight, then "Show all"). Timeline rows also show "N of M done · hours"
  - **On hold and Cancelled initiative statuses.** On hold is a deliberate pause and never flagged at risk. Cancelled closes dropped work like Done: not active, never at risk, and not offered for new task links unless already linked. Status is stored as text, so no schema change
  - **Group the Task board by initiative.** A "Group tasks" control splits each status column into initiative sections (by name, "No initiative" last), remembered per device in `localStorage`
  - **Progress on the Initiatives page**: per-initiative task progress with a labelled progress bar, hours in the chosen range and all time, deadline and days left, and an "At risk" badge with its reason (past deadline, has blocked tasks, or due within 14 days with under half done). Summary cards show time tracked, the share linked to an initiative, active initiatives, and at-risk initiatives; "Unplanned time" lists the rest by project. Filters: this week, this month, this quarter, or all time, and project. Phones get stacked cards
  - **Start New Task from a board task.** The Dashboard's Start New Task form gains an optional "From board task" picker, so time started there still counts toward the task and its initiative (resumes a task already in progress, otherwise starts it)
  - **Full Report uses real initiatives.** Initiatives with linked time that week go into the existing Gemini prompt (name, project, status, deadline, linked tasks and their status) so "What was done" groups under your initiative names, and the report adds a locally computed "Time by initiative" section
  - Editing an archived day's task times now also updates the linked board task's stored session time and Time Spent. Hours on the Initiatives page always come from the archived timed tasks, with the stored session only as a fallback
  - Everything on the Initiatives page and panel is computed from data already loaded: no new Supabase reads. Writes are the normal task upsert when a link changes, plus one batched save when an initiative is deleted or an archived day's times change
  — `src/utils/progressUtils.ts` (new), `src/hooks/useInitiativeProgress.ts` (new), `src/pages/Initiatives.tsx` (new), `src/components/PlanningRedirect.tsx` (new), `src/components/KanbanColumn.tsx` (`groups`), `src/components/InitiativeDetailDialog.tsx` (new), `supabase/migrations/20261222_planned_task_initiative.sql` (new), `src/contexts/TimeTrackingContext.tsx` (`PlannedTask.initiativeId`, `clearInitiativeLinks`, `syncPlannedTaskTimeFromTasks`), `src/services/supabaseService.ts` (`isMissingColumnError` fallback), `server/schema.ts`, `server/repositories/plannedTasks.ts`, `src/components/PlannedTaskDialog.tsx`, `src/components/TaskFormFields.tsx` (`afterProject`), `src/components/PlannedTaskCard.tsx`, `src/components/KanbanBoard.tsx`, `src/components/KanbanBoardControls.tsx`, `src/hooks/useTaskBoardView.ts`, `src/components/NewTaskForm.tsx`, `src/pages/Index.tsx`, `src/utils/reportUtils.ts` (`getWeekInitiatives`), `src/hooks/useReportSummary.ts`, `src/pages/Report.tsx`, `src/components/InitiativeTimeline.tsx`, `src/pages/ProjectPlanning.tsx` (removed), `src/components/InitiativeDialog.tsx` (Project field), `src/pages/ProjectList.tsx`, `src/utils/initiativeUtils.ts`, `src/App.tsx`, `src/components/AppSidebar.tsx`, `src/components/CommandPalette.tsx`
- Weekly Report gains a fourth "Full report" tone (adapted from the standalone Weekly Report Generator): Gemini returns structured JSON (overview, work by project, strategic insights, challenges, up next, notes) via `responseSchema`, validated with Zod and rendered as editable Markdown with a header (project, week, author) and a locally computed "Time by project" section. Optional per-week notes (kept on this device) feed Challenges and Up next. A report context (General, Software & product, Construction management, Design & creative, Consulting & client services) shapes the prompt, and a help line under each context selector explains what the type covers and how it frames the Full Report; each project's default is set in its project settings and can be changed per report. Report author name and job title live in Settings → Reports. Context and author are saved to the account's Supabase auth metadata (no schema change; one `auth.updateUser` call only when a value changes; `ai-proxy` unchanged). Report output adds Download .md, and Print / PDF now prints only the report as a templated document: a standard header (report type title, the client it is for, reporting period, author, and role) above the report body in normal flow so multi-page reports paginate instead of clipping. The generated title block is stripped so the header is the only title, browser print shortcuts (`beforeprint`) produce the same document, and `document.title` names the saved PDF
  — `src/utils/reportUtils.ts`, `src/hooks/useReportSummary.ts`, `src/pages/Report.tsx`, `src/components/SummaryOutput.tsx`, `src/components/ReportPrintDocument.tsx` (new), `src/components/ProjectDialog.tsx`, `src/components/ui/responsive-select.tsx` (`aria-describedby` passthrough), `src/pages/Settings.tsx`, `src/components/ReportAuthorDialog.tsx` (new), `src/lib/reportProfile.ts` (new), `src/contexts/TimeTrackingContext.tsx` (`addProject` returns the new project), `public/print.css`
- Task Board "Done" column no longer grows without limit: a new "Show completed tasks" control keeps Done tasks from the last 30 days by default (options: last 7 days, last 30 days, all, hidden). Older tasks are hidden, not deleted, and the Done column shows a "Show N hidden tasks" button. Last update time stands in for completion time. The choice is saved per browser.
  — `src/hooks/useTaskBoardView.ts`, `src/components/KanbanBoard.tsx`, `src/components/KanbanBoardControls.tsx`, `src/components/KanbanColumn.tsx`
- Task Board on phones shows one status column at a time: below `md` a tab bar (To Do / In Progress / Blocked / Done, each with a live count) selects the column, and the filters sit under it in a two-column grid. The last tab used is remembered across visits (`localStorage` only, never synced), swiping left or right on the column moves between tabs (60px minimum, mostly horizontal, clamped at both ends, ignoring screen-edge and sheet/menu touches), and the new column slides in from the direction of travel (skipped on first load and under `prefers-reduced-motion`). Wider screens keep the full board
  — `src/components/KanbanBoard.tsx`, `src/components/KanbanBoardControls.tsx`, `src/hooks/useTaskBoardView.ts`, `src/hooks/useHorizontalSwipe.ts` (new), `src/hooks/use-mobile.tsx`
- Every dialog and alert is now full screen on phones (below `md`) and the usual centered modal from `md` up. The full-screen panel is sized to `window.visualViewport`, so it ends above the iOS on-screen keyboard (which overlays the page without shrinking `dvh`), respects the notch and home-indicator safe areas, and pins its footer flush to the bottom edge. `fullScreenOnMobile={false}` opts a dialog out
  — `src/components/ui/full-screen-panel.tsx` (new), `src/components/ui/dialog.tsx`, `src/components/ui/alert-dialog.tsx`, `src/hooks/useVisualViewport.ts` (new)
- Guest mode no longer needs Supabase credentials to start: without `VITE_SUPABASE_URL`/`VITE_SUPABASE_ANON_KEY` the Supabase client is built from inert placeholders, `isSupabaseConfigured` is exported, and sign-in returns a clear "cloud sync isn't set up" message instead of calling Supabase
  — `src/lib/supabase.ts`, `src/contexts/AuthContext.tsx`
- Guard tests: every 44px rule in `public/pwa.css` sits under `(pointer: coarse)`, `tailwind-merge` understands Tailwind 4's `w-(--var)` shorthand, and the mobile sidebar is narrower than the screen
  — `src/lib/pwaCss.test.ts` (new), `src/components/AppSidebar.test.tsx` (new)

- Every Task Board column (In Progress, Blocked, Done — not just To Do) now has an "Add task" button that opens the new-task sheet pre-set to that column's status
  — `src/components/KanbanColumn.tsx`
- Task Board cards gain a one-click Start/Resume button that starts the day and pulls the task, pulls it into the running day, or resumes an in-progress task, depending on day state (previously only reachable through the card menu)
  — `src/components/PlannedTaskCard.tsx`
- The sign-in form gains `autocomplete="username"`/`"current-password"`, a show/hide password toggle, plain-language error messages linked to the fields via `aria-describedby`, and closes immediately with a toast instead of after a 1-second delay
  — `src/components/AuthDialog.tsx`
- Client form fields now carry `section-client` autofill tokens (organization, address lines, postal code, country, contact name, email, URL), and the new-task title has `autocomplete="off"`
  — `src/components/ClientSheet.tsx`, `src/components/NewTaskForm.tsx`
- The Add Initiative sheet's deadline pickers now open pre-filled: the "Specific date" picker with today's local date and the "Quarter" picker's year with the current year (the quarter itself is still chosen by the user). Editing an existing initiative keeps its saved deadline and only falls back to these values when switching deadline type. The start date stays blank by default
  — `src/components/InitiativeSheet.tsx`, `src/utils/initiativeUtils.ts` (`toLocalDateString`)
- Planning initiatives now have an optional start date, so a timeline bar covers a full start-to-deadline span instead of always starting at the creation date. The Add/Edit Initiative sheet gains a "Start date" field (blank defaults to the creation date, so existing initiatives render unchanged); the bar label shows "Start – Deadline" when a start is set. An explicit start date replaces the creation-date floor on the deadline, so past work can be logged retroactively, and a deadline before the start date is rejected. Persisted as `startDate` across guest localStorage, Supabase (new `start_date date` column via `20261110_initiative_start_date.sql` — run it on existing projects), and the self-hosted SQL backend (new `start_date` column, added automatically to existing databases on startup)
  — `src/components/InitiativeSheet.tsx`, `src/components/InitiativeTimeline.tsx`, `src/utils/initiativeUtils.ts`, `src/contexts/TimeTrackingContext.tsx`, `src/services/supabaseService.ts`, `server/repositories/initiatives.ts`, `server/schema.ts`, `supabase/migrations/20261110_initiative_start_date.sql` (new)
- Each project now has its own Planning view — a goal/deadline/status "Initiative" entity scoped to that project, shown as a GitHub-Projects-style Roadmap timeline (status-grouped, collapsible swimlanes, a month-scale header, and a "Today" line), reached via a new "Planning" link on each project card. Deadlines are either a specific date or a calendar quarter (rendered as the quarter's end date); status is set manually (Not started/In progress/Done/Blocked). Backed by a new `Initiative` entity behind the existing `DataService` abstraction — guest localStorage, Supabase (`planning_initiatives` table, RLS, no FK to `projects` since default project ids are shared across accounts — cascade delete is handled at the app layer instead), and the self-hosted SQL backend (`server/repositories/initiatives.ts`, `/api/initiatives`)
  — `src/components/InitiativeSheet.tsx` (new), `src/components/InitiativeTimeline.tsx` (new), `src/pages/ProjectPlanning.tsx` (new), `src/utils/initiativeUtils.ts` (new), `src/contexts/TimeTrackingContext.tsx`, `src/services/dataService.ts`, `src/services/supabaseService.ts`, `src/services/sqlApiService.ts`, `src/services/localStorageService/initiatives.ts` (new), `server/repositories/initiatives.ts` (new), `server/schema.ts`, `server/app.ts`, `supabase/migrations/20261023_planning_initiatives.sql` (new), `src/pages/ProjectList.tsx`, `src/App.tsx`
- Task board now has sort (Priority, Title A–Z, Newest first, Oldest first) and filter (project, client, category) controls above the columns, applying to all four status columns at once. Choices persist to `localStorage` (`timetracker_task_board_view`), not Supabase, so they're per-browser only. New `useTaskBoardView` hook holds the sort/filter state and reconciles it with `plannedTasks`
  — `src/hooks/useTaskBoardView.ts` (new), `src/components/KanbanBoardControls.tsx` (new), `src/components/KanbanBoard.tsx`
- Starting a day from the task board no longer requires a detour through the Dashboard. The Tasks page header has a "Start Day" button (starts at the current time, rounded to 15 minutes, without the start-time dialog), and each planned task's menu offers "Start Day and Pull" (or "Start Day and Resume" for in-progress tasks) when no day is running. New context method `startDayAndPullPlannedTask` starts the day and the task in one step; it is blocked while an ended day is still awaiting posting. Pull/add/start-day-and-pull share one internal helper, and `startNewTask` now delegates to an internal `beginTask` that takes the day state explicitly so a day and its first task can be created in the same tick without a stale-closure save
  — `src/contexts/TimeTrackingContext.tsx`, `src/components/PlannedTaskCard.tsx`, `src/pages/TaskList.tsx`
- A started day with no tasks now shows a "Pick up a planned task" card on the Dashboard (up to five in-progress or to-do planned tasks with Start/Resume buttons, plus a link to the Task Board) instead of force-opening the new task form
  — `src/components/PlannedTaskPicker.tsx` (new), `src/pages/Index.tsx`
- Users can now add tasks directly to an existing archived day from the ArchiveEditDialog — a toggleable "Add Task" button in the task table header opens an inline form (title, description, category, project, start/end time) that appends the task and recalculates the day's total duration on save. Context method `addTaskToArchivedDay` handles the optimistic update and persistence
  — `src/components/ArchiveEditDialog.tsx`, `src/contexts/TimeTrackingContext.tsx`
- Scaffolded a Tauri iOS build target alongside the existing Mac/Windows desktop app, so the app can now be run in the iOS Simulator (`pnpm tauri:ios:init`, `pnpm tauri:ios:dev`) and eventually shipped to the App Store. Split `src-tauri/src/main.rs` into a shared `lib.rs` (`#[cfg_attr(mobile, tauri::mobile_entry_point)]`) with a thin binary wrapper, and added a `[lib]` crate target (`crate-type = ["staticlib", "cdylib", "rlib"]`) required for mobile builds. The native menu, self-hosted updater, and updater-triggered restart — none of which apply on iOS — are now compiled out on mobile via `#[cfg(desktop)]`; their Tauri permissions moved to a new desktop-only capabilities file (`capabilities/desktop.json`, scoped via `"platforms"`). Added `src-tauri/tauri.ios.conf.json` to override the Tauri `identifier` to the App Store bundle ID (`com.adamjolicoeur.timetraked`) on iOS only, leaving the existing desktop identifier (and its app-data dir/keychain/updater identity) untouched. Also closed a touch-accessibility gap found during the investigation: the command palette (`Cmd/Ctrl+K`) previously had no on-screen trigger, only a keyboard shortcut and a desktop-only menu item — added a header button so it's reachable on iOS, which has neither. `src/lib/platform.ts` gained an `isIOS` check (touch-point-qualified, since iPadOS spoofs a "Macintosh" user agent) used to fix `isMac` misdetecting iPhone/iPad and to gate the startup silent-update check off on iOS. Corrected `index.html`'s CSP, which allowlisted a stale `capacitor://localhost` left over from an earlier Capacitor-based plan (this project ships via Tauri). CI/App Store Connect signing automation is an explicit follow-up, not included here
  — `src-tauri/src/lib.rs` (new), `src-tauri/src/main.rs`, `src-tauri/Cargo.toml`, `src-tauri/tauri.ios.conf.json` (new), `src-tauri/capabilities/default.json`, `src-tauri/capabilities/desktop.json` (new), `src/lib/platform.ts`, `src/lib/tauriElectronApiShim.ts`, `src/App.tsx`, `index.html`, `package.json`
- Manual save now shows a toast confirming the save succeeded, or reporting failure so it isn't silently swallowed. Applies to all three manual-save entry points that share the same handler: the `Cmd/Ctrl+S` keyboard shortcut, the Command Palette's "Save Changes" action, and the Electron menu's Save item. `forceSyncToDatabase` now resolves a `boolean` (`true` on full success, `false` if any save failed) instead of `void`, so callers can react to the outcome
  — `src/contexts/TimeTrackingContext.tsx`, `src/App.tsx`, `src/contexts/TimeTrackingContext.forceSync.test.tsx` (new)

### Changed

- **The app opens faster when you're signed in.** The requests for your data now go out together instead of one after another, and the app no longer asks Supabase who you are when the saved session already says so. Only the last 14 days of the archive load when the app opens. Older days load once per visit, when a download needs them, when you press **Load older days** on the Archive, Weekly Report, or Initiatives page, when you pick older dates for a report, or before a rename or a CSV import, which have to reach every day. Without an account, and with the self-hosted SQL backend, every day still loads. Desktop backups written while signed in hold the days that are loaded. No schema changes
  — `src/contexts/TimeTrackingContext.tsx` (`archiveSince`, `loadFullArchive`), `src/services/{dataService,supabaseService}.ts` (`getRecentArchivedDays`), `src/lib/supabase.ts` (`getCachedUser`), `src/components/OlderDays.tsx` (new), `src/pages/{Archive,Report,Initiatives}.tsx`, `src/components/{ProjectDialog,ClientDialog}.tsx`, `src/components/settings/{DataTab,DownloadTime}.tsx`
- **An opened day in the Archive takes up less space.** Notes and descriptions longer than five lines fold to three, with **Show more**. A task's times, category, and project sit in one line under its title instead of in columns beside it, so descriptions get the full width. Printing still shows everything
  — `src/components/archive/FoldedText.tsx` (new), `src/components/archive/ArchiveDay.tsx`, `src/styles/archive.css`
- **Signing out leaves nothing on the device unless you ask.** The dialog has one **Sign out** button, and **Keep a copy of my time on this device** is a checkbox that starts off, in place of two buttons with "Keep a copy" as the main one. Weekly reports and their notes are cleared on every sign-out, also when a session expires. Unsaved changes are saved to your account first (the same save as the sidebar's, only when something is unsaved), and if that fails the dialog says so before you sign out
  — `src/components/{SignOutDialog,UserMenu}.tsx`, `src/contexts/AuthContext.tsx`, `src/services/localStorageService/clearLocalData.ts` (`clearSavedReports`), `src/hooks/useReportStorage.ts`
- Durations read the same everywhere, as "1h 27m", "2h", or "45m". The Dashboard, sidebar, Archive, and past-day dialogs used to show "1:27", and 45 minutes as "45:00", which looked like a stopwatch. Three separate formatters are now one. Partial minutes are dropped, so a report total can read a minute lower than before
  — `src/utils/timeUtil.ts` (`formatDuration`), `src/utils/reportUtils.ts`, `src/components/PlannedTaskCard.tsx`, `src/components/ArchiveItem.tsx`, `src/components/BackgroundTimerNotifier.tsx`, `src/pages/Report.tsx`
- Styling rules are now "Radix for behavior, our components for appearance", and hand-authored CSS is not restyled unless asked
  — `AGENTS.md`, `agents/styles.md`, `agents/conventions.md`, `.claude/SKILLS/new-feature/SKILL.md`, `README-EXT.md`
- Removed the unused `src/trailpeak-theme.css` (never imported, with older, lower-contrast values) and the unused `@radix-ui/colors` package
  — `src/trailpeak-theme.css` (removed), `package.json`, `pnpm-lock.yaml`
- Upgraded TypeScript from 5.9 to 6.0, the newest version `typescript-eslint` supports. Dropped the deprecated `baseUrl` option and listed the `node` types explicitly, since TypeScript 6 no longer includes every `@types` package by default. The same config also type checks on TypeScript 7
  — `package.json`, `pnpm-lock.yaml`, `tsconfig.json`, `tsconfig.app.json`
- Upgraded the main toolchain and UI libraries: React 19, Vite 8, Vitest 5, `vite-plugin-pwa` 2, `react-day-picker` 10, `motion` 14, `sonner` 2, `next-themes` 0.4, `@hookform/resolvers` 7, `dotenv` 18, jsdom 31, and Testing Library, plus same-major updates for Radix, Supabase, Tailwind, Tauri, and the other direct dependencies. Every version is at least 30 days old. ESLint 10 and TypeScript 7 are held back until `eslint-plugin-jsx-a11y` and `typescript-eslint` support them. ESLint keeps only the two long-standing `react-hooks` rules, since v7's preset adds React Compiler rules
  — `package.json`, `pnpm-lock.yaml`, `src-tauri/Cargo.lock`, `vite.config.ts`, `eslint.config.js`, `src/components/ui/calendar.tsx`, `src/components/ExportDialog.tsx`, `src/hooks/useElectronBackup.ts`
- Removed the `minimumReleaseAgeExclude` list, since every release on it is now over 30 days old
  — `pnpm-workspace.yaml`
- Signed-in app loads no longer re-run the full guest data migration. It now runs once per sign-in (tracked per account in `localStorage`) and again only after the app is used as a guest or a local backup is restored. Later loads just upload the current-day crash copy when it holds more tasks than the server, compared against the day the load already read, and skip the extra planned-task and initiative reads. A stale crash copy of a day archived elsewhere is still cleared rather than uploaded
  — `src/contexts/TimeTrackingContext.tsx`, `src/services/localStorageService/guestMigration.ts` (new), `src/services/currentDayRecovery.ts` (new), `src/services/supabaseService.ts`, `src/services/sqlApiService.ts`, `src/services/localStorageService/recovery.ts`
- Every create/edit form is now one pattern: a modal dialog (full screen on phones) wrapping a `noValidate` `<form>` with Cancel and a submit button pinned to the bottom, instead of a mix of side Sheets and dialogs. The shared `FormDialog` shell (`isSubmitting` state, optional `secondaryAction` such as Delete) backs "Start New Task" (`NewTaskForm`), the Task Board's New/Edit Task (`PlannedTaskDialog`, previously a Sheet), and the project, client, category, and initiative forms, which were renamed from `ProjectSheet`/`ClientSheet`/`CategorySheet`/`InitiativeSheet` to `*Dialog` with their react-hook-form + Zod logic unchanged. The task forms share `TaskFormFields` (title with inline error, description with Edit/Preview tabs, category, project) and `useTaskTitleField`. Submit labels are actionable ("Add Project", "Save Changes"), every dialog has a description, required names are marked with `required`, and Enter in the project dialog's "new client" field adds the client instead of submitting the project form. `ui/sheet.tsx` is now only the mobile sidebar's container
  — `src/components/FormDialog.tsx` (new), `src/components/TaskFormFields.tsx` (new), `src/hooks/useTaskTitleField.ts` (new), `src/components/NewTaskForm.tsx`, `src/components/PlannedTaskDialog.tsx`, `src/components/ProjectDialog.tsx`, `src/components/ClientDialog.tsx`, `src/components/CategoryDialog.tsx`, `src/components/InitiativeDialog.tsx`, `src/components/KanbanColumn.tsx`, `src/components/PlannedTaskCard.tsx`, `src/pages/TaskList.tsx`, `src/pages/ProjectList.tsx`, `src/pages/Categories.tsx`, `src/pages/ProjectPlanning.tsx`, `src/components/ClientManagement.tsx`
- pnpm now refuses to resolve any package release younger than 30 days (`minimumReleaseAge: 43200`, in minutes), for direct and transitive dependencies, including `pnpm update` and `pnpm add`. Measured on this lockfile: a plain `pnpm update` moved 336 packages and 18 of the 19 it could be dated for were under 30 days old (the `@babel/*` family at 6 to 13 days); with the policy it moves 210 and none are. Eleven versions already in the lockfile were younger than 30 days (four of them the security-floor overrides `body-parser`, `qs`, `fast-uri`, `joi`; two direct dependencies, `react-router-dom` 7.18.5 and `markdownlint-cli2` 0.24.1), and pnpm rejects a lockfile that contains them, so they are listed by exact version in `minimumReleaseAgeExclude`; a newer release of any of them is still held to 30 days, and each entry can be deleted once its release ages out (the last on 2026-12-12)
  — `pnpm-workspace.yaml`
- All 97 direct dependencies that used a `^` range are pinned to the exact version the lockfile already resolves (no runtime change), and `saveExact: true` in `pnpm-workspace.yaml` makes `pnpm add` pin new ones, so `pnpm update` no longer moves direct dependencies. Transitive dependencies can still move inside the lockfile on `pnpm update`, and `pnpm update --latest` rewrites the pins
  — `package.json`, `pnpm-lock.yaml`, `pnpm-workspace.yaml`
- Touch-target minimums (44px for buttons and form fields) now key off the input device, `(pointer: coarse)`, instead of a viewport width below 768px, so touch tablets get them and a narrow desktop window with a mouse does not. `Button`'s class-based minimum (which covers `asChild` links) uses Tailwind's `pointer-coarse:` variant to match
  — `public/pwa.css`, `src/components/ui/button.tsx`
- `tailwind-merge` upgraded from 2.6.1 to 3.7.0 so `cn()` understands Tailwind 4 syntax such as `w-(--var)`
  — `package.json`, `pnpm-lock.yaml`
- Phone layout pass across the app: the page header wraps instead of overflowing, pages use `px-4 py-4 md:p-6` padding, the bottom nav is a compact 58px pill whose safe-area inset applies to the bottom edge only, the FAB, install prompt, and update banner sit above the nav on every platform, content clears the nav, sheets are full width and scroll, textareas and native selects use 16px text to avoid the iOS focus zoom, and `Button` has a 44px minimum so `asChild` links match buttons. Smooth scrolling now respects `prefers-reduced-motion`
  — `src/App.tsx`, `src/components/MobileNav.tsx`, `src/components/NewTaskForm.tsx`, `src/components/InstallPrompt.tsx`, `src/components/PwaUpdatePrompt.tsx`, `src/components/ui/sheet.tsx`, `src/components/ui/textarea.tsx`, `src/components/ui/responsive-select.tsx`, `public/pwa.css`, `src/pages/*.tsx`, `src/components/ClientManagement.tsx`

- Desktop build migrated from Electron to Tauri 2 — the native shell is now a Rust binary (`src-tauri/`) instead of a bundled Chromium + Node process, cutting installer size and removing the Node main-process attack surface entirely. `src/lib/tauriElectronApiShim.ts` bridges `window.electronAPI` onto Tauri's `invoke`/`listen`, so `useElectronBackup.ts`, `useElectronMenuActions.ts`, and `electron.d.ts` needed no changes and keep their historical names. Disk backups, the native app menu, and the quit-flush handshake are now Rust modules (`backup.rs`, `menu.rs`, `quit_flush.rs`); auto-updates are now frontend-driven and Ed25519-signed via `tauri-plugin-updater` (`src/lib/tauriUpdater.ts`) instead of `electron-updater`. New scripts `pnpm tauri`/`pnpm tauri:dev`/`pnpm tauri:build` replace the old `electron:*` scripts; `.github/workflows/tauri-release.yml` replaces `electron-release.yml`. `electron/`, `vite.electron.config.ts`, and all Electron npm dependencies are removed
  — `src-tauri/` (new), `src/lib/tauriElectronApiShim.ts` (new), `src/lib/tauriUpdater.ts` (new), `.github/workflows/tauri-release.yml` (new), `package.json`, `electron/` (removed), `vite.electron.config.ts` (removed), `.github/workflows/electron-release.yml` (removed)
- Sidebar layout refactored from inset to floating variant with icon-only collapsible mode; SyncStatus moved into sidebar footer menu and simplified to show only icons (no text labels); added Print button to footer menu
  — `src/components/AppSidebar.tsx`, `src/components/SyncStatus.tsx`
- `ClientSheet` and `CategorySheet` migrated from hand-rolled `useState`-per-field forms (duplicated reset-on-open `useEffect`, duplicated `isSaving` try/finally, no per-field validation) to React Hook Form + Zod, matching the pattern `ProjectSheet` already used. Both now show inline field-level error messages instead of relying on HTML5 `required`; `ClientSheet`'s contact email field gained real email-format validation
  — `src/components/ClientSheet.tsx`, `src/components/CategorySheet.tsx`
- Archived-day task editing moved from a separate modal (`TaskEditInArchiveDialog`) to inline expandable rows (`ArchivedTaskRow`) within `ArchiveEditDialog`, and the whole-day Edit/view toggle was replaced with always-editable form fields plus a per-row expand — Save/Cancel are enabled whenever any staged edit (day fields or task rows) differs from the saved day, rather than only after entering a dedicated edit mode. Also fixed a rounding inconsistency where the day's end time was rounded to the nearest 15 minutes but the last task's end time was not, leaving a gap between the two; the last task's end time is now rounded to match, both when staging edits and when displaying the resting (unedited) state, via a shared `roundToNearest15Minutes` helper moved to `src/utils/timeUtil.ts`
  — `src/components/ArchivedTaskRow.tsx` (new), `src/components/ArchivedTaskRow.test.tsx` (new), `src/components/ArchiveEditDialog.tsx`, `src/components/ArchiveEditDialog.test.tsx`, `src/components/TaskEditInArchiveDialog.tsx` (removed), `src/utils/timeUtil.ts`, `src/utils/timeUtil.test.ts`, `src/contexts/TimeTrackingContext.tsx`

### Code Quality

- Removed generated Vite PWA development files from version control
  — `dev-dist/` (the existing ignore rule keeps local service worker and Workbox output out of future commits)

- Added `electron/menu.test.ts` and `electron/preload.test.ts` — the only two files under `electron/` without test coverage. Covers `buildApplicationMenu`'s IPC dispatch per menu item and its macOS-vs-non-macOS Preferences/Settings placement, and the `contextBridge`-exposed `electronAPI` surface (`writeBackup`, `listBackups`, `readBackup`, `requestFlushBeforeQuit`, `onMenuAction`)
  — `electron/menu.test.ts` (new), `electron/preload.test.ts` (new)
- Expanded `supabaseService.test.ts` (15 → 30 tests) to cover `getCurrentDay`/`saveCurrentDay`, the `checkNewSchema` schema-detection cache, and `migrateFromLocalStorage`'s no-op/no-existing-data/client-name-reconcile/error-swallow paths — previously untested on a 1100+ line service that had only upsert/delete coverage
  — `src/services/supabaseService.test.ts`
- Regenerated AGENTS.md's test file inventory table, which was missing 3 test files that already existed on disk (`ArchiveEditDialog.test.tsx`, `ArchivedTaskRow.test.tsx`, `TimeTrackingContext.forceSync.test.tsx`); now lists 38 files / 395 tests
  — `AGENTS.md`

### Security

- Patched a critical remote code execution flaw in the Vite dev server (GHSA-p4f5-76q4-ffq7), which applied because the dev server listens on the network. `pnpm audit` findings drop from 140 to 13, and the pnpm and `tinypool` critical advisories are cleared. The Rust audit drops from 12 vulnerabilities to 3, all in `serde_json`, whose fix is not yet 30 days old
  — `package.json`, `pnpm-lock.yaml`, `src-tauri/Cargo.lock`
- `ai-proxy` forwarded `generationConfig` (and the prompt shape) to Gemini unvalidated, so a signed-in user could enable unsupported or billable features or drive cost with extreme sampling settings. `generationConfig` is now validated against an allowlist (`temperature` 0–2, `thinkingConfig.thinkingBudget` 0–32768, `responseMimeType` `application/json`/`text/plain`, `responseSchema` only with JSON output), unknown keys are rejected with 400, and prompts must be text-only parts with `user`/`model` roles. The per-user rate limit remains best-effort per isolate (it resets on cold start and is not shared across regions); a shared store would be needed for a hard limit
  — `supabase/functions/ai-proxy/index.ts`, `src/hooks/useReportSummary.ts`
- The self-hosted SQL API validated no request bodies (malformed bodies reached the repositories and surfaced as 500s) and the `PUT …/:id` upsert routes ignored the path id, writing whatever `body.id` said. Bodies are now shape-checked (`server/validation.ts`: arrays of records with non-empty string ids for bulk saves, current-day/archived-day shapes, and the body id must match the path id) and violations return 400 `Invalid request body`. Server tests that never started a server also hung the `afterEach` teardown; it now guards on a started server and closes keep-alive connections
  — `server/app.ts`, `server/validation.ts` (new), `server/app.test.ts`
- The self-hosted SQL API had no authentication, sent `Access-Control-Allow-Origin: *`, and listened on every network interface, so any device on the network — or any website open in the user's browser — could read, overwrite or delete all data. The server now binds to `127.0.0.1` by default (`SQL_SERVER_HOST`), only sends CORS headers to origins in `SQL_ALLOWED_ORIGINS` (default `http://localhost:8080`), and requires `Authorization: Bearer <SQL_API_TOKEN>` on every route except `/api/health` when a token is set. It refuses to start on a non-loopback host without a token. The client sends `VITE_SQL_API_TOKEN`
  — `server/app.ts`, `server/index.ts`, `src/services/sqlApiService.ts`, `.env.example`, `server/app.test.ts` (new)
- The SQL API returned raw error messages (which can name tables and columns) and `DB_SSL=true` disabled certificate verification. Errors are now generic (`Internal error`, or `Invalid request body`/`Request too large` for body-parser failures) with detail logged server-side only, and TLS verifies the database certificate, with a new `DB_SSL_CA` option for private or self-signed CAs
  — `server/app.ts`, `server/db.ts`, `.env.example`
- The `ai-proxy` origin allowlist was its only guard, and non-browser clients can set any `Origin`; the bundled anon key also passes the gateway's `verify_jwt`. Since accounts are invite-only, the proxy now requires a signed-in user (the bearer token is checked against `/auth/v1/user`, so the anon key is rejected with `401 Sign in required`) and rate-limits each user to 10 requests per minute (best-effort, per isolate). It also streams the request body and stops at 256 KB, forwards only `systemInstruction`, `contents` and `generationConfig` to Gemini, and sends the Gemini key in the `x-goog-api-key` header instead of the URL query string. AI summaries are no longer available in guest mode: the Report page disables Generate and explains why
  — `supabase/functions/ai-proxy/index.ts`, `src/pages/Report.tsx`, `src/hooks/useReportSummary.ts`
- The service worker cached Supabase API responses (REST rows and `/auth/v1/user`) in Cache Storage, where they outlived sign-out. The `runtimeCaching` rule is removed, and the old `supabase-api-cache` is deleted on startup and on sign-out
  — `vite.config.ts`, `src/services/localStorageService/clearLocalData.ts` (new), `src/main.tsx`, `src/contexts/AuthContext.tsx`
- Signing out silently copied the whole cloud account into `localStorage`. Sign Out now opens a dialog with "Keep a copy" (previous behavior) or "Remove from this device", which clears the entity blobs, their schema-mismatch backups and saved AI report summaries while keeping UI preferences. Sign-outs the user didn't start (session expiry) still keep a copy, and a "Remove" choice survives a failed sign-out so a retry or later expiry still removes the data; a failed sign-out shows a "Couldn't sign out" toast. In the desktop and iOS apps, "Remove" also deletes the disk backup snapshots through a new `backup_clear` Tauri command, after cancelling any pending debounced backup write. Backup writes then stay paused until the app has reloaded in guest mode, so quitting right after sign-out can't write the old data back. That reload first resets all in-memory data to defaults, and backups resume only if it succeeds; a failed reload keeps them paused and asks the user to restart. If Supabase fails to sign out, a new `setOnSignOutFailed` hook resumes backups, since the user is still signed in. The delete is retried in the logout step (with a toast if it still fails), and `backup_clear` attempts every file even when one delete fails
  — `src/components/SignOutDialog.tsx` (new), `src/components/UserMenu.tsx`, `src/contexts/AuthContext.tsx`, `src/contexts/TimeTrackingContext.tsx`, `src/services/localStorageService/clearLocalData.ts` (new), `src-tauri/src/backup.rs`, `src-tauri/src/lib.rs`, `src/lib/tauriElectronApiShim.ts`, `src/hooks/useElectronBackup.ts`, `src/types/electron.d.ts`
- Removed the unused `signUp` method from `AuthContext`, since accounts are invite-only, and the "Don't have an account? Continue using local storage." line from the sign-in dialog. There is no in-app password reset either; the account owner manages passwords in the Supabase dashboard. Self-sign-up must also be disabled in the Supabase dashboard (Authentication → Sign In / Providers → "Allow new users to sign up"), since the anon key can call the sign-up API directly
  — `src/contexts/AuthContext.tsx`, `src/components/AuthDialog.tsx`
- The web build's CSP allowed `'unsafe-inline'` scripts and still allowlisted `generativelanguage.googleapis.com`, and Cloudflare Pages served no security headers. Both are removed from the meta CSP, and a new `public/_headers` sets the CSP with `frame-ancestors 'none'`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy` and HSTS (starting at `max-age=300`)
  — `index.html`, `public/_headers` (new)
- Updated `react-router-dom` to 6.30.6 (open redirect leading to XSS, GHSA-jjmj-jmhj-qwj2), `express` to 5.3.0 and `mysql2` to 3.24.6, and overrode transitive `body-parser` (>=2.4.0) and `qs` (>=6.16.1). The remaining `react-router` and `zod` advisories need major upgrades
  — `package.json`, `pnpm-workspace.yaml`, `pnpm-lock.yaml`
- The CSV export formula guard now also prefixes values starting with a tab or carriage return
  — `src/utils/exportUtils.ts`, `src/utils/exportUtils.test.ts`
- `ai-proxy` Edge Function accepted requests from any origin (`Access-Control-Allow-Origin: "*"`) with no auth check, letting any site consume the project's Gemini quota. Replaced the wildcard with an origin allowlist (production domain, Cloudflare Pages default + branch-preview domains, local dev, the Electron `app://localhost` origin); requests from other origins now get a 403 before any model call is made. Auth wasn't made a hard requirement since the AI summary feature is also used in guest (unauthenticated) mode
  — `supabase/functions/ai-proxy/index.ts`
- CSV export (`exportToCSV`) wrote task fields directly into quoted cells with no formula-injection guard, so a task title/description/project/client starting with `=`, `+`, `-`, or `@` would open as a live formula in Excel/Sheets on import. Cells matching that pattern are now prefixed with a leading `'` before quoting; `parseCSVImport` strips the same prefix on re-import so round-tripping an exported CSV restores the original value
  — `src/utils/exportUtils.ts`, `src/utils/exportUtils.test.ts`
- Supabase data caches (`getCachedProjects`/`getCachedCategories`/`getCachedClients`) were keyed only by a TTL, not by `user.id`, so a future code path reading the cache outside the auth-gated load flow could serve one user's cached data to another. Cache entries are now tagged with the `user.id` they were populated for and a lookup for a different user is treated as a miss
  — `src/lib/supabase.ts`, `src/lib/supabase.test.ts` (new), `src/services/supabaseService.ts`, `src/services/supabaseService.test.ts`
- `.env.example` documented client-side `VITE_ANTHROPIC_API_KEY`/`VITE_GEMINI_API_KEY` variables that are never read anywhere in `src/` (the AI proxy reads a server-side `GEMINI_API_KEY` Supabase Function secret, not a client env var) — removed the misleading lines and pointed at the correct `supabase secrets set` setup instead
  — `.env.example`
- Electron auto-updater downloaded and self-installed unsigned binaries from GitHub Releases on every launch (`autoDownload`/`autoInstallOnAppQuit` both `true`, no electron-builder signing config for either platform). Downloading now requires explicit user consent via a dialog shown on the `update-available` event; failed update checks are persisted to a disk-backed state file and back off exponentially (1h, doubling up to a 24h cap) instead of retrying — and failing — on every single launch
  — `electron/updater.ts`, `electron/updater.test.ts` (new)
- Electron `BrowserWindow` relied on the version-dependent default for `webPreferences.sandbox` instead of setting it explicitly, despite using a `contextBridge` preload with no Node API exposure in the renderer. Also switched the Mac menu's "Window" submenu to Electron's `windowMenu` role, matching its own recommended default template
  — `electron/main.ts`, `electron/menu.ts`

### Fixed

- The Weekly Report's **Print or PDF**, **Copy**, and downloads work in the Mac app. Printing was missing a permission, macOS cancels ordinary web downloads in the app, and copying now uses the system clipboard. Downloads there, and on Windows, open a Save dialog. The same goes for **Download** in Settings → Your data. If printing, copying, or saving fails, the app now says so. **File → Print…** (Cmd/Ctrl+P) is new there, and prints the page you're on, or just the report on the Weekly Report
  — `src-tauri/src/text_output.rs` (new), `src-tauri/src/menu.rs`, `src/components/KeyboardShortcutsDialog.tsx`, `src-tauri/src/lib.rs`, `src-tauri/{Cargo.toml,Cargo.lock}`, `src-tauri/capabilities/desktop.json`, `src/lib/textOutput.ts` (new), `src/lib/tauriElectronApiShim.ts`, `src/components/report/WrittenReport.tsx`, `src/components/settings/DownloadTime.tsx`
- On phones, the running task now shows above the tabs right away when the app opens or reloads on a page other than the Dashboard. It used to stay hidden until you changed pages. The navigation also stays in place the first time a page loads
  — `src/App.tsx`
- Changing a task's details and its times in Edit task at once now saves both. The times used to be saved over the new details
  — `src/contexts/TimeTrackingContext.tsx` (`adjustTaskTime`), `src/components/TaskEditDialog.tsx`
- Editing a task no longer removes its project when that project has since been deleted
  — `src/components/TaskEditDialog.tsx`
- An archived day always ends when its last task ends. The end used to be kept from when **End day** was pressed, so it missed changes made to the tasks afterwards
  — `src/contexts/TimeTrackingContext.tsx` (`postDay`)
- **Smaller fixes from the December review.** Desktop backups include initiatives, and restoring an older backup leaves the ones you have alone. The app's fonts work offline and are less than half the size. The app no longer downloads about 7 MB of store screenshots and large icons for offline use. The starting categories and projects use the app's own colors (saved ones keep theirs), and the installed app loses its blue and purple line and blue title bar
  — `src/services/localStorageService/recovery.ts`, `src/contexts/TimeTrackingContext.tsx`, `src/components/DataRecoveryDialog.tsx`, `public/fonts/`, `src/index.css`, `vite.config.ts`, `src/config/{categories,projects}.ts`, `public/{pwa.css,site.webmanifest}`, `index.html`
- **An old device no longer overwrites newer work.** Saving and reconnecting send only what changed on that device, instead of the whole archive, board, projects, categories, and to-dos. Before, a device left open for a while could undo edits made elsewhere and bring back deleted days and board tasks. Two devices with the same day open keep each other's new tasks, and returning to the app shows them. **Unsaved changes** now shows only when something hasn't been saved, including board tasks and initiatives that failed to save, which are sent again with the next save. Reconnecting with nothing changed makes no Supabase calls
  — `src/services/savedRows.ts` (new), `src/services/supabaseService.ts`, `src/contexts/TimeTrackingContext.tsx`
- **Accessibility and layout fixes from the December review.** The to-do button, the Dashboard's info buttons, the search dialog, and the boxes in checklists have names for screen readers, the Day complete and Page not found pages have headings, and each page has one main landmark. Unfinished Work Day no longer has a Close button that did nothing. On a phone on its side, the running task no longer covers the links in the sidebar, and the Tasks table fits, with its More buttons in view. Add Initiative keeps its buttons in view while the fields scroll, lists that mix bullets and checkboxes keep their bullets beside the text, and the search list uses the whole screen on phones
  — `src/App.tsx`, `src/pages/{Index,NotFound}.tsx`, `src/components/{CommandPalette,MarkdownDisplay,StaleDayDialog,InitiativeDialog,TaskTable,DaySummary}.tsx`, `src/styles/{navigation,tasks,markdown}.css`
- **The open day is safer.** If your time can't be loaded, for example when you open the app offline while signed in, the app says so, with **Try again**, and saves nothing until it loads. Before, it showed an empty day and could save that over the real one. Save and sign-out now notice when only the open day couldn't be saved, starting or changing a task says so when it can't be saved, and work left on the device by a failed save shows up again after a reload. Reopening an archived day asks first when you have an ended day you haven't posted, and **Discard Day** asks first and says what is lost. A day posted after a reload ends when its last task did, not when you posted it
  — `src/contexts/TimeTrackingContext.tsx` (`saveDay`, `loadFailed`, `retryLoad`), `src/components/{LoadFailed,DiscardDayButton}.tsx` (new), `src/App.tsx`, `src/components/{SyncStatus,DaySummary,StaleDayDialog}.tsx`, `src/pages/Archive.tsx`, `src/contexts/OfflineContext.tsx`
- **Menus stay clear of a dock on the side of the screen**, as on an iPhone Duo. Opening a menu no longer widens the page under the dock, and menus, popovers, and lists keep 8px from the edge of the screen or whatever covers it. The phone More panel and its account menu also stop short of the dock
  — `src/hooks/useSafeAreaPadding.ts` (new), `src/components/ui/{dropdown-menu,context-menu,popover,select}.tsx`, `src/components/MobileNav.tsx`, `public/pwa.css`
- **Bullets and numbers show in task descriptions and day notes.** Lists had no markers, and in the Archive, on the board, and in previews an empty line sat between every item. Lists, nested lists, and checklists now look right everywhere, archived days are much shorter, checklist boxes in notes are no longer oversized on phones, and links are underlined
  — `src/styles/markdown.css` (new), `src/components/MarkdownDisplay.tsx`, `src/styles/{today,archive}.css`
- **Printed Weekly Reports have their bullets back, without the wide gaps.** Lists printed with no bullets or numbers, and an empty line sat between every item. Lists, nested lists, and paragraphs now print evenly spaced, so a typical report fits on one page instead of two
  — `public/print.css`, `src/components/ReportPrintDocument.tsx`
- **Category descriptions are saved to your account.** The database had no field for them, so they were gone on the next load. **Run `supabase/migrations/20261225_category_description.sql` on existing Supabase projects**; until then categories keep saving without them. No extra Supabase calls once it has run. The self-hosted SQL backend adds the column on startup
  — `src/services/supabaseService.ts`, `supabase/schema.sql`, `supabase/migrations/20261225_category_description.sql` (new), `server/{schema,seed}.ts`, `server/repositories/categories.ts`
- **Adding or editing a category saves it right away.** The save sent the list from before the change, so a new or edited category could be gone on the next load
  — `src/contexts/TimeTrackingContext.tsx` (`categoriesRef`)
- **Renaming a project or client no longer cuts its past work loose.** Tasks store the names of their project and client, so after a rename, past tasks showed no revenue and invoices missed them. Past tasks, today's tasks, board tasks, and saved reports now follow the new name. Two projects, or two clients, can't be given the same name any more, and a rename that doesn't reach the account says so. No new Supabase calls and no schema changes
  — `src/contexts/TimeTrackingContext.tsx` (`updateProject`, `renameClientEverywhere`, `forceSyncToDatabase` saves projects before timed tasks), `src/components/{ProjectDialog,ClientDialog}.tsx`, `src/hooks/useReportStorage.ts` (`renameReportProject`), `src/utils/settingsUtils.ts` (`isNameTaken`)
- Archived projects stay archived when you're signed in, on every device. The database had no field for it, so they came back as active. **Run `supabase/migrations/20261224_project_archived.sql` on existing Supabase projects**; until then projects keep saving without it. No extra Supabase calls
  — `src/services/supabaseService.ts`, `supabase/schema.sql`, `supabase/migrations/20261224_project_archived.sql` (new)
- Two Supabase migrations the docs name were ignored by Git and never in the repository: initiative start dates and board task links. Both are now included, and new databases get the client address and contact columns
  — `.gitignore`, `supabase/schema.sql`, `supabase/migrations/{20261110_initiative_start_date,20261222_planned_task_initiative}.sql`
- A client that can't be saved to your account now says so instead of "Client saved", and the change is undone in the app. On load, one client that can't be saved no longer keeps categories, to-dos, and board tasks from showing. **Databases set up before June 2026 need `supabase/migrations/20260609_clients_address_contact.sql`**, or every client save is refused
  — `src/components/ClientDialog.tsx`, `src/components/settings/ProjectsTab.tsx`, `src/contexts/TimeTrackingContext.tsx`
- Renaming a client now renames it on its projects too. They used to keep the old name, so the old client came back the next time the app loaded
  — `src/components/ClientDialog.tsx`
- Downloading picked dates includes the last day. It used to stop at midnight, so that day was left out, and dates could shift by a day outside UTC
  — `src/utils/settingsUtils.ts` (`getDownloadSpan`), `src/components/settings/DownloadTime.tsx`
- "Clear All Data" didn't clear everything: the open day was saved again as the page closed, and desktop backups stayed. It is now **Delete everything**, removes both, and only shows without an account, since it never touched account data
  — `src/services/localStorageService/clearLocalData.ts` (`eraseThisDevice`), `src/components/settings/DataTab.tsx`
- On phones the More panel covered the sign-out dialog's buttons, so they worked but couldn't be seen
  — `src/components/SignOutDialog.tsx`
- **Weekly Report: Previous and custom dates.** Previous did nothing on the first press when the current week had tracked time. Custom dates started and ended a day early in time zones west of UTC, and to-dos finished on the last day were left out. Reports for custom dates also no longer share a slot with the week that starts the same day
  — `src/utils/reportWeeks.ts`, `src/utils/reportUtils.ts` (`groupByDateRange`), `src/hooks/useReportStorage.ts` (`adoptOldRangeReports`)
- The Archive's category filter now finds days. It compared category names with ids, so picking a category always showed no results
  — `src/pages/Archive.tsx`
- Editing an archived day that ran past midnight no longer moves its after-midnight times to the day before
  — `src/utils/archiveDraft.ts`
- **Archive: a task you added is no longer lost, and saves say so.** Adding a task to an archived day and then saving another edit without closing the day deleted the added task. After a save, the editor now shows **Saved** with the time instead of still warning about unsaved changes. Save Changes also keeps what you typed in an open task row, opening another task no longer drops it, closing or restoring a day with unsaved changes asks first, a new task that fails to save stays in the form with an error, and clearing a day's notes is now saved for signed-in users. No schema changes and no extra Supabase calls
  — `src/components/{ArchiveEditDialog,ArchivedTaskRow}.tsx`
- **Keyboard focus is no longer lost when a dialog closes.** Closing a create, edit, or delete dialog sent focus to the top of the page; it now returns to the button that opened it
  — `src/components/ReturnFocus.tsx` (new), `src/components/{FormDialog,DeleteConfirmationDialog,CommandPalette,PlannedTaskActions}.tsx`
- Pages with wide tables no longer stretch past the screen on phones. The Archive page was about 100px too wide; its table now scrolls inside the card
  — `src/App.tsx`
- Closing the command palette puts focus back where it was instead of at the top of the page
  — `src/components/CommandPalette.tsx`
- Colors that had silently disappeared are back: the running task's "Active" badge (it was white on white), badge fills, the timeline's Today line, status icons, and success messages. 54 classes used numbered Radix colors that the theme no longer defines. `pnpm check:design-tokens` now rejects them instead of recommending them
  — `scripts/check-design-tokens.mjs`, `src/lib/checkDesignTokens.test.ts` (new), `src/components/TaskItem.tsx`, `src/components/PlannedTaskCard.tsx`, `src/components/InitiativeTimeline.tsx`, `src/components/ExportDialog.tsx`, `src/components/SyncStatus.tsx`, `src/components/DaySummary.tsx`, and five other components
- The archive editor's "End time must be after start time" message still appears when Save Changes opens a collapsed day summary under React 19
  — `src/components/ArchiveEditDialog.tsx`
- Screen readers announce the Tasks filter button as "Filter 2 active" instead of "Filter 2active"
  — `src/components/KanbanBoardControls.tsx`
- **Task forms work on small screens with the keyboard open.** On very short screens (iPhone Duo's outer display leaves about 270px) the stacked Start Task / Cancel buttons covered the field being typed in. In every full-screen dialog the footer buttons now share one row (wrapping only when they don't fit, main action on top), the focused field scrolls clear of the footer when the keyboard opens or focus moves, a failed submit brings the title and its error back into view, and the panel resizes with the keyboard instead of animating behind it. On phones, Start New Task no longer opens the keyboard by itself when there are board tasks to pick from, so the "From board task" picker stays in view
  — `src/components/ui/full-screen-panel.tsx` (`revealField`, `panelProps`), `src/components/ui/dialog.tsx`, `src/components/ui/alert-dialog.tsx`, `src/hooks/useTaskTitleField.ts`, `src/components/FormDialog.tsx` (`openWithoutFieldFocus`), `src/components/TaskFormFields.tsx` (`autoFocusTitle`), `src/components/NewTaskForm.tsx`
- Deleting an initiative, undoing that, or editing an archived day's times could remove every other board task from storage in guest mode and on the self-hosted SQL backend, because only the changed tasks were passed to a save that replaces the whole list. These saves now use the new `upsertPlannedTasks`, which leaves other tasks alone. Supabase accounts were not affected
  — `src/services/dataService.ts`, `src/services/localStorageService/plannedTasks.ts`, `src/services/sqlApiService.ts`, `src/services/supabaseService.ts`, `src/contexts/TimeTrackingContext.tsx`
- Editing a board task without changing its project no longer resets its client to the project's client
  — `src/components/PlannedTaskDialog.tsx`
- Day stats no longer lose hours: tasks missing a project or category were counted in `hoursWorked` but in neither `billableHours` nor `nonBillableHours`, so the split did not add up. Unclassified tasks now count as non-billable, so `billableHours + nonBillableHours` always equals `hoursWorked`, consistently across `getDayStats`, `getBillableHoursForDay`, and `getNonBillableHoursForDay`
  — `src/utils/calculationUtils.ts`, `src/utils/calculationUtils.test.ts`
- Archiving a day on one device no longer lets another device destroy it. A device holding a stale copy of the day (e.g. the iPhone PWA resumed after the day was archived on desktop, or a leftover signed-in crash copy uploaded on load) used to re-save the old day, which flipped the archived task rows back to current; choosing "Discard Day" on the resulting "Unfinished Work Day" prompt then deleted them from the archive. Now `saveCurrentDay` refuses (writing nothing) when any incoming task is already archived, the stale crash copy is dropped instead of uploaded, the prompt opens only after the day is checked against the server, returning to the app re-checks an open day (at most every 30s), and Discard re-checks first and never touches archived data. Restoring an archived day now persists the move (archive record removed, then saved as the current day)
  — `src/services/supabaseService.ts`, `src/services/currentDayErrors.ts` (new), `src/contexts/TimeTrackingContext.tsx`

- The mobile sidebar could not be closed. Its sheet filled the whole screen (the sheet's `w-full` survived the class merge because `tailwind-merge` 2 did not understand `w-(--sidebar-width)`), leaving no overlay to tap, its Close button was hidden, and tapping a link left it over the new page. It is now 18rem wide, shows its Close button, closes on outside tap, Escape, and navigation, and respects the safe areas
  — `src/components/ui/sidebar.tsx`, `src/components/AppSidebar.tsx`, `src/components/ui/sheet.tsx`
- The bottom navigation grew to about 118px tall in an installed iOS PWA (but looked normal in Safari) because the safe-area inset was applied as padding on all four sides; it now offsets only the bottom edge
  — `src/components/MobileNav.tsx`
- The page header's actions overflowed on narrow screens, widening the whole page so "New Task" was clipped and content was pushed off screen; the header now wraps
  — `src/App.tsx`
- The first tap or click on a form's submit button could be lost: blur validation showed an error that shifted the layout between press and release (reproduced on a phone, and on desktop with human-speed clicks, where the Client dialog fired no submit event). The form now fills the panel on phones so the footer stays at the bottom, and the shell prevents `mousedown` on its buttons so pressing them does not blur the focused field
  — `src/components/FormDialog.tsx`
- "Add task" in the In Progress, Blocked, or Done column created a To Do task because `addPlannedTask` ignored the column; it now takes an optional status
  — `src/contexts/TimeTrackingContext.tsx`, `src/components/PlannedTaskDialog.tsx`
- The Description textarea in both task forms had no accessible name (its label pointed at an `id` that did not exist), selects carried `aria-label`s that did not match their visible labels, and the Preview tab was disabled when empty
  — `src/components/TaskFormFields.tsx`
- Icon-only header and row buttons ("Add Project", "Add Client", "Add Category", "Edit", "Archive", "Restore", "Delete", ...) hid their text with `hidden sm:block`, leaving them unnamed to screen readers on phones; they now use `sr-only sm:not-sr-only`
  — `src/components/ClientManagement.tsx`, `src/components/ArchiveItem.tsx`, `src/components/TaskItem.tsx`, `src/components/ArchiveEditDialog.tsx`, `src/pages/ProjectPlanning.tsx`, `src/pages/Categories.tsx`, `src/pages/ProjectList.tsx`
- A deployment without Supabase credentials rendered a blank page (`createClient("", "")` threw at import), despite local-storage-only mode being documented; the test setup always injected fake credentials, which hid it. Regression test imports the real module with the variables cleared
  — `src/lib/supabase.ts`, `src/lib/supabase.unconfigured.test.ts` (new)
- The empty-state "Start Tracking Time" link on the Archive page nested a button inside a link
  — `src/pages/Archive.tsx`

- Task Board category badges always used white text, which was unreadable on light category colors. Text is now black or white, whichever has the higher WCAG contrast against the category color
  — `src/components/PlannedTaskCard.tsx`, `src/utils/colorUtils.ts` (new)
- Task Board category filter listed raw category ids (e.g. `project-management`) instead of names
  — `src/components/KanbanBoard.tsx`, `src/components/KanbanBoardControls.tsx`
- Task Board "Priority" sort removed: nothing ever set a non-default priority, so it always sorted oldest-first. Saved `priority` choices now load as "Oldest first"
  — `src/hooks/useTaskBoardView.ts`, `src/components/KanbanBoardControls.tsx`
- A saved Task Board filter that no longer matched any task (deleted task, renamed project) left every column showing "No tasks" with no hint why. Such filters are reset once data loads; when filters hide everything, a "No tasks match the current filters" notice with a Clear button and a "Showing X of Y" count appear
  — `src/components/KanbanBoard.tsx`, `src/components/KanbanBoardControls.tsx`, `src/components/KanbanColumn.tsx`
- Signing out never copied account data to the device: `migrateToLocalStorage()` ran after `supabase.auth.signOut()` had ended the session, so it failed with "User not authenticated". `AuthContext` now runs a registered `setBeforeSignOut` handler while the session is still valid, and `TimeTrackingContext` uses it to copy the data when the user chooses "Keep a copy". After a session expiry the copy is still attempted, but only logs a warning on failure. The copy gets at most 5 seconds (`BEFORE_SIGN_OUT_TIMEOUT_MS`) before sign-out proceeds, so a slow or stalled network can't leave the user signed in
  — `src/contexts/AuthContext.tsx`, `src/contexts/TimeTrackingContext.tsx`, `src/contexts/AuthContext.test.tsx` (new)
- "Continue without account" in the sign-in dialog was a submit button, so with both fields filled it signed the user in instead of staying in guest mode. It is now `type="button"` and labeled "Use on device"
  — `src/components/AuthDialog.tsx`, `src/components/AuthDialog.test.tsx` (new)
- AI summaries failed in the Tauri desktop and iOS builds because `ai-proxy` rejected `tauri://localhost` and `http://tauri.localhost` (the allowlist still had Electron's `app://localhost`). Proxy errors now show readable messages instead of an API-key error
  — `supabase/functions/ai-proxy/index.ts`, `src/hooks/useReportSummary.ts`, `src/hooks/useReportSummary.test.ts`
- Client address and email links are now URL-encoded, so an address containing `&` or `#` no longer breaks the Google Maps link
  — `src/components/ClientManagement.tsx`
- Invoice export no longer uses a native `alert()`; an inline hint explains why the Export button is disabled until a client and date range are chosen
  — `src/components/ExportDialog.tsx`
- Deleting the active task used to leave the day with no running task and no way to resume the one before it. `deleteTask` now surfaces an "Resume previous task?" prompt on the Dashboard when the deleted task was active and an earlier task exists, letting the user resume it (via new `reopenTask`, which clears its `endTime`/`duration` and makes it current again) or start a new task instead
  — `src/contexts/TimeTrackingContext.tsx`, `src/pages/Index.tsx`
- Manually editing a current-day task's end time (via `TaskEditDialog`) no longer leaves a linked planned task's "Time Spent" stale. `adjustTaskTime` previously updated only the day task's own `duration`; it now also calls `accumulatePlannedTaskTime` so the planned task's `timeSpent` and matching `timeEntries` duration resync to the edited time
  — `src/contexts/TimeTrackingContext.tsx`, `src/contexts/TimeTracking.test.tsx`
- Archive editors now reject an end time before the start time instead of silently saving a zero-length task. `ArchivedTaskRow` and the Add Task form in `ArchiveEditDialog` show an inline `role="alert"` message, set `aria-invalid`/`aria-describedby` on the end-time input, and disable Save/Add Task until corrected; the day summary form rejects it through its zod schema, and Save Changes reopens a collapsed summary editor so the error is visible. Equal start and end times remain allowed because 15-minute rounding can collapse a short task to zero length. New shared `isEndBeforeStart` and `END_BEFORE_START_MESSAGE` in `timeUtil`; `TimePicker` accepts `aria-invalid`
  — `src/utils/timeUtil.ts`, `src/components/ArchivedTaskRow.tsx`, `src/components/ArchiveEditDialog.tsx`, `src/components/ui/scroll-time-picker.tsx`, `src/components/ArchivedTaskRow.test.tsx`, `src/components/ArchiveEditDialog.test.tsx`, `src/utils/timeUtil.test.ts`
- Task durations and a day's end time can no longer go negative. `endDay` rounds the end time to 15 minutes while a running task's start is unrounded, so ending a day shortly after starting a task (e.g. task started 9:20, day ended 9:21 → rounded to 9:15) produced a negative task duration and an end time before the task began. `endDay` now never ends earlier than the day start, the running task's start, or the latest recorded task end. Every duration subtraction (task end, `beginTask`, `adjustTaskTime`, planned-task completion, archive task edit/add) goes through a new zero-floored `elapsedMs` helper, and `adjustTaskTime` collapses an end-before-start edit to a zero-length task. Stored negative values from earlier versions are ignored by the day/period/hours/revenue calculations and display as zero in `formatDuration`/`formatDurationLong`
  — `src/utils/timeUtil.ts`, `src/utils/calculationUtils.ts`, `src/utils/reportUtils.ts`, `src/contexts/TimeTrackingContext.tsx`, `src/components/ArchivedTaskRow.tsx`, `src/components/ArchiveEditDialog.tsx`, `src/contexts/TimeTracking.test.tsx`, `src/utils/timeUtil.test.ts`, `src/utils/calculationUtils.test.ts`
- Editing a current-day task's start time no longer leaves the day starting after its own first task: `adjustTaskTime` now pulls `dayStartTime` earlier when a task is moved before it (moving a task later leaves the day start alone). It also now persists the change through `saveCurrentDay` like the other task mutations, instead of only flagging unsaved changes and waiting for the next sync
  — `src/contexts/TimeTrackingContext.tsx`, `src/contexts/TimeTracking.test.tsx`
- Archived-day editing (`ArchiveEditDialog`, `ArchivedTaskRow`) had several accessibility gaps and unmemoized re-render/re-parse patterns. The "Restore" button no longer grabs focus via `autoFocus` when the dialog opens, letting Radix's default dialog focus behavior take over instead of landing keyboard focus on a state-changing action before the user has read anything. The day-summary and per-task edit toggles now announce their expanded/collapsed state via `aria-expanded`/`aria-controls`. The tasks table's header cells gained `scope="col"` and the table itself an accessible name tied to the day being edited. Per-task delete now requires a same-row Confirm/Cancel step instead of removing the row on a single click, matching the destructive-action pattern used elsewhere (the task isn't persisted until "Save Changes," so this doesn't need the full undo-toast machinery). On the performance side, the day/task dirty-check (`tasksChanged`) and the `handleTaskSave`/`handleTaskDelete`/toggle-expand callbacks are now memoized (`useMemo`/`useCallback`), and `ArchivedTaskRow`/`MarkdownDisplay` are wrapped in `React.memo`, so expanding one task row no longer re-renders every sibling row or re-parses unrelated markdown
  — `src/components/ArchiveEditDialog.tsx`, `src/components/ArchiveEditDialog.test.tsx`, `src/components/ArchivedTaskRow.tsx`, `src/components/ArchivedTaskRow.test.tsx`, `src/components/MarkdownDisplay.tsx`
- `endDay` persisted the exact clock-out timestamp instead of rounding it to the nearest 15 minutes the way `startDay` already rounds the day's start time, so the archived day's `endTime` (and the last task's mirrored `endTime`) kept its raw seconds-precise value while `ArchiveEditDialog`'s Tasks table and day-summary form independently rounded the same values for display — producing a visible mismatch between the "posted"/persisted end time and what the edit dialog showed. `endDay` now rounds the effective end time at the source, so archived data and its display agree
  — `src/contexts/TimeTrackingContext.tsx`, `src/contexts/TimeTracking.test.tsx`
- PWA manifest was duplicated three ways: `public/manifest.json` was an orphaned copy nothing linked to, and VitePWA's `manifest` option in `vite.config.ts` generated a second `manifest.webmanifest` that got injected into `dist/index.html` alongside the hand-maintained `<link rel="manifest" href="/site.webmanifest">`, leaving two manifest links in the built page. The actually-used `site.webmanifest` also pointed at screenshot files that don't exist (`desktop-1.png`/`mobile-1.png`). Deleted the orphaned JSON, set `manifest: false` on the VitePWA plugin, and fixed `site.webmanifest`'s screenshot list to reference the real files
  — `public/manifest.json` (removed), `public/site.webmanifest`, `vite.config.ts`
- `public/web-app-manifest-192x192.png`/`512x512.png` were byte-identical duplicates of `public/icons/icon-192x192.png`/`icon-512x512.png`. Removed the top-level duplicates and pointed the manifest's icons at `icons/`
  — `public/web-app-manifest-192x192.png` (removed), `public/web-app-manifest-512x512.png` (removed), `public/site.webmanifest`
- Removed dead code found during a PWA/`index.css` audit: `src/components/UpdateNotification.tsx` was never imported (superseded by `PwaUpdatePrompt.tsx`); `public/pwa.css` had its mobile input touch-target rule duplicated three times plus several classes with zero references anywhere in the app (`.mobile-nav-ios`, `.landscape-compact`, `.touch-target`, `.pwa-loading`/`@keyframes pulse`, `.offline-badge`, `.browser-only`, `.mobile-viewport`); `src/index.css` had an empty `@layer utilities {}` block and unused utilities referencing undefined custom properties (`.text-inverted-foreground`/`--inverted-foreground`, `-mx-(--card-spacing)`/`--card-spacing`, `.bg-foreground-destructive`, `.text-foreground-destructive`)
  — `src/components/UpdateNotification.tsx` (removed), `public/pwa.css`, `src/index.css`
- Clicking "Restart Now" on the Electron update-ready dialog silently did nothing on macOS, forcing users to reinstall manually. Root cause: Squirrel.Mac (the native updater `quitAndInstall()` hands off to) refuses to apply an update unless the app is code-signed, and these builds are intentionally unsigned (issue #220) — the resulting failure was only logged to console via the generic `error` handler. `quitAndInstall()` is now tracked as in-flight, and an `error` event while installing shows a dialog explaining the automatic install failed with a button to open the GitHub Releases page for a manual install, instead of failing with no visible feedback
  — `electron/updater.ts`, `electron/updater.test.ts`
- Keyboard users had no way to bypass the sidebar navigation to reach main content, requiring a full tab through every nav item on each page. Added a "Skip to content" link, visually hidden until focused, as the first focusable element in the app shell; it jumps to a new `<main id="main-content">` wrapper around the routed page content
  — `src/App.tsx`
- Tooltip content (`TooltipContent`) rendered inline in the DOM instead of through a Radix `Portal`, so opening a tooltip on hover (e.g. the Edit/Delete buttons) pushed the trigger button sideways. Wrapped `TooltipContent` in `TooltipPrimitive.Portal` so it renders outside the trigger's layout flow
  — `src/components/ui/tooltip.tsx`
- Accessibility gaps in modal, keyboard, and live-region flows: `AuthDialog` rebuilt on the shadcn `Dialog` primitive instead of a raw overlay `div`, giving it `role="dialog"`, `aria-modal`, a focus trap, Escape-to-close, and focus return; `UserMenu`'s fake `<a onClick>` sign-in link (no `href`, not keyboard-activatable as a link) replaced with a shadcn `Button`; `TaskItem` gained a visually-hidden `aria-live="polite"` region announcing only start/stop transitions (not the per-second duration tick) plus a focusable, `tabIndex`-able long-press context-menu trigger; `PlannedTaskCard`'s long-press context-menu trigger got the same `tabIndex` fix; `Settings`'s Projects/Clients/Categories/Archived Days nav rows switched from `<a href>` to `react-router-dom`'s `Link` so they navigate via the SPA router instead of forcing a full page reload
  — `src/components/AuthDialog.tsx`, `src/components/UserMenu.tsx`, `src/components/TaskItem.tsx`, `src/components/PlannedTaskCard.tsx`, `src/pages/Settings.tsx`, `src/pages/Settings.test.tsx`

- Cross-device data loss in Supabase sync: `saveProjects`/`saveCategories`/`saveTodos`/`savePlannedTasks`/`saveClients`/`saveArchivedDays` used to diff the in-memory array against the server and delete any row missing from it, so a stale snapshot on one device (e.g. after another device added data) silently deleted that data on the next bulk save. These bulk saves are now upsert-only; deletion is an explicit, single-row operation (new `deleteProject`, `deleteCategory`, `deleteTodo` methods on `DataService`) triggered only by direct user action, mirroring the existing `upsertClient`/`deletePlannedTask` pattern. Removed the now-invalid `verifyArchivedDataIntegrity` count check, which assumed the local snapshot was authoritative
  — `src/contexts/TimeTrackingContext.tsx`, `src/services/dataService.ts`, `src/services/supabaseService.ts`, `src/services/localStorageService/categories.ts`, `src/services/localStorageService/projects.ts`, `src/services/localStorageService/todos.ts`, `src/services/localStorageService/index.ts`, `src/services/supabaseService.test.ts` (new)

- Accessibility issues from review: `CardTitle` now renders a semantic `<h3>` instead of a `<div>`; key dialogs (`StartDayDialog`, `ArchiveEditDialog`, `ExportDialog`) auto-focus their first interactive field on open; persistent icon-only buttons (task/project edit & delete, archive restore/edit, todo delete/clear, duplicate/remove backdated task row) now have a `Tooltip` alongside their existing `aria-label`; archive and client list rows show a spinner and disable their action button while an archive/restore mutation is in flight (matching the existing pattern in `ProjectManagement`/`CategoryManagement`), and CSV import in `ExportDialog` does the same; `ProjectSheet`, `ClientSheet`, and `CategorySheet` gained the same saving-state spinner/disabled-button treatment. `ProjectSheet` and `ArchiveEditDialog`'s day-edit form were migrated from HTML5 `required`/`alert()` validation to React Hook Form + Zod, giving inline field-level error messages
  — `src/components/ui/card.tsx`, `src/components/StartDayDialog.tsx`, `src/components/ArchiveEditDialog.tsx`, `src/components/ExportDialog.tsx`, `src/components/TaskItem.tsx`, `src/components/ArchiveItem.tsx`, `src/components/ProjectManagement.tsx`, `src/components/TaskTrackingPanel.tsx`, `src/components/BackdatedEntryDialog.tsx`, `src/components/ClientManagement.tsx`, `src/components/ProjectSheet.tsx`, `src/components/ClientSheet.tsx`, `src/components/CategorySheet.tsx`, `src/components/TaskItem.test.tsx`

- Electron quit-flush disk backup no longer fires its "done" ack on a fire-and-forget basis — `useElectronBackup`'s `writeBackup` now returns the IPC write result so the quit-flush callback can `await` it, and a failed write (disk full, permissions, unwritable `userData`) surfaces a destructive toast (mirroring the existing localStorage write-failure toast) instead of failing silently. Added regression coverage for the `backup:write` IPC handler's error path and the `before-quit-flush` timeout fallback closing the window even when the renderer never acks
  — `src/hooks/useElectronBackup.ts`, `src/contexts/TimeTrackingContext.tsx`, `electron/main.test.ts` (new), `vite.config.ts`

- Electron disk backup did a full `readdir` plus per-file `stat`/`unlink` prune pass on every single `backup:write` call, and the two fire-and-forget call sites (manual sync, day-archiving) queued a fresh write/prune on every invocation with no coalescing — mashing manual sync could queue overlapping disk writes. Pruning now runs only every 5th write; the two non-quit-flush call sites go through a new debounced `writeBackupDebounced` that collapses rapid repeated calls into a single write of the latest snapshot (the quit-flush path is unaffected and still writes/awaits immediately)
  — `electron/main.ts`, `src/hooks/useElectronBackup.ts`, `src/contexts/TimeTrackingContext.tsx`, `electron/main.test.ts`, `src/hooks/useElectronBackup.test.ts`

- Mobile dropdowns (category, project, client, status pickers) now render a native `<select>` below the `768px` breakpoint instead of the Radix popover, so iOS/Android show their platform-standard full-screen picker. A new `ResponsiveSelect` wrapper branches on `useIsMobile()` and is shared across `NewTaskForm`, `ProjectSheet`, `BackdatedEntryDialog`, `PlannedTaskDialog`, and `TaskEditInArchiveDialog`; the desktop Radix `Select` is unchanged
  — `src/components/ui/responsive-select.tsx` (new), `src/components/NewTaskForm.tsx`, `src/components/ProjectSheet.tsx`, `src/components/BackdatedEntryDialog.tsx`, `src/components/PlannedTaskDialog.tsx`, `src/components/TaskEditInArchiveDialog.tsx`, `src/test-setup.ts`

- Release workflow's "Create GitHub Release" step failing with "Bad credentials" on every run, even after regenerating the `RELEASE_PAT` secret. Removed the PAT dependency entirely: the release is now created with the default `GITHUB_TOKEN`, and `electron-release.yml` switched from triggering on the `release: published` event (which GitHub Actions blocks for `GITHUB_TOKEN`-created releases, to prevent recursive workflow runs) to a `workflow_run` trigger that watches the Release workflow's completion and reads the published tag from a build artifact
  — `.github/workflows/release.yml`, `.github/workflows/electron-release.yml`

- Electron Release workflow's build step failing with `Error: GitHub Personal Access Token is not set, neither programmatically, nor using env "GH_TOKEN"` — `electron-builder` auto-detects `CI=true` and, seeing the `publish` block in `package.json`'s `build` config, tried to publish directly instead of just producing local artifacts (asset upload is already handled by the workflow's separate `softprops/action-gh-release` step). Added `--publish never` to the `electron:build` script
  — `package.json`

- Electron app requiring two Cmd+Q (or Quit-menu) attempts to fully close: the quit-flush handler intercepts each window's `close` event with `preventDefault()` so it can flush state before closing, but doing so aborts Electron's in-flight quit sequence, not just the window close. The first quit attempt therefore only closed the window and left the app running (macOS keeps a window-less app alive), requiring a second attempt with no window left to intercept. A new `before-quit` listener now records whether the close was triggered by a real quit request; once the flush completes, that case resumes with a fresh `app.quit()` instead of `win.close()`, so the app actually terminates on the first attempt. A plain click on the window's own close button (no quit intent) still just closes the window, preserving normal macOS behavior
  — `electron/main.ts`, `electron/main.test.ts`

### Added

- Planned task titles on `PlannedTaskCard` are now clickable, opening the same Edit Task sheet as the existing "Edit" menu action, instead of requiring the dropdown/context menu
  — `src/components/PlannedTaskCard.tsx`

- Global keyboard shortcuts for the web/PWA build and native menu accelerators for the Electron build: `N` (new task, Dashboard only), `Cmd/Ctrl+S` (save), `Cmd/Ctrl+K` (command palette — jump to any page or run an action), and `?` (keyboard shortcuts help). New Task uses a plain `N` in the web build rather than `Cmd/Ctrl+N` because Chrome/Firefox reserve that combination for opening a new browser window and never deliver it to page JS from a regular tab; Electron's native menu still uses `Cmd/Ctrl+N` since it isn't subject to that reservation. `N` is a no-op off the Dashboard route instead of silently navigating there — a new `notifyMenuAction`/`addMenuActionListener` pub-sub in `electronMenuActions.ts` lets the already-mounted Dashboard react to it directly, complementing the existing mount-time `consumePendingMenuAction` check used when a menu action navigates in from elsewhere. A new `CommandPalette` (built on the existing shadcn `Command`/`cmdk` primitives) and `KeyboardShortcutsDialog` (using the new shadcn `Kbd` component) surface the shortcuts; a keyboard icon in the page header also opens the help dialog. Electron's `save`/`command-palette`/`shortcuts-help` menu actions are dispatched over the existing `menu:action` IPC channel and handled by an extended `useElectronMenuActions`
  — `src/hooks/useKeyboardShortcuts.ts` (new), `src/components/CommandPalette.tsx` (new), `src/components/KeyboardShortcutsDialog.tsx` (new), `src/components/ui/kbd.tsx` (new), `src/lib/platform.ts` (new), `src/lib/electronMenuActions.ts`, `src/pages/Index.tsx`, `src/App.tsx`, `src/hooks/useElectronMenuActions.ts`, `electron/menu.ts`, `src/test-setup.ts`

- In-app data recovery UI for guest-mode backups — a new "Data Recovery" item in Settings (guest mode only) lists localStorage schema-mismatch sibling-key backups and, on the desktop build, Electron disk snapshots, with a preview of entity counts (archived days, projects, etc.) before restoring. Restoring writes the backup data back into the live storage keys (re-stamped with the current schema version) and reloads. New `ipcMain.handle("backup:list"/"backup:read")` pair (filename-pattern validated against path traversal) exposed via `electronAPI.listBackups`/`readBackup`
  — `electron/main.ts`, `electron/preload.ts`, `src/types/electron.d.ts`, `src/hooks/useElectronBackup.ts`, `src/services/localStorageService/recovery.ts` (new), `src/hooks/useDataRecovery.ts` (new), `src/components/DataRecoveryDialog.tsx` (new), `src/pages/Settings.tsx`

- Electron disk-based backup snapshots — a separate failure domain from localStorage for guest-mode desktop users. A new preload bridge (`contextBridge`) exposes `writeBackup`/`requestFlushBeforeQuit` to the renderer; the main process writes timestamped JSON snapshots to `userData/backups/` (pruned to the most recent 20) via `ipcMain.handle("backup:write", ...)`. Snapshots are written at the same existing critical-save events (`postDay`, `forceSyncToDatabase`) plus once more on the Electron `before-quit` lifecycle event, which `preventDefault()`s and waits (with a 3s timeout fallback) for the renderer to flush — covering force-quit/crash cases the DOM `beforeunload` listener can't catch. No-ops entirely on web/PWA builds
  — `electron/main.ts`, `electron/preload.ts` (new), `src/hooks/useElectronBackup.ts` (new), `src/types/electron.d.ts` (new), `src/contexts/TimeTrackingContext.tsx`, `vite.electron.config.ts`

- Undo toast for hard-delete actions — deleting a project, category, archived day, or planned task now shows a toast with an Undo action with an 8–10s grace window before the deletion is final, via a new `useUndoableDelete` hook. New context methods `restoreDeletedProject`, `restoreDeletedCategory`, `restoreDeletedArchivedDay`, `restoreDeletedPlannedTask` reinsert (and, for the two that persist immediately, re-persist) the deleted record with its original `id`
  — `src/hooks/useUndoableDelete.tsx` (new), `src/contexts/TimeTrackingContext.tsx`, `src/components/ProjectManagement.tsx`, `src/components/CategoryManagement.tsx`, `src/components/ArchiveEditDialog.tsx`, `src/components/PlannedTaskCard.tsx`

### Fixed

- localStorage schema-mismatch handling no longer silently destroys data — `backupStaleKey` copies the stale blob to a sibling `${key}_v{old}_backup_{timestamp}` key before clearing it, instead of a bare `removeItem`
  — `src/services/localStorageService/utils.ts`, `src/services/localStorageService/currentDay.ts`, `src/services/localStorageService/archivedDays.ts`

- localStorage write failures (e.g. `QuotaExceededError`) are now surfaced to the user via a destructive toast instead of being silently swallowed in a console-only catch block. All 7 `save*` functions route through a new `writeVersioned` helper that returns `{ ok, error }` instead of throwing, with a debounce so a single failed bulk sync doesn't spam multiple toasts
  — `src/services/localStorageService/utils.ts`, `src/services/localStorageService/currentDay.ts`, `src/services/localStorageService/archivedDays.ts`, `src/services/localStorageService/categories.ts`, `src/services/localStorageService/clients.ts`, `src/services/localStorageService/plannedTasks.ts`, `src/services/localStorageService/projects.ts`, `src/services/localStorageService/todos.ts`

### Added

- Framer Motion animations on app-layer components — task list add/delete (`AnimatePresence` + `layout` reflow), active-task scale/ring transition, PWA update/install prompt slide in/out, and a `layoutId`-based sliding active indicator on the mobile nav
  — `src/pages/Index.tsx`, `src/components/TaskItem.tsx`, `src/components/PwaUpdatePrompt.tsx`, `src/components/InstallPrompt.tsx`, `src/components/MobileNav.tsx`

- Planned task time tracking — `PlannedTask` now accumulates total time worked via a `timeEntries: PlannedTaskTimeEntry[]` array and a denormalized `timeSpent` (milliseconds) field. Each time a planned task is pulled to the active day (or resumed via "Add to Active Day"), a new `PlannedTaskTimeEntry` is appended with the linked timed-task id and date; its `duration` is filled in when the timed task ends
  — `src/contexts/TimeTrackingContext.tsx`, `src/services/supabaseService.ts`

- `addPlannedTaskToDay` context method — creates a new timed task linked to an `in_progress` planned task without changing its status, allowing a planned task to accumulate time across multiple day sessions or task segments
  — `src/contexts/TimeTrackingContext.tsx`

- "Add to Active Day" action on `PlannedTaskCard` — visible for `in_progress` tasks when the day is started and not stale; available in both the dropdown menu and long-press context menu
  — `src/components/PlannedTaskCard.tsx`

- Time spent badge on `PlannedTaskCard` — displays accumulated duration (e.g. `1h 30m`) using a violet badge when `timeSpent > 0`; replaces the old "Active" badge that showed on `linkedTaskId` presence
  — `src/components/PlannedTaskCard.tsx`

- Time Spent read-only field in `PlannedTaskDialog` — shown in edit mode alongside the Status selector so users can see total time logged against a planned task
  — `src/components/PlannedTaskDialog.tsx`

- Auto-stop linked timed task when moving a planned task to "done" — if the currently running timed task is linked to the planned task being marked done, `movePlannedTask` ends it, accumulates its duration, and persists the day state before applying the status change
  — `src/contexts/TimeTrackingContext.tsx`

### Security

- Sanitize `contactWebsite` URLs in `ClientManagement` using `URL()` before rendering as `href`; only `http:` and `https:` schemes produce a clickable link — invalid or `javascript:` URLs fall back to plain text display
  — `src/components/ClientManagement.tsx` (XSS via stored javascript: URI)
- Add `rel="noopener noreferrer"` to all `target="_blank"` sidebar links to prevent `window.opener` exposure
  — `src/components/AppSidebar.tsx`
- Tighten Electron CSP `script-src` from `'self' 'unsafe-inline' 'unsafe-eval'` to `'self'`; production build uses only `<script type="module">` and requires neither directive
  — `electron/main.ts`
- Upgrade `vite` 5.4.21 → 6.4.3 to resolve `server.fs.deny` bypass and NTLMv2 hash disclosure (Windows dev-server, HIGH)
  — `package.json`, `pnpm-lock.yaml`
- Upgrade `vitest` 1.6.1 → 3.2.6 to resolve arbitrary file read/execute via UI server (CRITICAL)
  — `package.json`, `pnpm-lock.yaml`
- Pin `react-router-dom` floor to `^6.30.4` to resolve open-redirect via protocol-relative URL (MEDIUM)
  — `package.json`
- Pin `hono` to `4.12.25` (direct devDep) to resolve CORS credential reflection, path traversal, and Lambda header issues (HIGH)
  — `package.json`, `pnpm-lock.yaml`
- Pin `form-data` to `4.0.6` (direct devDep) to resolve CRLF injection via unescaped multipart field names (HIGH)
  — `package.json`, `pnpm-lock.yaml`
- Add `.npmrc` to declare `only-built-dependencies` allowlist for pnpm v10 (moved from `package.json#pnpm`)
  — `.npmrc`

### Fixed

- Login/logout race conditions for planned tasks resolved. Auth state change handling consolidated into a single `useEffect` with an async `handleAuthChange`; `previousAuthState` state replaced with `prevAuthRef` (ref) to avoid extra re-renders. On logout, `migrateToLocalStorage` now runs _before_ `setDataService` so `loadData` reads the freshly-written localStorage snapshot instead of racing the migration write. `todoLoadedRef`/`plannedLoadedRef` reset before `setLoading(true)` to block mutations against the incoming service until load completes.
  — `src/contexts/TimeTrackingContext.tsx`

- Planned tasks no longer overwritten on login. After migrating guest data into Supabase, planned tasks are reloaded from Supabase so the session reflects what migration just wrote. `migrateFromLocalStorage` skips writing planned tasks if Supabase already has any, preventing stale localStorage data (left from a previous logout) from overwriting tasks created on another device.
  — `src/contexts/TimeTrackingContext.tsx`, `src/services/supabaseService.ts`

- `ProjectSheet` now awaits `forceSyncToDatabase()` before closing — previously the sheet dismissed before the sync completed, causing the save to be skipped on fast interactions.
  — `src/components/ProjectSheet.tsx`

### Changed

- `ContextMenuItem` gained a `variant` prop (`"default" | "destructive"`). Destructive variant renders `text-destructive` at rest and inverts to `focus:bg-destructive focus:text-destructive-foreground` on focus, replacing ad-hoc `className` overrides on individual menu items.
  — `src/components/ui/context-menu.tsx`, `src/components/PlannedTaskCard.tsx`

- Destructive button hover changed from `hover:bg-destructive/90` to `hover:opacity-90` across `DeleteConfirmationDialog` and `ProjectManagement` — avoids Tailwind v4 color-mix issues with the `oklch` destructive token.
  — `src/components/DeleteConfirmationDialog.tsx`, `src/components/ProjectManagement.tsx`

- Button order in `DeleteConfirmationDialog` corrected: Cancel now precedes Delete per standard dialog convention (was reversed).
  — `src/components/DeleteConfirmationDialog.tsx`

- `--destructive-foreground` CSS token added for both light and dark themes so destructive context menu items and buttons have a legible foreground color when filled.
  — `src/index.css`

### Added

- Self-hosted SQL backend (opt-in, additive) — lets local deployments use their own PostgreSQL or MySQL database instead of Supabase or `localStorage`. Browsers can't open a raw SQL connection, so this adds a small Express + Knex REST API (`server/`) that the frontend talks to over HTTP when `VITE_DATA_BACKEND=sql` is set. Supabase and `localStorage` modes are unchanged when this var is unset. `planned_tasks` stores `time_entries`/`time_spent` (Kanban board time tracking) the same way `SupabaseService` does.
  — `server/` (new: `db.ts`, `schema.ts`, `app.ts`, `index.ts`, `migrate.ts`, `seed.ts`, `repositories/*.ts`, `types.ts`), `src/services/sqlApiService.ts` (new), `src/services/dataService.ts` (factory branch), `package.json` (`db:migrate`, `db:seed`, `server:dev`, `server:start` scripts; `express`, `knex`, `pg`, `mysql2`, `cors`, `dotenv`, `tsx` deps), `.env.example`, `docs/SQL_BACKEND.md` (new)

- `AppSidebar` — new collapsible sidebar navigation component replacing the top `SiteNavigationMenu`. Uses shadcn/ui `Sidebar` primitives; groups nav items into Planning/Manage/Reports sections; shows live session timer in the footer alongside sync status, auth, and export actions.
  — `src/components/AppSidebar.tsx` (new), `src/App.tsx` (wrapped in `SidebarProvider`, renders `AppSidebar`)

- `PageTitleContext` — new React context that decouples page-level header state (title, badge, actions) from layout. `PageLayout` writes to it via `usePageTitle`; the sidebar header reads from it to render the current page title and action buttons in the top bar.
  — `src/contexts/PageTitleContext.tsx` (new), `src/contexts/page-title-context.ts` (new), `src/hooks/usePageTitle.ts` (new)

### Fixed

- `PageLayout.test.tsx` mock for `usePageTitle` was missing `setBadge`, causing all 8 PageLayout tests to throw `TypeError: setBadge is not a function` after the `badge` prop was added to `PageLayout`.
  — `src/components/PageLayout.test.tsx`

### Changed

- `PageLayout` refactored to use `PageTitleContext` — no longer renders its own heading or navigation; instead calls `setTitle`/`setBadge`/`setActions` on mount via `usePageTitle` and cleans up on unmount. Added `badge?: ReactNode` prop.
  — `src/components/PageLayout.tsx`

### Added

- Expanded test suite from 93 → 187 tests across 14 files. New files cover all previously untested business logic and two key UI components:
  - `src/utils/calculationUtils.test.ts` (18 tests) — billing math: `getDayStats`, `getHoursWorkedForDay`, `getRevenueForDay`, `getBillableHoursForDay`, `getNonBillableHoursForDay`, `getTotalHoursForPeriod`, `getRevenueForPeriod`
  - `src/utils/checklistUtils.test.ts` (13 tests) — GFM checklist parse/toggle: `parseTaskChecklist`, `toggleDescriptionChecklistItem`
  - `src/utils/exportUtils.test.ts` (16 tests) — CSV/JSON/invoice export and CSV import: `exportToCSV`, `exportToJSON`, `generateInvoiceData`, `parseCSVImport`
  - `src/contexts/TimeTracking.test.tsx` (28 new tests, 47 total) — todo items, planned tasks, project CRUD + archive/restore/reset, category CRUD, `discardDay`, `adjustTaskTime`, `addBackdatedDay`, `archiveClient`/`restoreClient` (including active-project blocking guard)
  - `src/components/NewTaskForm.test.tsx` (9 tests) — form render, submit, empty-title validation, whitespace rejection, post-submit collapse, cancel, FAB toggle
  - `src/components/TaskItem.test.tsx` (10 tests) — title/description/badge render, Active badge, delete confirm flow, edit dialog open
  - `@testing-library/user-event` added as dev dependency for component interaction testing
- `loading: boolean` exposed on `TimeTrackingContextType` and context value — signals when async `loadData()` has completed; used as the init gate in context integration tests (`await waitFor(() => expect(result.current.loading).toBe(false))`)

### Fixed

- Removed `@radix-ui/themes` (separate design system, leftover from earlier scaffold). Its `<Theme>` wrapper applied a `.radix-themes` class that set its own `--color-background`, overriding the shadcn `--color-background` token from `@theme` and breaking `bg-background`/theming app-wide after the Tailwind v4 upgrade. `Badge`/`Flex` usages replaced with shadcn `Badge` + Radix color-scale utility classes (`bg-X-3 text-X-11 border-X-6`).
  — `src/main.tsx`, `src/components/KanbanColumn.tsx`, `src/components/PlannedTaskCard.tsx`, `src/components/TaskItem.tsx`, `src/pages/Archive.tsx`, `package.json`

- Pruned unused `@radix-ui/colors` scale imports and their `@theme` mappings in `src/index.css` — kept only the 12 scales referenced by components (`gray`, `mauve`, `slate`, `red`, `purple`, `violet`, `indigo`, `blue`, `cyan`, `green`, `brown`, `orange`), removing 18 unused light/dark scale imports and ~250 lines of `--color-X-1..12` mappings. No behavior change.
  — `src/index.css`

### Changed

- Upgraded to Tailwind CSS v4 via the official `@tailwindcss/upgrade` codemod. `tailwind.config.ts` removed — theme (semantic colors, Radix scales, radius, keyframes/animations, `container`) now lives in `@theme`/`@layer base` blocks in `src/index.css`. PostCSS now uses `@tailwindcss/postcss` (replaces `tailwindcss` + `autoprefixer`). Deprecated utility renames applied across components (`outline-none` → `outline-hidden`, `shadow-sm` → `shadow-xs`, etc.). `components.json` updated to drop the now-deleted `tailwind.config.ts` reference.
  — `src/index.css`, `postcss.config.js`, `package.json`, `components.json`, 42 component files

### Added

- Category add/edit forms moved to a Sheet drawer — both `CategoryManagement.tsx` (legacy dialog) and the `/categories` page's inline "Add/Edit Category" cards are replaced by a shared `CategorySheet` (mirrors `ClientSheet`/`ProjectSheet`), opened via "Add Category" or per-category Edit and pre-filled in edit mode.
  — `src/components/CategorySheet.tsx` (new: shared add/edit Sheet form), `src/components/CategoryManagement.tsx`, `src/pages/Categories.tsx` (removed inline form cards, added sheet state)

- Project add/edit forms moved to a Sheet drawer — the Project Management dialog's inline "Add/Edit Project" card is replaced by a shared `ProjectSheet` (mirrors `ClientSheet`), opened via the "Add Project" button or per-project Edit action and pre-filled in edit mode. Submitting calls `addProject`/`updateProject` followed by `forceSyncToDatabase()` (project mutations don't auto-save).
  — `src/components/ProjectSheet.tsx` (new: shared add/edit Sheet form), `src/components/ProjectManagement.tsx` (removed inline form card, added sheet state)

- Client editing — clients can now be edited after creation. An Edit button (pencil icon) appears on each active client card and opens a Sheet drawer pre-filled with the client's current name, address, and contact fields. The same Sheet is reused for "Add Client" (previously an inline card form), making both flows consistent. `updateClient(id, data)` added to `TimeTrackingContext` — merges partial data into the existing client, preserves `id`/`createdAt`/`archived`, updates `clientsRef` + state, and returns the updated `Client`; callers persist via the existing `persistClient` → `upsertClient` path (1 Supabase call). Archived clients show no Edit button (restore first).
  — `src/components/ClientSheet.tsx` (new: shared add/edit Sheet form), `src/components/ClientManagement.tsx` (removed inline form card, added edit button + sheet state), `src/contexts/TimeTrackingContext.tsx` (`updateClient` method in interface + implementation + context value)

### Added

- Electron desktop build target — the app can now be packaged as a native Mac (DMG) or Windows (NSIS) desktop app via Electron. `electron/main.ts` creates a `BrowserWindow` (1280×800, `contextIsolation: true`, `nodeIntegration: false`) with a CSP header that allows `self`, `data:`, and `https://*.supabase.co`. Dev mode loads `http://localhost:8080`; production serves `dist/` via a custom `app://` protocol handler (required because the app uses `BrowserRouter` — `file://` + pushState breaks without a real origin). `vite.electron.config.ts` compiles the main process to CJS (`dist-electron/main.cjs`) in isolation from the app Vite config. New scripts: `electron:build:main`, `electron:dev`, `electron:preview`, `electron:build`. CI updated to use pnpm exclusively (`pnpm/action-setup@v4`, `pnpm install --frozen-lockfile`); `package-lock.json` removed in favour of `pnpm-lock.yaml` as the single lock file.
  — `electron/main.ts` (new), `electron/tsconfig.json` (new), `vite.electron.config.ts` (new), `package.json` (`packageManager`, `main`, scripts, electron-builder `build` config), `.gitignore` (`dist-electron/`, `dist-electron-build/`), `.github/workflows/test.yml` (pnpm)

- Clients now persist in a dedicated Supabase `clients` table (id, user_id, name, archived, created_at) with RLS, so they sync across devices for signed-in users instead of living in a per-device localStorage blob. A one-time, idempotent SQL backfill seeds the table from each user's distinct project client names. Guest mode continues to use the localStorage blob. `SupabaseService.getClients`/`saveClients` were rewritten to read/write the table (mirroring the projects delete-missing + upsert-by-id pattern). Client reads/writes share a TTL read-cache (`getCachedClients`/`setCachedClients`), so a load is one read on cache miss and free thereafter, and clients are excluded from the `forceSyncToDatabase` bulk save (persisted only when a client actually changes). Adding a client uses a single-row `upsertClient` (1 Supabase call) rather than the full-list reconcile (2 calls).
  — `supabase/migrations/20260530_clients.sql` (new: table, indexes, RLS policies, backfill), `supabase/schema.sql` (clients table + RLS for fresh installs), `src/services/supabaseService.ts` (table-backed client persistence + `upsertClient`, removed localStorage-blob delegation), `src/services/dataService.ts` + `src/services/localStorageService/clients.ts` (`upsertClient`), `src/lib/supabase.ts` (client read-cache), `src/contexts/TimeTrackingContext.tsx` (`persistClient`/`persistClients`, `addClient` returns the created client)
- Client management with archive protection (and project archiving scoped in for consistency). Clients are now a managed entity: a dedicated Clients page lists active clients with inline add and per-row archive, plus a collapsed Archived section with restore. The project create/edit form replaces the free-text client input with a client dropdown (active clients only) that includes an inline "+ Add new client" option; client strings that don't match a managed client are shown as disabled "(unmanaged)" options so legacy data stays visible. A client cannot be archived while it still owns active (non-archived) projects — the attempt surfaces an inline `Alert` (with `AlertTriangle`) naming the blocking projects. **Project archiving was scoped into this feature** (not as a standalone feature) specifically to back the client archive guard: projects gained an optional `archived` flag (normalized at load with `project.archived ?? false`, no migration), and the project list grew per-row Archive/Restore actions with a collapsed Archived section. Clients persist under a new `CLIENTS` storage key; `SupabaseService` stores the client list as a JSON blob in localStorage to avoid a schema migration, and the client list is seeded once from existing project client names on first load.
  — `src/contexts/TimeTrackingContext.tsx` (`Client` type, `archived` on `Project`, `clients` state + seeding shim, `addClient`/`archiveClient`/`restoreClient`/`archiveProject`/`restoreProject`, client save in `forceSyncToDatabase`), `src/services/dataService.ts` (`saveClients`/`getClients` on `DataService`), `src/services/localStorageService/clients.ts` (new), `src/services/localStorageService/constants.ts` (`CLIENTS` key), `src/services/localStorageService/index.ts`, `src/services/supabaseService.ts` (JSON-blob client persistence), `src/components/ClientManagement.tsx` (new), `src/pages/Clients.tsx` (new), `src/App.tsx` (`/clients` route, lazy-loaded), `src/pages/ProjectList.tsx` (client `Select` + inline add, project Archive/Restore + Archived section), `src/components/ProjectManagement.tsx` (client `Select` + inline add), `src/pages/Settings.tsx` ("Manage Clients" link)
- Backdated entry creation — "Add Past Entry" button on the Archive page opens a multi-step dialog to log a full past workday (date picker, day-level start/end times, per-task time pickers with category/project selectors, markdown description support, live duration preview). Persists via `addBackdatedDay` which calls `dataService.saveArchivedDays` with optimistic rollback on failure.
  — `src/components/BackdatedEntryDialog.tsx` (new), `src/contexts/TimeTrackingContext.tsx` (`addBackdatedDay` method), `src/pages/Archive.tsx` (CirclePlus "Add Past Entry" action button)

### Fixed

- Manual sync failed with a 500 / Postgres `21000` ("ON CONFLICT DO UPDATE command cannot affect row a second time") when saving after a default project had been renamed (or re-cliented). Default project ids are derived from the project name (`default-{index}-{slug}`) and are preserved across renames, but the load merge deduped saved projects against defaults purely by name+client — so a renamed default no longer matched and was appended as a second row sharing the original default's id, producing a duplicate-id upsert batch. The merge now matches on id first (falling back to name+client for legacy rows), and `SupabaseService.saveProjects` additionally dedups the upsert batch by id (last write wins) as a safety net.
  — `src/contexts/TimeTrackingContext.tsx` (id-first merge), `src/services/supabaseService.ts` (`saveProjects` dedup-by-id)
- Clients were silently dropped when switching storage modes because `SupabaseService.migrateFromLocalStorage` and `migrateToLocalStorage` handled every entity (projects, categories, current day, archived days, todos, planned tasks) except clients. A guest who added clients and then signed in never had those clients written to Supabase, and an authenticated user's clients were never written back to localStorage on sign-out. `migrateFromLocalStorage` now reads guest clients, includes them in the early-return guard, and non-destructively upserts any whose name isn't already on the account (so clients synced from another device aren't deleted); `migrateToLocalStorage` now writes the account's clients to localStorage. The direct add/archive/restore paths were already correct — only the cross-mode migration was incomplete.
  — `src/services/supabaseService.ts`
- `forceSyncToDatabase` used the `projects` closure variable, which is stale when called immediately after a project mutation (before React re-renders). Project add, edit, delete, archive, and restore via `ProjectList` all called `forceSyncToDatabase` right after the mutation, causing the pre-mutation project list to be written to storage while the icon incorrectly turned green. Added `projectsRef` (mirroring `clientsRef`) updated synchronously by every project mutation and at load; `forceSyncToDatabase` now reads `projectsRef.current` so the correct list is always saved.
  — `src/contexts/TimeTrackingContext.tsx`
- `addClient`, `archiveClient`, and `restoreClient` called `setHasUnsavedChanges(true)` even though callers immediately persist the change via `persistClient` / `persistClients`. Since clients are excluded from `forceSyncToDatabase`'s bulk save, the only path to clear the flag was unrelated to the client write, leaving the save icon orange after every client operation despite the data being safely written. Removed the `setHasUnsavedChanges(true)` calls from all three client mutators.
  — `src/contexts/TimeTrackingContext.tsx`
- The project load merge always started from hardcoded defaults and only appended saved projects whose name+client did not match any default. Any edit to a default project (hourly rate, color, `isBillable`) was silently discarded on reload and replaced by the hardcoded default values. Changed the merge to replace the default entry with the saved version when name+client match, so user edits to default projects survive page reloads.
  — `src/contexts/TimeTrackingContext.tsx`
- `BackdatedEntryDialog` imported `useTimeTracking` from `@/contexts/TimeTrackingContext` (not exported there) — corrected to import the hook from `@/hooks/useTimeTracking` and types (`DayRecord`, `Task`) from the context
  — `src/components/BackdatedEntryDialog.tsx`

### Changed

- iOS navigation bar redesigned as a floating pill — rounded-full shape, frosted-glass background (`rgba(255,255,255,0.80)`), drop shadow, and `mb-2 mx-2` margins replacing the full-width border-top bar
  — `src/components/MobileNav.tsx`
- `PageLayout` no longer renders an inline heading or navigation — page title/badge/actions are delegated to `PageTitleContext` and rendered by the sidebar header instead (see above)
  — `src/components/PageLayout.tsx`
- Homepage stats grid changed from single-column to two-column on mobile (`grid-cols-2`)
  — `src/pages/Index.tsx`
- Todo list item alignment in `TaskTrackingPanel` changed from `items-start` to `items-center`
  — `src/components/TaskTrackingPanel.tsx`
- Theme accent color changed from `orange` to `blue`
  — `src/main.tsx`

### Added

- Apple HIG compliance pass for the native iOS app
  - **Bottom sheets** — `TaskEditDialog`, `StartDayDialog`, `ArchiveEditDialog`, and `DeleteConfirmationDialog` now render as swipe-to-dismiss vaul `Drawer` sheets on iOS (snap points tuned per dialog complexity) and fall back to the existing centered Radix `Dialog` on web. `DeleteConfirmationDialog` reverses button order on iOS (destructive action above Cancel) per UIAlertController convention.
    — `src/components/ui/adaptive-dialog.tsx` (new), `src/components/ui/drawer.tsx`, `src/components/TaskEditDialog.tsx`, `src/components/StartDayDialog.tsx`, `src/components/ArchiveEditDialog.tsx`, `src/components/DeleteConfirmationDialog.tsx`
  - **Haptic feedback** — `useHaptics` wraps `@capacitor/haptics`; light impact on tab switches and Edit, medium on Delete, heavy on destructive confirm, success notification on task creation and day archive, error notification on sync failure. No-op on web.
    — `src/hooks/useHaptics.ts` (new), `src/components/MobileNav.tsx`, `src/components/TaskItem.tsx`, `src/components/DeleteConfirmationDialog.tsx`, `src/contexts/TimeTrackingContext.tsx`
  - **App lifecycle persistence** — `useAppLifecycle` uses `@capacitor/app`'s `appStateChange` event (fires at the Swift layer before WKWebView freezes) instead of `visibilitychange` for the emergency localStorage backup, eliminating the race condition on rapid app backgrounding. Falls back to `visibilitychange` on web.
    — `src/hooks/useAppLifecycle.ts` (new), `src/contexts/TimeTrackingContext.tsx`
  - **Status bar theming** — `useStatusBar` syncs the iOS status bar text colour (white in dark mode, black in light mode) via `@capacitor/status-bar`; `apple-mobile-web-app-status-bar-style` updated to `black-translucent` so the web view extends behind the status bar region. No-op on web.
    — `src/hooks/useStatusBar.ts` (new), `src/App.tsx`, `index.html`
  - **iOS navigation header** — desktop `SiteNavigationMenu` is hidden on iOS builds and replaced with `IosPageHeader`: a sticky 17px SF-style title bar with safe-area-inset-top padding, back chevron, and right-side action slot. `ios-build` class added to `<body>` on iOS to prevent double-stacking of safe-area padding.
    — `src/components/IosPageHeader.tsx` (new), `src/components/PageLayout.tsx`, `src/main.tsx`, `public/pwa.css`
  - **Keyboard avoidance** — `@capacitor/keyboard` configured with `resize: body` so the viewport shrinks above the keyboard. `useKeyboardHeight` hook tracks keyboard height and applies it as `paddingBottom` on `DrawerContent` so form fields inside bottom sheets remain accessible. `scroll-margin-bottom: 24px` added for native scroll-into-view on input focus.
    — `src/hooks/useKeyboardHeight.ts` (new), `capacitor.config.ts`, `src/components/ui/drawer.tsx`, `public/pwa.css`
  - **Long-press context menus** — `useLongPress` fires a 500 ms hold callback; `TaskItem` wraps cards in a Radix `ContextMenu` (right-click on desktop, long-press on iOS) with Edit and Delete actions. Action buttons hidden on iOS builds where context menus serve as the primary affordance.
    — `src/hooks/useLongPress.ts` (new), `src/components/TaskItem.tsx`
  - **Page transition animations** — route changes in the iOS build play a subtle 280 ms slide-in from the right (`cubic-bezier(0.25, 0.46, 0.45, 0.94)`), scoped to `@supports (-webkit-touch-callout: none)` so the animation never runs on web.
    — `src/App.tsx` (`AnimatedRoutes` component), `public/pwa.css`
  - **New Capacitor plugins** installed: `@capacitor/app`, `@capacitor/haptics`, `@capacitor/status-bar`, `@capacitor/keyboard` (all v8.x, matching the existing core/ios versions).

### Changed

- **Touch targets** — `Button` `size="sm"` raised from `h-9` (36 px) to `h-10` (40 px); mobile CSS now enforces `min-height: 44px` on all non-hidden buttons at ≤768 px (previously commented out).
  — `src/components/ui/button.tsx`, `public/pwa.css`
- **Rubber-band scroll bounce** — `overscroll-behavior-y` restored to `auto` on `#root` inside the iOS `@supports` block so the native bounce animation works again (was `contain` globally which suppressed it). vaul drawer elements gain `overscroll-behavior: contain` + `touch-action: pan-y` to prevent scroll bleed through open sheets.
  — `public/pwa.css`


- Tasks navigation item added to desktop top nav and mobile bottom nav; mobile nav grid updated to support up to five items for authenticated users
  — `src/components/Navigation.tsx`, `src/components/MobileNav.tsx`

- Contributing guidelines section in README with commit prefix table and approval requirements
  — `README.md` (documents `major`/`feat`/`fix`/`patch`/`bump`/`maint`/`refactor`/`a11y`/`docs` prefixes and which trigger releases)
- Persistent report summaries — generated summaries are auto-saved to localStorage
  keyed by week + tone (`ttp_report_{weekKey}_{tone}`); a banner prompts users to
  restore a prior summary when returning to a week/tone combo they've already generated
  — `src/hooks/useReportStorage.ts`, `src/pages/Report.tsx`
- Markdown preview toggle in report output panel — Edit/Preview button pair lets users
  render the summary as formatted markdown before exporting
  — `src/components/SummaryOutput.tsx` (uses existing `MarkdownDisplay`)
- Enhanced export actions — Download .txt (slugified filename) and Print/PDF button
  alongside existing Copy; print mode scopes output to summary region only
  — `src/components/SummaryOutput.tsx`, `public/print.css`

### Changed

- Refactored release CI workflow into three separate jobs: `detect`, `approve-major`, `release`
  — `.github/workflows/release.yml` (bump type detection runs in its own job and passes output via `needs`; major releases require approval via the `major-release` GitHub environment; changelog generation switched from raw git commits to `gh pr list` to include PR titles and descriptions)
- Added `major` bump prefix and `a11y` patch prefix to release detection; removed `chore` as a release trigger
  — `.github/workflows/release.yml`

### Fixed

- Fixed iOS task data loss where tasks entered during a session were not present after closing the app
  — `src/contexts/TimeTrackingContext.tsx` (React batches `setState` calls asynchronously, so `saveImmediately()` was reading a stale `latestStateRef` that did not yet include the newly added task; all mutation functions — `startDay`, `startNewTask`, `endDay`, `updateTask`, `deleteTask` — now compute state synchronously and call `dataService.saveCurrentDay()` directly with the correct snapshot; `updateTask` and `deleteTask` were not persisting at all previously; added `visibilitychange` listener as a synchronous `localStorage` backup for iOS app backgrounding since `beforeunload` does not fire reliably in Capacitor/WKWebView; fixed the existing `beforeunload` backup which was missing `_v: SCHEMA_VERSION`, causing it to be discarded on next load by the schema version check in `getCurrentDay()`)

- Reverted Xcode project filename from `TimeTrackerPro.xcodeproj` back to `App.xcodeproj`
  — `ios/App/App.xcodeproj/` (Capacitor CLI hardcodes `App.xcodeproj`; renaming it broke `npm run sync:ios` with ENOENT on `project.pbxproj`; the Xcode target/product name remains "TimeTrackerPro")
- Fixed `open:ios` npm script pointing to the old renamed project path
  — `package.json` (updated from `TimeTrackerPro.xcodeproj/project.xcworkspace` to `App.xcodeproj/project.xcworkspace`)
- Fixed `vite-plugin-pwa` not disabling PWA during iOS builds due to wrong option name
  — `vite.config.ts` (changed `disabled: isIosBuild` → `disable: isIosBuild`; plugin uses `disable`, not `disabled`, so `sw.js`, `workbox-*.js`, and `manifest.webmanifest` were being generated and synced into the iOS bundle on every build)
- Fixed outdated device capability declaration in iOS Info.plist
  — `ios/App/App/Info.plist` (changed `UIRequiredDeviceCapabilities` from `armv7` to `arm64`; Apple dropped 32-bit support in iOS 11 and this stale Capacitor template value can fail App Store validation)
- Removed stale `-DCOCOAPODS` Swift compiler flag from Xcode Debug build settings
  — `ios/App/App.xcodeproj/project.pbxproj` (project uses SPM, not CocoaPods; flag was a leftover from Capacitor's original CocoaPods template with no runtime effect)

### Added

- Capacitor iOS native app scaffolding (Phase 2)
  — `capacitor.config.ts`, `ios/` Xcode project, `package.json` (appId `com.adamjolicoeur.timetrackerpro`, iOS 15+ minimum via SPM, `sync:ios` script combines `build:ios` + `cap sync ios`; `ios/App/App/public` gitignored and regenerated on every sync)
- Renamed Xcode target and product from "App" to "TimeTrackerPro"
  — `ios/App/App.xcodeproj/project.pbxproj` (updated target name, productName, product path, and configuration list comments so Xcode shows "TimeTrackerPro"; project file itself remains `App.xcodeproj` per Capacitor's requirement)
- Capacitor iOS integration prep (Phase 1)
  — `src/App.tsx`, `src/components/Navigation.tsx`, `src/pages/Settings.tsx`, `vite.config.ts`, `.env.ios`, `index.html`, `package.json` (BrowserRouter → HashRouter for filesystem loading; `VITE_IOS_BUILD` flag disables PWA SW and hides auth/sync UI in native builds; CSP updated with `capacitor://localhost`; `build:ios` npm script added)
- `PageLayout` shared layout component for consistent page chrome
  — `src/components/PageLayout.tsx`, `src/components/PageLayout.test.tsx` (standardizes title + optional actions slot across all six pages; all page components migrated to use it)

### Fixed

- Carry over incomplete GFM checklist items as todo tasks when a day is archived
  — `src/contexts/TimeTrackingContext.tsx`, `src/contexts/TimeTracking.test.tsx` (unchecked `- [ ]` items from task descriptions are now extracted and appended as new todo tasks on archive; unique IDs and safe functional setState ensure no data loss on rollback)

### Accessibility

- Added `aria-label` to all icon-only buttons whose visible text label is hidden on mobile viewports: Restore and Edit in `ArchiveItem`, Restore/Delete/Edit in `ArchiveEditDialog` header, per-task Edit/Delete in `ArchiveEditDialog` task table, and Edit/Delete in `ProjectManagement`
- Replaced `focus:outline-none` with `focus-visible:outline-none` + `focus-visible:ring-2 focus-visible:ring-ring` on Radix `TabsTrigger` elements in `ArchiveItem` — the browser focus ring was previously stripped for all input methods; it is now suppressed only for pointer clicks while remaining fully visible for keyboard navigation
- Connected `Label`/`Textarea` pairs via `htmlFor`/`id` in `ArchiveEditDialog` (day notes field) and `TaskEditInArchiveDialog` (task description field) so screen readers announce the field label when the input receives focus

### Code Quality

- Replaced hardcoded Tailwind gray color classes (`text-gray-900`, `text-gray-600/500/400`) with theme variables (`text-foreground`, `text-muted-foreground`) across `ArchiveItem`, `ArchiveEditDialog`, `TaskEditInArchiveDialog`, `ProjectManagement`, and `ExportDialog`
- Replaced hardcoded red color classes (`text-red-*`, `bg-red-*`, `border-red-*`) with `text-destructive`, `bg-destructive/5`, and `border-destructive/20` in the `ArchiveEditDialog` delete confirmation card, `ExportDialog` import error alert, and `TaskEditInArchiveDialog` required-field indicator; switched icon-only Delete buttons to `variant="destructive"` in `ArchiveEditDialog` and `ProjectManagement`
- Replaced `data-[state=active]:border-blue-600` with `data-[state=active]:border-primary` on tab triggers in `ArchiveItem`; replaced `bg-gray-50 dark:bg-gray-800` note/summary panels with `bg-muted`
- Fixed inline style violations: `style={{ marginBottom: '1rem' }}` → `className="mb-4"` in `ArchiveEditDialog`; `style={{ display: 'none' }}` → `className="hidden"` in `ExportDialog`

### Performance

- **Archive page summary stats** (`src/pages/Archive.tsx`): Wrapped the four summary-stat `reduce()` calls (total hours, billable hours, non-billable hours, revenue) in a single `useMemo` keyed on `[filteredDays, projects, categories]`; previously they recomputed on every render regardless of whether the underlying data had changed. Also replaced unstable context method wrappers with stable module-level imports from `calculationUtils` so the memo invalidates only when data actually changes.
- **Archive item row rendering** (`src/components/ArchiveItem.tsx`): Per-day stats (`hoursWorked`, `billableHours`, `nonBillableHours`, `revenue`) are now computed in a `useMemo([day, projects, categories])` instead of inline on every render; also eliminates the duplicate `getRevenueForDay()` call that previously appeared twice in the revenue badge. Project and category lookups in the task table now use `Map.get()` (O(1)) instead of `Array.find()` (O(n)) per row via `useMemo`-cached lookup maps. The daily-summary `generateDailySummary()` call is memoized on `day.tasks` so it only runs when task descriptions change.

### Added

- Native HTML5 time picker component (`TimePicker`) following web standards and a11y best practices
  - Uses `<input type="time">` for familiar, intuitive UX
  - **15-minute intervals**: Time selection restricted to :00, :15, :30, and :45 using HTML5 `step` attribute
  - Automatic native time pickers on mobile devices (iOS/Android)
  - Keyboard-accessible time inputs on desktop
  - Full ARIA label support for screen readers
  - Styled with shadcn/ui design tokens for consistency

### Changed

- **Improved time selection UX**: Replaced custom scroll-wheel time picker with native HTML5 time inputs
  - Follows standard web conventions for familiar, intuitive user experience
  - Better desktop experience with keyboard-accessible inputs
  - Mobile browsers provide native time pickers automatically
  - Full accessibility (a11y) support with proper ARIA labels and keyboard navigation
  - Consistent with existing date input pattern in the application
  - Eliminates custom scroll logic in favor of browser-native functionality
  - **Start Day Dialog**: 1 time picker for day start time
  - **Task Edit Dialog**: 2 time pickers for task start/end times
  - **Archive Edit Dialog**: 4 time pickers (2 for day start/end, 2 for task start/end)
- Removed duplicate `generateTimeOptions()` helper functions from all dialog components

### Security

- Removed unsafe `as string` type assertions on `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in `src/lib/supabase.ts` — the assertions hid the `string | undefined` type from TypeScript, preventing the compiler from enforcing the existing null-guard; variables are now correctly typed so the `?? ''` fallback and early warn are properly enforced
- Gated `getDbCallStats`, `resetDbCallStats`, and `clearDbCallLog` window attachments behind `import.meta.env.DEV` in `src/lib/supabase.ts` — internal database call telemetry was previously exposed to anyone with DevTools access in production; Vite now tree-shakes the attachment block out of production bundles
- Added explicit radix `10` to `parseInt()` call in CSV import (`src/utils/exportUtils.ts`) — implicit radix is deprecated and could silently misparse duration strings with leading zeros

### Removed

- Deleted `src/hooks/.useReportSummary-Claude.ts` — unused development dotfile that contained a direct Anthropic API key reference
- Deleted `src/utils/supabase.ts` — duplicate Supabase client that was never imported, creating a redundant connection
- Deleted `src/hooks/useRealtimeSync.ts` — hook whose body was fully disabled (`return;` / `return () => {}`) and was only referenced in a commented-out call
- Deleted `src/hooks/useOffline.tsx` — context accessor hook that was never called anywhere in the application
- Removed `saveCurrentDayRef` from `TimeTrackingContext` — a `useRef` that was declared but never assigned
- Removed `addToQueue`, `offlineQueue`, `processQueue`, and `SYNC_REQUIRED_EVENT` from `OfflineContext` — the offline action queue was implemented but `addToQueue` was never called, so the queue was permanently empty and the sync event was never dispatched; `OfflineContext` now exposes only `isOnline` with online/offline toast notifications

### Fixed

- Fixed online reconnection never triggering a backend sync for authenticated users
  — `src/contexts/TimeTrackingContext.tsx` (added native `online` window event listener that calls `forceSyncToDatabase()` when authenticated; the previous offline-queue mechanism was broken because the queue was never populated, so reconnection silently dropped any pending changes)
- Fixed `trackAuthCall` stub recording no log details
  — `src/lib/supabase.ts` (the function incremented `authCallCount` but created a `timestamp` variable it never used and pushed nothing to `dbCallLog`, making auth call debugging impossible; now writes a full log entry matching `trackDbCall` so `getDbCallStats()` shows auth calls alongside DB calls)
- Fixed `getCurrentDay()` crashing and silently discarding the stored day when the `tasks` field is absent from a localStorage record
  — `src/services/localStorageService.ts` (`data.tasks.map()` threw a TypeError on a missing/null field; replaced with `(data.tasks ?? []).map()` so a corrupt or partial record produces an empty task list instead of swallowing the entire day)
- Improved Weekly Report error messages to distinguish between distinct Gemini API failure modes
  — `src/hooks/useReportSummary.ts` (added `classifyGeminiError()` and `classifyFinishReason()` helpers; 429 rate limit vs. quota exhaustion, 503 overload, 500 server error, 504 timeout, 403 bad key, 400 precondition, 404 model not found, network failures, and content-blocked responses each produce specific actionable messages instead of Gemini's generic "high demand" text)
- Fixed Weekly Report page only reading archived data from localStorage, causing empty reports for authenticated (Supabase) users
  — `src/pages/Report.tsx`, `src/utils/reportUtils.ts` (replaced direct `localStorage.getItem()` call with `useTimeTracking().archivedDays` via new `dayRecordsToArchivedDays()` adapter; both storage modes now work correctly)
- Resolved merge conflicts in `src/index.css`

## [0.21.1] - 2026-02-06

### Initial Release Features

- Daily time tracking with start/stop functionality
- Task management with real-time duration tracking
- Rich text support with GitHub Flavored Markdown
- Projects & clients organization with hourly rates
- Custom categories with color coding
- Archive system for completed work days
- Revenue tracking and automatic calculations
- Invoice generation and export (CSV, JSON)
- CSV import for existing time data
- Progressive Web App with offline support
- Cross-platform compatibility (Windows, Mac, Linux, iOS, Android)
- Dual storage mode (guest/local or authenticated/cloud sync)
- Print-friendly archive views
- Mobile-optimized interface with touch navigation
- Dark mode support
- Authentication via Supabase (optional)
- Cloud sync across devices via Supabase (when authenticated)

---

## Version History

### Versioning Guidelines

- **Major** (X.0.0): Breaking changes, major feature overhauls
- **Minor** (0.X.0): New features, significant improvements, non-breaking changes
- **Patch** (0.0.X): Bug fixes, minor improvements, documentation updates

### Links

- [Unreleased Changes](https://github.com/AdamJ/TimeTrackerPro/compare/v0.54.0...HEAD)
- [Version 0.54.0](https://github.com/AdamJ/TimeTrackerPro/releases/tag/v0.54.0)
- [Version 0.21.1](https://github.com/AdamJ/TimeTrackerPro/releases/tag/v0.21.1)
