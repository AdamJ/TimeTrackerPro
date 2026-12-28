-- The hosted database has these two columns, but no file in supabase/ creates
-- them, and the app can't save board tasks without them. Types, defaults, and
-- comments are copied from the hosted table.
ALTER TABLE planned_tasks
  ADD COLUMN IF NOT EXISTS time_entries jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS time_spent bigint NOT NULL DEFAULT 0;

COMMENT ON COLUMN planned_tasks.time_entries IS
  'Array of { taskId: string, duration: number (ms), date: string (YYYY-MM-DD) }';
COMMENT ON COLUMN planned_tasks.time_spent IS
  'Denormalized total milliseconds worked on this planned task across all sessions';
