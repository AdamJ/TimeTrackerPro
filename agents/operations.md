# Common Operations — Timetraked

## Adding a New Feature Component

```typescript
// 1. Create component file
// src/components/MyFeature.tsx

import { useState } from "react";
import { useTimeTracking } from "@/hooks/useTimeTracking";
import { Button } from "@/components/ui/button";

export const MyFeature = () => {
  const { tasks, addTask } = useTimeTracking();
  const [value, setValue] = useState("");

  return (
    <div className="space-y-4">
      {/* Component content */}
    </div>
  );
};

// 2. Import in page
// src/pages/Index.tsx
import { MyFeature } from "@/components/MyFeature";
```

---

## Adding a Create/Edit Form

Build it on `FormDialog` (`src/components/FormDialog.tsx`) rather than a Sheet or a bare `Dialog`:

```tsx
<FormDialog
  open={open}
  onClose={() => onOpenChange(false)}
  title={mode === "add" ? "Add Widget" : "Edit Widget"}
  description="Add a widget to track."
  submitLabel={mode === "add" ? "Add Widget" : "Save Changes"}
  isSubmitting={isSaving}
  onSubmit={form.handleSubmit(onSubmit)}
  secondaryAction={mode === "edit" ? <Button type="button" variant="outline" onClick={handleDelete}>Delete</Button> : undefined}
>
  {/* fields only: no <form>, no footer */}
</FormDialog>
```

- The dialog is full screen on phones and centered from `md` up; size with `md:` classes.
- Wrap it in the react-hook-form `<Form {...form}>` provider when using react-hook-form.
- Give the first field `required` and an `aria-hidden` asterisk in its label; show errors inline (the shell sets `noValidate`).
- Use a `useTaskTitleField`-style hook only for plain-state forms; react-hook-form already focuses the first invalid field.

---

## Adding a New Page

```typescript
// 1. Create page component
// src/pages/MyPage.tsx
import { Navigation } from "@/components/Navigation";

const MyPage = () => {
  return (
    <div className="min-h-screen bg-background">
      <Navigation />
      <main className="container mx-auto p-4">
        {/* Page content */}
      </main>
    </div>
  );
};

export default MyPage;

// 2. Add route in App.tsx with lazy loading
import { lazy } from "react";
const MyPage = lazy(() => import("./pages/MyPage"));

// In Routes:
<Route path="/mypage" element={<MyPage />} />

// 3. Add navigation link in Navigation.tsx
```

---

## Using the TimePicker Component

The `TimePicker` is a native HTML5 time input wrapped with shadcn/ui styling.

**Component File**: `src/components/ui/scroll-time-picker.tsx`

**Props Interface**:

```typescript
interface TimePickerProps {
  value: string; // "HH:MM" 24-hour format (e.g., "14:30")
  onValueChange: (value: string) => void;
  disabled?: boolean;
  className?: string;
  id?: string;
  'aria-label'?: string;
  'aria-describedby'?: string;
}
```

**Usage Example**:

```typescript
import { TimePicker } from "@/components/ui/scroll-time-picker";
import { Label } from "@/components/ui/label";
import { useState } from "react";

const MyComponent = () => {
  const [time, setTime] = useState("09:00");

  return (
    <div>
      <Label htmlFor="my-time">Select Time</Label>
      <TimePicker
        id="my-time"
        value={time}
        onValueChange={setTime}
        aria-label="Select your preferred time"
      />
    </div>
  );
};
```

**Key Details**:

- 15-minute intervals via `step={900}` (`:00`, `:15`, `:30`, `:45`)
- Mobile browsers show native time pickers automatically
- Used in: `StartDayDialog.tsx`, `TaskEditDialog.tsx`, `archive/ArchiveEditor.tsx`, `archive/ArchiveTaskFields.tsx`

---

## Adding a New Context Method

```typescript
// 1. Define in interface (TimeTrackingContext.tsx)
interface TimeTrackingContextType {
  // ... existing methods
  myNewMethod: (param: string) => void;
}

// 2. Implement in provider
const myNewMethod = (param: string) => {
  // Implementation
};

// 3. Export in value object
return (
  <TimeTrackingContext.Provider
    value={{
      // ... existing values
      myNewMethod,
    }}
  >
    {children}
  </TimeTrackingContext.Provider>
);

// 4. Use in components
const { myNewMethod } = useTimeTracking();
myNewMethod("test");
```

---

## Adding a Data Service Method

```typescript
// 1. Add to interface (dataService.ts)
export interface DataService {
  // ... existing methods
  myDataOperation: (data: MyData) => Promise<void>;
}

// 2. Implement in LocalStorageService
class LocalStorageService implements DataService {
  async myDataOperation(data: MyData): Promise<void> {
    localStorage.setItem('my_key', JSON.stringify(data));
  }
}

// 3. Implement in SupabaseService
class SupabaseService implements DataService {
  async myDataOperation(data: MyData): Promise<void> {
    const user = await getCachedUser();
    await supabase.from('my_table').insert(data);
  }
}
```

---

## Modifying Database Schema

```typescript
// 1. Create Supabase migration
// supabase/migrations/YYYYMMDD_description.sql
ALTER TABLE tasks ADD COLUMN new_field TEXT;

// 2. Update TypeScript types (TimeTrackingContext.tsx)
export interface Task {
  // ... existing fields
  newField?: string;
}

// 3. Update dataService.ts to save/load new field
const taskData = {
  // ... existing fields
  new_field: task.newField,
};
```

---

## Managing Clients

Clients are a managed entity (added in client-management feature) that backs the project form's client dropdown.

**Client type** (`src/contexts/TimeTrackingContext.tsx`):

```typescript
{ id: string; name: string; archived: boolean; createdAt: string; 
  addressStreet?: string; addressCity?: string; addressState?: string; 
  addressZip?: string; addressCountry?: string; contactName?: string; 
  contactEmail?: string; contactWebsite?: string }
```

**Storage**:

- Guest mode: localStorage via `localStorageService/clients.ts`
- Authenticated: Supabase `clients` table (`supabase/migrations/20260530_clients.sql`)

**Reconciliation** (runs silently on app load):

- Automatically adds any project client names not in the client list
- Idempotent and backwards-compatible
- Covers both first-run and CSV-imported clients

**Context methods**:

- `addClient(data)` → `Client | null`
- `updateClient(id, data)` → `Client | null`
- `archiveClient(id)` → error message (if blocking projects) or `null` (success)
- `restoreClient(id)`
- `archiveProject(id)`, `restoreProject(id)` (guard: clients can't be archived while owning active projects)

---

## Electron Desktop Build

Ship as native Mac (DMG) or Windows (NSIS) app via Electron 30+.

**Key files**:

- `electron/main.ts` — Electron main process
- `electron/tsconfig.json` — CJS compilation
- `vite.electron.config.ts` — main process bundling
- `package.json` `"build"` key — electron-builder config

**npm scripts**:

```bash
pnpm electron:build:main   # compile electron/main.ts → dist-electron/main.cjs
pnpm electron:dev          # dev + Electron
pnpm electron:preview      # production build in Electron (no packaging)
pnpm electron:build        # full production build + package (DMG/NSIS)
```

**Architecture notes**:

- Main process compiled to CJS (`dist-electron/main.cjs`), outputs in `dist-electron-build/`
- Production uses `BrowserRouter` with custom `app://` protocol (not HashRouter)
- Dev loads from `http://localhost:8080`
- Built via electron-builder, releases attached to GitHub Release

---

## AI Task Checklists

### Add a new task property

1. Update `Task` interface in `src/contexts/TimeTrackingContext.tsx`
2. Update task creation in `startNewTask()`
3. Update database schema if using Supabase
4. Update `src/services/dataService.ts` to save/load new property
5. Update UI components to display/edit property
6. Test in both guest and authenticated modes

### Add a new page

1. Create page component in `src/pages/`
2. Add route in `App.tsx` with lazy loading
3. Add navigation link in `Navigation.tsx`
4. Follow existing page layout patterns
5. Test routing and navigation

### Fix a bug

1. **Reproduce**: Understand the bug completely
2. **Locate**: Find the relevant code
3. **Fix**: Make minimal changes
4. **Test**: Verify fix in both guest and authenticated modes
5. **Document**: Add comments if logic is complex

### Add export/import functionality

1. Study existing `exportToCSV()` and `importFromCSV()`
2. Follow the exact CSV schema format
3. Handle errors gracefully
4. Validate data before import
5. Test with sample data files in `tests/` directory
