-- Username-first administrative authentication with an explicit legacy transition.
-- Existing usernames remain NULL until each account receives an owner-confirmed value.
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS username VARCHAR(32) CHARACTER SET ascii COLLATE ascii_general_ci NULL AFTER role_id,
  ADD UNIQUE INDEX IF NOT EXISTS uq_users_username (username),
  MODIFY COLUMN email VARCHAR(254) NULL;
