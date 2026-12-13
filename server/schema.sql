-- Esquema de Cinco Mareas (PostgreSQL). Idempotente: se ejecuta al arrancar.

CREATE TABLE IF NOT EXISTS users (
  id            SERIAL PRIMARY KEY,
  username      TEXT NOT NULL,
  username_lc   TEXT NOT NULL UNIQUE,
  pass_hash     TEXT NOT NULL,
  pass_salt     TEXT NOT NULL,
  avatar        TEXT NOT NULL DEFAULT 'skull',
  hero_id       TEXT NOT NULL DEFAULT 'h_barbaferro',
  card_back     TEXT NOT NULL DEFAULT 'back_classic',
  coins         INTEGER NOT NULL DEFAULT 0 CHECK (coins >= 0),
  active_deck_id INTEGER,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_seen_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash  TEXT PRIMARY KEY,
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at  TIMESTAMPTZ NOT NULL
);

CREATE TABLE IF NOT EXISTS collection (
  user_id  INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  card_id  TEXT NOT NULL,
  qty      INTEGER NOT NULL CHECK (qty >= 0),
  PRIMARY KEY (user_id, card_id)
);

CREATE TABLE IF NOT EXISTS owned_items (
  user_id  INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  item_id  TEXT NOT NULL,
  acquired_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, item_id)
);

CREATE TABLE IF NOT EXISTS decks (
  id         SERIAL PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name       TEXT NOT NULL,
  cards      JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS seasons (
  id        SERIAL PRIMARY KEY,
  name      TEXT NOT NULL,
  starts_at TIMESTAMPTZ NOT NULL,
  ends_at   TIMESTAMPTZ NOT NULL
);

CREATE TABLE IF NOT EXISTS game_events (
  id          SERIAL PRIMARY KEY,
  name        TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  multiplier  NUMERIC(5,2) NOT NULL DEFAULT 1 CHECK (multiplier > 0),
  starts_at   TIMESTAMPTZ NOT NULL,
  ends_at     TIMESTAMPTZ NOT NULL
);

CREATE TABLE IF NOT EXISTS season_stats (
  season_id INTEGER NOT NULL REFERENCES seasons(id) ON DELETE CASCADE,
  user_id   INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  points    INTEGER NOT NULL DEFAULT 0,
  wins      INTEGER NOT NULL DEFAULT 0,
  losses    INTEGER NOT NULL DEFAULT 0,
  draws     INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (season_id, user_id)
);

CREATE TABLE IF NOT EXISTS season_claims (
  season_id INTEGER NOT NULL REFERENCES seasons(id) ON DELETE CASCADE,
  user_id   INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  tier      INTEGER NOT NULL,
  coins     INTEGER NOT NULL,
  claimed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (season_id, user_id, tier)
);

CREATE TABLE IF NOT EXISTS matches (
  id          UUID PRIMARY KEY,
  season_id   INTEGER REFERENCES seasons(id),
  mode        TEXT NOT NULL,
  p0          INTEGER NOT NULL REFERENCES users(id),
  p1          INTEGER NOT NULL REFERENCES users(id),
  hero0       TEXT NOT NULL,
  hero1       TEXT NOT NULL,
  winner      INTEGER,               -- 0, 1 o NULL (empate)
  reason      TEXT,
  rounds      INTEGER NOT NULL DEFAULT 0,
  final_hp    JSONB,
  started_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  ended_at    TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS matches_p0 ON matches(p0, started_at DESC);
CREATE INDEX IF NOT EXISTS matches_p1 ON matches(p1, started_at DESC);

-- La clave primaria impide conceder dos veces la recompensa de una partida.
CREATE TABLE IF NOT EXISTS match_rewards (
  match_id   UUID NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  result     TEXT NOT NULL,
  coins      INTEGER NOT NULL,
  rank_points INTEGER NOT NULL,
  formula    TEXT NOT NULL,
  multipliers JSONB NOT NULL DEFAULT '[]',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (match_id, user_id)
);

CREATE TABLE IF NOT EXISTS friendships (
  requester  INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  addressee  INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status     TEXT NOT NULL CHECK (status IN ('pending','accepted')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (requester, addressee),
  CHECK (requester <> addressee)
);

CREATE TABLE IF NOT EXISTS invites (
  id         SERIAL PRIMARY KEY,
  from_user  INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  to_user    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  room_code  TEXT NOT NULL,
  status     TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','accepted','declined','expired')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ NOT NULL
);

-- Registro de movimientos económicos (auditoría).
CREATE TABLE IF NOT EXISTS ledger (
  id         SERIAL PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  amount     INTEGER NOT NULL,
  reason     TEXT NOT NULL,
  detail     JSONB NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Suspensiones de cuentas (panel de administración)
ALTER TABLE users ADD COLUMN IF NOT EXISTS suspended_until TIMESTAMPTZ;
ALTER TABLE users ADD COLUMN IF NOT EXISTS suspend_reason TEXT;

-- Inicio de sesión con Google
ALTER TABLE users ADD COLUMN IF NOT EXISTS google_sub TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS email TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS users_google_sub ON users(google_sub) WHERE google_sub IS NOT NULL;
