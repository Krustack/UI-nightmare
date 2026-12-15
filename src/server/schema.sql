CREATE TABLE IF NOT EXISTS game (
  id          INTEGER PRIMARY KEY CHECK (id = 1),
  pin         TEXT    NOT NULL,
  status      TEXT    NOT NULL CHECK (status IN ('LOBBY','PLAYING','FINISHED')),
  seed        TEXT    NOT NULL,
  created_at  INTEGER NOT NULL,
  start_at    INTEGER
);

CREATE TABLE IF NOT EXISTS player (
  id              TEXT    PRIMARY KEY,
  name            TEXT    NOT NULL,
  name_key        TEXT    NOT NULL UNIQUE,
  token           TEXT    NOT NULL,
  joined_at       INTEGER NOT NULL,
  score           INTEGER NOT NULL DEFAULT 0,
  current_index   INTEGER NOT NULL DEFAULT 0,
  finished        INTEGER NOT NULL DEFAULT 0,
  finish_rank     INTEGER,
  last_scored_at  INTEGER,
  last_submit_at  INTEGER
);

CREATE TABLE IF NOT EXISTS done (
  player_id     TEXT NOT NULL REFERENCES player(id) ON DELETE CASCADE,
  challenge_id  TEXT NOT NULL,
  PRIMARY KEY (player_id, challenge_id)
);

CREATE INDEX IF NOT EXISTS idx_player_rank ON player (score DESC, last_scored_at ASC);
