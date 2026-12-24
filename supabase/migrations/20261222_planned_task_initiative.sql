-- Links a board task to one planning initiative. No foreign key, for the
-- reasons in 20261023_planning_initiatives.sql: the app clears the links when
-- an initiative is deleted, and reads a link to a missing one as unlinked.
ALTER TABLE planned_tasks
  ADD COLUMN IF NOT EXISTS initiative_id text;

CREATE INDEX IF NOT EXISTS idx_planned_tasks_initiative_id ON planned_tasks(initiative_id);
