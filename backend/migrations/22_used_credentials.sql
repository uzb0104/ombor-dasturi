-- Track issued logins and password hashes so no login or password can ever be reused by another account
CREATE TABLE IF NOT EXISTS used_credentials (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  login_normalized TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_used_credentials_login ON used_credentials (login_normalized);
CREATE INDEX IF NOT EXISTS idx_used_credentials_user ON used_credentials (user_id);
