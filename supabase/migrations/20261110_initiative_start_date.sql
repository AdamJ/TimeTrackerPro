-- Optional start date for planning initiatives. Null means the initiative
-- starts on the day it was created.
ALTER TABLE planning_initiatives
  ADD COLUMN IF NOT EXISTS start_date date;
