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

-- Mensajes privados entre jugadores
CREATE TABLE IF NOT EXISTS messages (
  id         BIGSERIAL PRIMARY KEY,
  from_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  to_id      INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  body       TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  read_at    TIMESTAMPTZ,
  deleted    BOOLEAN NOT NULL DEFAULT false
);
CREATE INDEX IF NOT EXISTS messages_pair ON messages (LEAST(from_id, to_id), GREATEST(from_id, to_id), id);
CREATE INDEX IF NOT EXISTS messages_unread ON messages (to_id) WHERE read_at IS NULL;
-- Jugadores bloqueados (no pueden escribirte)
CREATE TABLE IF NOT EXISTS blocks (
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  blocked_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, blocked_id)
);
-- Denuncias de mensajes (las revisa el administrador)
CREATE TABLE IF NOT EXISTS reports (
  id          SERIAL PRIMARY KEY,
  reporter_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  message_id  BIGINT REFERENCES messages(id) ON DELETE CASCADE,
  reason      TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  resolved_at TIMESTAMPTZ,
  UNIQUE (reporter_id, message_id)
);
-- Silenciar el chat de un jugador
ALTER TABLE users ADD COLUMN IF NOT EXISTS chat_muted_until TIMESTAMPTZ;
-- Ajustes globales (anuncio, mantenimiento…)
CREATE TABLE IF NOT EXISTS settings (
  key        TEXT PRIMARY KEY,
  value      JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
-- Registro de todo lo que hace el administrador
CREATE TABLE IF NOT EXISTS admin_log (
  id         SERIAL PRIMARY KEY,
  admin_id   INTEGER REFERENCES users(id) ON DELETE SET NULL,
  admin_name TEXT,
  action     TEXT NOT NULL,
  detail     JSONB NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Fin de temporada: doblones según el rango alcanzado (una sola vez)
ALTER TABLE seasons ADD COLUMN IF NOT EXISTS settled_at TIMESTAMPTZ;
CREATE TABLE IF NOT EXISTS season_payouts (
  season_id INTEGER NOT NULL REFERENCES seasons(id) ON DELETE CASCADE,
  user_id   INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  rank      INTEGER NOT NULL,
  points    INTEGER NOT NULL,
  coins     INTEGER NOT NULL,
  seen      BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (season_id, user_id)
);
-- Batallas contra bots jugadas en el servidor
CREATE TABLE IF NOT EXISTS bot_matches (
  id         UUID PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  crew_id    TEXT NOT NULL,
  result     TEXT,
  reason     TEXT,
  rounds     INTEGER NOT NULL DEFAULT 0,
  coins      INTEGER NOT NULL DEFAULT 0,
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  ended_at   TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS bot_matches_user ON bot_matches (user_id, ended_at);
-- Enlaces de invitación
ALTER TABLE users ADD COLUMN IF NOT EXISTS ref_code TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS users_ref_code ON users (ref_code) WHERE ref_code IS NOT NULL;
ALTER TABLE users ADD COLUMN IF NOT EXISTS referred_by INTEGER REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE users ADD COLUMN IF NOT EXISTS referral_paid_at TIMESTAMPTZ;

-- Retratos de carta desbloqueados (logro: 10 copias de la misma carta a la vez)
CREATE TABLE IF NOT EXISTS portraits (
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  card_id     TEXT NOT NULL,
  unlocked_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, card_id)
);
-- Intercambios de cartas repetidas entre jugadores
CREATE TABLE IF NOT EXISTS trades (
  id          SERIAL PRIMARY KEY,
  from_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  to_id       INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  give        JSONB NOT NULL,
  want        JSONB NOT NULL,
  status      TEXT NOT NULL DEFAULT 'open',
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  resolved_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS trades_open ON trades (to_id, status);

-- Torneos (eliminatoria). Oficiales: los crea el administrador, entrada gratis y premio del juego.
-- De jugadores: públicos o solo para amigos, con premio opcional del creador y/o inscripción.
CREATE TABLE IF NOT EXISTS tournaments (
  id           SERIAL PRIMARY KEY,
  name         TEXT NOT NULL,
  official     BOOLEAN NOT NULL DEFAULT false,
  creator_id   INTEGER REFERENCES users(id) ON DELETE SET NULL,
  visibility   TEXT NOT NULL DEFAULT 'public',
  code         TEXT NOT NULL,
  size         INTEGER NOT NULL,
  entry_fee    INTEGER NOT NULL DEFAULT 0,
  prize        INTEGER NOT NULL DEFAULT 0,          -- lo que pone el creador o el juego (oficial)
  status       TEXT NOT NULL DEFAULT 'open',        -- open | running | finished | cancelled
  round        INTEGER NOT NULL DEFAULT 0,
  starts_at    TIMESTAMPTZ,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  finished_at  TIMESTAMPTZ,
  winner_id    INTEGER REFERENCES users(id) ON DELETE SET NULL,
  runner_id    INTEGER REFERENCES users(id) ON DELETE SET NULL,
  payout       JSONB
);
CREATE INDEX IF NOT EXISTS tournaments_status ON tournaments (status, official);
CREATE TABLE IF NOT EXISTS tournament_players (
  tournament_id INTEGER NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE,
  user_id       INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  paid          INTEGER NOT NULL DEFAULT 0,
  joined_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (tournament_id, user_id)
);
CREATE TABLE IF NOT EXISTS tournament_matches (
  id            SERIAL PRIMARY KEY,
  tournament_id INTEGER NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE,
  round         INTEGER NOT NULL,
  slot          INTEGER NOT NULL,
  p0            INTEGER REFERENCES users(id) ON DELETE SET NULL,
  p1            INTEGER REFERENCES users(id) ON DELETE SET NULL,
  ready0        BOOLEAN NOT NULL DEFAULT false,
  ready1        BOOLEAN NOT NULL DEFAULT false,
  status        TEXT NOT NULL DEFAULT 'pending',    -- pending | playing | done
  match_id      UUID,
  winner        INTEGER REFERENCES users(id) ON DELETE SET NULL,
  note          TEXT,
  deadline      TIMESTAMPTZ,
  UNIQUE (tournament_id, round, slot)
);

-- Tu pirata personalizable (sustituye a los héroes)
ALTER TABLE users ADD COLUMN IF NOT EXISTS look JSONB;
ALTER TABLE users ALTER COLUMN avatar SET DEFAULT 'pirate';

-- Tutorial inicial (premio: un Cofre del Náufrago, una sola vez)
ALTER TABLE users ADD COLUMN IF NOT EXISTS tutorial_done_at TIMESTAMPTZ;

-- Misiones diarias y premio por entrar cada día
CREATE TABLE IF NOT EXISTS daily_missions (
  user_id  INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  day      DATE NOT NULL,
  missions JSONB NOT NULL,
  PRIMARY KEY (user_id, day)
);
ALTER TABLE users ADD COLUMN IF NOT EXISTS streak INTEGER NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN IF NOT EXISTS last_claim_day DATE;

-- Cofres regalados por el administrador: se abren cuando el jugador quiera
CREATE TABLE IF NOT EXISTS gift_chests (
  id         SERIAL PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  chest_id   TEXT NOT NULL,
  note       TEXT,
  from_name  TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  opened_at  TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS gift_chests_user ON gift_chests (user_id) WHERE opened_at IS NULL;

-- Pase de temporada (por temporada). premium: reservado para una futura fila de pago.
CREATE TABLE IF NOT EXISTS season_pass (
  user_id   INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  season_id INTEGER NOT NULL REFERENCES seasons(id) ON DELETE CASCADE,
  xp        INTEGER NOT NULL DEFAULT 0,
  claimed   INTEGER[] NOT NULL DEFAULT '{}',
  premium   BOOLEAN NOT NULL DEFAULT false,
  PRIMARY KEY (user_id, season_id)
);

-- Arenas: copas permanentes y la arena más alta alcanzada (no se baja de ella)
ALTER TABLE users ADD COLUMN IF NOT EXISTS trophies INTEGER NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN IF NOT EXISTS arena INTEGER NOT NULL DEFAULT 1;
ALTER TABLE trades ADD COLUMN IF NOT EXISTS fee INTEGER NOT NULL DEFAULT 0;

-- Avisos de una sola vez (NEWS en shared/config.js)
ALTER TABLE users ADD COLUMN IF NOT EXISTS news_seen INTEGER NOT NULL DEFAULT 0;
