-- Keeps archived projects archived for signed-in users. Until this has run,
-- the app saves projects without the field and they load as active.
ALTER TABLE projects
  ADD COLUMN IF NOT EXISTS archived boolean NOT NULL DEFAULT false;
