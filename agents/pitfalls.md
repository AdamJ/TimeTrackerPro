# Pitfalls & Gotchas — Timetraked

## Common Code Mistakes

### 1. Using Tabs Instead of Spaces

```typescript
// ❌ WRONG
export const Component = () => {
 return <div>Content</div>; // tabs
};

// ✅ CORRECT
export const Component = () => {
  return <div>Content</div>; // spaces (width = 2)
};
```

### 2. Using Single Quotes

```typescript
// ❌ WRONG
const message = 'Hello World';

// ✅ CORRECT
const message = 'Hello World';
```

### 3. Not Using @ Alias

```typescript
// ❌ WRONG
import { Task } from '../../contexts/TimeTrackingContext';

// ✅ CORRECT
import { Task } from '@/contexts/TimeTrackingContext';
```

### 4. Creating Custom Colors

```typescript
// ❌ WRONG
<div className="bg-blue-500 text-white">Content</div>

// ✅ CORRECT
<div className="bg-primary text-primary-foreground">Content</div>
```

### 5. Forgetting to Save Data

```typescript
// ❌ WRONG — Data not persisted
setTasks([...tasks, newTask]);

// ✅ CORRECT — Explicitly sync
setTasks([...tasks, newTask]);
await forceSyncToDatabase(); // Or wait for critical event
```

### 6. Bypassing the DataService

```typescript
// ❌ WRONG — Reads localStorage only; breaks for authenticated users
// whose data lives in Supabase
const raw = localStorage.getItem('timetracker_archived_days');

// ✅ CORRECT — Use the context, which routes through the right service
const { archivedDays } = useTimeTracking();
```

Any utility that needs archived days must consume the context or accept
`DayRecord[]` as a parameter. Use `dayRecordsToArchivedDays()` from
`src/utils/reportUtils.ts` to convert to the `ArchivedDay[]` shape.

### 7. Subtracting Timestamps Directly

```typescript
// ❌ WRONG — goes negative when rounding moves one end past the other
const duration = endTime.getTime() - startTime.getTime();

// ✅ CORRECT — zero-floored
import { elapsedMs } from "@/utils/timeUtil";
const duration = elapsedMs(startTime, endTime);
```

Time forms that take a start and an end should also reject an end before the start with `isEndBeforeStart`.

### 8. Hiding Button Text With `hidden sm:block`

```tsx
// ❌ WRONG — the text is display:none on phones, so the button has no accessible name
<Button><Plus /><span className="hidden sm:block">Add Project</span></Button>

// ✅ CORRECT — hidden visually on phones, still announced
<Button><Plus /><span className="sr-only sm:not-sr-only">Add Project</span></Button>
```

### 9. Touch Targets by Viewport Width

Size 44px touch targets with `@media (pointer: coarse)` / `pointer-coarse:`, not a `max-width` media query: a viewport width says nothing about the input device (touch tablets are wider than 768px, narrow desktop windows use a mouse).

### 10. Validation That Moves the Submit Button

An error message that appears on blur can push the submit button down between press and release, so the click misses it (the first tap is lost). Build forms on `FormDialog`, which keeps focus in the field when its buttons are pressed and keeps the footer at the bottom of the screen.

### 11. `public/pwa.css` Beats Tailwind

`public/pwa.css` is unlayered, so its rules win over Tailwind utilities regardless of specificity (a mobile `textarea { min-height: 44px }` overrides `min-h-[120px]`). Size textareas with `rows`.

---

## Architecture Gotchas

### 1. What Saves by Itself

- **Open day**: every change saves at once, through `saveDay` (see "Saving the Open Day" in `AGENTS.md`)
- **Projects and categories**: call `forceSyncToDatabase()` after changing them, and check its result: `false` means something wasn't saved

### 2. Category Lookup by ID

```typescript
// ❌ WRONG — Looking up by name
const category = categories.find(c => c.name === task.category);

// ✅ CORRECT — Looking up by ID
const category = categories.find(c => c.id === task.category);
```

### 3. Date Handling

```typescript
// ❌ WRONG — Date as string
const startTime = '2024-11-18';

// ✅ CORRECT — Date object
const startTime = new Date('2024-11-18');
```

### 4. Supabase User Caching

```typescript
// ❌ WRONG — Repeated auth calls (slow)
const {
  data: { user }
} = await supabase.auth.getUser();

// ✅ CORRECT — Use cached user helper
const user = await getCachedUser();
```

### 5. Gemini API Error Classification

Do **not** surface Gemini's raw `error.message` to the user — it is often vague
and gives no guidance on whether to wait, fix a key, or switch plans.

Always classify by HTTP status + `error.status` using `classifyGeminiError()`
in `src/hooks/useReportSummary.ts`:

| Symptom                       | HTTP | Gemini status                  | Meaning                              |
| ----------------------------- | ---- | ------------------------------ | ------------------------------------ |
| Multiple consecutive failures | 503  | `UNAVAILABLE`                  | Server overloaded — retry in seconds |
| First request of day fails    | 429  | `RESOURCE_EXHAUSTED` + "quota" | Daily free-tier limit hit            |
| Rapid retries fail            | 429  | `RESOURCE_EXHAUSTED` + "rate"  | Per-minute RPM limit — wait 30–60s   |
| Always fails                  | 403  | `PERMISSION_DENIED`            | Bad API key                          |
| Always fails in region        | 400  | `FAILED_PRECONDITION`          | Free tier not available in region    |

Also handle `finishReason` on 200 OK responses: a `SAFETY` or `RECITATION`
block returns HTTP 200 with empty `text` — use `classifyFinishReason()`.

---

## Performance Gotchas

### 1. Avoiding Unnecessary Re-renders

- Use `useCallback` for stable function references
- Use `useRef` for values that don't need to trigger re-renders
- Context updates trigger all consumers — keep context lean

### 2. Lazy Loading

- Pages are lazy-loaded — don't preload unnecessarily
- Always wrap lazy components in `<Suspense>` with a fallback

---

## AI Self-Check Before Making Changes

- [ ] Did I read the relevant context file first? (`TimeTrackingContext.tsx` or `AuthContext.tsx`)
- [ ] Did I read `dataService.ts` if touching data persistence?
- [ ] Did I check existing patterns in similar components?
- [ ] Am I using spaces and double quotes?
- [ ] Am I using `@/` import aliases?
- [ ] Am I using our components for anything interactive (not raw HTML)?
- [ ] Will this work in both guest and authenticated modes?
- [ ] Did I update the data service if persistence is involved?
- [ ] Will `npm run lint` and `npm run build` pass?
