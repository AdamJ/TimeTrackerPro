-- Keeps category descriptions for signed-in users. Until this has run, the app
-- saves categories without them.
ALTER TABLE categories
  ADD COLUMN IF NOT EXISTS description text;
