# Conventions — Timetraked

## Code Style (CRITICAL)

⚠️ **These rules MUST be followed — they are project requirements enforced by the linter.**

### Indentation & Quotes

- **Spaces, not tabs** — Always use spaces with width = 2
- **Quotes**: Always double quotes (`""`) — never single quotes (`''`)

### Component Patterns

```typescript
// ✅ CORRECT
export const MyComponent = () => {
  return (
    <div className="container">
      <p>Hello World</p>
    </div>
  );
};

// ❌ WRONG — Uses spaces and single quotes
export const MyComponent = () => {
  return (
    <div className='container'>
      <p>Hello World</p>
    </div>
  );
};
```

### File Naming

- **Components**: PascalCase (e.g., `TodayCard.tsx`, `NewTaskForm.tsx`)
- **Hooks**: camelCase with `use` prefix (e.g., `useAuth.tsx`)
- **Utilities**: camelCase (e.g., `timeUtil.ts`)
- **Config**: camelCase (e.g., `categories.ts`)

### Import Aliases

```typescript
// ✅ CORRECT — Use @ alias for src imports
import { Task } from '@/contexts/TimeTrackingContext';
import { Button } from '@/components/ui/button';

// ❌ WRONG — Never use relative paths
import { Task } from '../../contexts/TimeTrackingContext';
```

---

## UI & Styling Conventions

### Design System

- **Radix for behavior, our components for appearance.** Radix handles focus, keyboard, dismissal, and ARIA; how things look is ours
- **Don't restyle hand-authored CSS unless asked**, and ask before editing `src/components/ui`
- **Use theme tokens** from `src/index.css` for every color (`bg-primary`, `bg-muted`, `text-chart-2`)
- **Never** use numbered color classes: Radix steps (`bg-blue-9`) generate no CSS, and Tailwind palette numbers (`bg-blue-500`) are off theme

### Icons

1. **Primary**: Radix Icons — [https://www.radix-ui.com/icons](https://www.radix-ui.com/icons)
2. **Fallback**: Lucide — [https://lucide.dev](https://lucide.dev)

### Spacing & Typography

- **Use theme values** for spacing and font sizes in utility classes
- Hand-authored component CSS sets its own values as component tokens

### Component Usage

```typescript
// ✅ CORRECT — Using our components
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";

<Button variant="default">Save</Button>

// ❌ WRONG — Creating custom button styles
<button className="bg-blue-500 px-4 py-2">Save</button>
```

---

## TypeScript Conventions

### Type Definitions

```typescript
// Main types defined in contexts
export interface Task {
  id: string;
  title: string;
  description?: string; // Optional fields use ?
  startTime: Date;
  endTime?: Date;
  duration?: number;
  project?: string;
  client?: string;
  category?: string;
}

// Use Partial<> for updates
updateTask: (taskId: string, updates: Partial<Task>) => void;
```

### Loose Type Checking

- `noImplicitAny: false` — Allows implicit any
- `strictNullChecks: false` — Allows null/undefined without explicit checks
- Use types where helpful, but not strictly enforced

---

## Naming Conventions

### Functions

- **Actions**: `startDay()`, `endDay()`, `startNewTask()`
- **Getters**: `getTotalDayDuration()`, `getCurrentTaskDuration()`
- **Setters**: `setIsDayStarted()`, `setTasks()`
- **Handlers**: `handleClick()`, `handleSubmit()`

### State Variables

- **Boolean**: `isDayStarted`, `isAuthenticated`, `loading`, `isSyncing`
- **Collections**: `tasks`, `projects`, `categories`, `archivedDays`
- **Single items**: `currentTask`, `user`, `dataService`

### Constants

- **UPPER_SNAKE_CASE**: `STORAGE_KEYS`, `DEFAULT_CATEGORIES`
