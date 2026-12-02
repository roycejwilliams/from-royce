-- Private essays stay in the database and the admin screen but are left out of
-- every public read. Run this before deploying code that reads is_private.
ALTER TABLE post ADD COLUMN IF NOT EXISTS is_private boolean NOT NULL DEFAULT false;
