import crypto from "node:crypto";
import type { Database } from "better-sqlite3";
import { CHALLENGE_ORDER, FINISH_LIMIT, STAGE_COUNT, SUBMIT_COOLDOWN_MS, type ChallengeId, type GameStatus } from "@/shared/challenges";
import { getDb } from "@/server/db";
import { finishBonusForRank, pointsForChallenge } from "@/server/scoring";
import { validateFinalBoss } from "@/server/validators/final-boss";
import { validatePasswordRules } from "@/server/validators/password-rules";
import { validatePopupMaze } from "@/server/validators/popup-maze";
import { validateReverseCaptcha } from "@/server/validators/reverse-captcha";
import { validateReverseSignup } from "@/server/validators/reverse-signup";

export class GameError extends Error {
  code: string;

  constructor(code: string, message: string) {
    super(message);
    this.code = code;
  }
}

type GameRow = {
  pin: string;
  status: GameStatus;
  seed: string;
  start_at: number | null;
};

type PlayerRow = {
  id: string;
  name: string;
  token: string;
  score: number;
  current_index: number;
  finished: number;
  last_submit_at: number | null;
};

const validators: Record<ChallengeId, (seed: string, answer: unknown) => boolean> = {
  "popup-maze": validatePopupMaze,
  "reverse-signup": validateReverseSignup,
  "reverse-captcha": validateReverseCaptcha,
  "password-rules": validatePasswordRules,
  "final-boss": validateFinalBoss,
};

function db(): Database {
  return getDb();
}

function randomPin(): string {
  return String(100000 + Math.floor(Math.random() * 900000));
}

function randomSeed(): string {
  return crypto.randomBytes(8).toString("hex");
}

function getGameRow(tx: Database): GameRow | undefined {
  return tx
    .prepare("SELECT pin, status, seed, start_at FROM game WHERE id = 1")
    .get() as GameRow | undefined;
}

export function resetGame(): { pin: string; seed: string } {
  const now = Date.now();
  const pin = randomPin();
  const seed = randomSeed();

  db().transaction(() => {
    db().prepare("DELETE FROM done").run();
    db().prepare("DELETE FROM player").run();
    db().prepare("DELETE FROM game").run();
    db()
      .prepare("INSERT INTO game (id, pin, status, seed, created_at) VALUES (1, ?, 'LOBBY', ?, ?)")
      .run(pin, seed, now);
  })();

  return { pin, seed };
}

export function hostSnapshot() {
  const game = getGameRow(db());
  const players = db()
    .prepare("SELECT id, name, finished FROM player ORDER BY joined_at ASC")
    .all() as Array<{ id: string; name: string; finished: number }>;
  const ranking = getLeaderboard();

  return {
    game: game
      ? {
          pin: game.pin,
          status: game.status,
          seed: game.seed,
          startAt: game.start_at,
        }
      : null,
    players: players.map((row) => ({ ...row, finished: Boolean(row.finished) })),
    ranking,
  };
}

export function getLeaderboard() {
  const rows = db()
    .prepare(
      "SELECT id, name, score, current_index AS challengesDone, finished FROM player ORDER BY score DESC, last_scored_at ASC, joined_at ASC",
    )
    .all() as Array<{
    id: string;
    name: string;
    score: number;
    challengesDone: number;
    finished: number;
  }>;

  return rows.map((row) => ({ ...row, finished: Boolean(row.finished) }));
}

export function joinPlayer(pin: string, name: string) {
  const cleanName = name.trim();
  const now = Date.now();

  return db().transaction(() => {
    const game = getGameRow(db());
    if (!game) throw new GameError("GAME_NOT_FOUND", "No active game");
    if (game.pin !== pin) throw new GameError("INVALID_PIN", "Invalid PIN");
    if (game.status !== "LOBBY") throw new GameError("GAME_ALREADY_STARTED", "Game already started");

    const count = db().prepare("SELECT COUNT(*) AS total FROM player").get() as { total: number };
    if (count.total >= 50) throw new GameError("ROOM_FULL", "Room is full");

    const playerId = crypto.randomUUID();
    const playerToken = crypto.randomBytes(16).toString("hex");

    try {
      db()
        .prepare(
          "INSERT INTO player (id, name, name_key, token, joined_at, score, current_index, finished) VALUES (?, ?, ?, ?, ?, 0, 0, 0)",
        )
        .run(playerId, cleanName, cleanName.toLowerCase(), playerToken, now);
    } catch {
      throw new GameError("NAME_TAKEN", "Name already used in this game");
    }

    return { playerId, playerToken };
  })();
}

export function startGame() {
  const startAt = Date.now() + 2500;
  const updated = db()
    .prepare("UPDATE game SET status = 'PLAYING', start_at = ? WHERE id = 1 AND status = 'LOBBY'")
    .run(startAt);

  if (updated.changes !== 1) {
    throw new GameError("INVALID_INPUT", "Game cannot be started");
  }

  const game = getGameRow(db());
  if (!game) {
    throw new GameError("GAME_NOT_FOUND", "No active game");
  }

  return {
    startAt,
    challengeOrder: CHALLENGE_ORDER,
    seed: game.seed,
  };
}

export function endGameByHost() {
  const game = getGameRow(db());
  if (!game) {
    throw new GameError("GAME_NOT_FOUND", "No active game");
  }

  if (game.status === "FINISHED") {
    return { changed: false };
  }

  const result = db().prepare("UPDATE game SET status = 'FINISHED' WHERE id = 1").run();
  return { changed: result.changes === 1 };
}

export function rejoinPlayer(playerId: string, playerToken: string) {
  const game = getGameRow(db());
  if (!game) {
    throw new GameError("GAME_NOT_FOUND", "No active game");
  }

  const player = db()
    .prepare("SELECT id, name, token, score, current_index, finished FROM player WHERE id = ?")
    .get(playerId) as PlayerRow | undefined;

  if (!player || player.token !== playerToken) {
    throw new GameError("UNAUTHORIZED", "Player credentials are invalid");
  }

  return {
    game: {
      status: game.status,
      seed: game.seed,
      startAt: game.start_at,
      challengeOrder: CHALLENGE_ORDER,
    },
    player: {
      id: player.id,
      name: player.name,
      score: player.score,
      currentIndex: player.current_index,
      finished: Boolean(player.finished),
    },
  };
}

function maybeFinishGame(tx: Database): boolean {
  const finishedCount = tx.prepare("SELECT COUNT(*) AS total FROM player WHERE finished = 1").get() as { total: number };
  const playerCount = tx.prepare("SELECT COUNT(*) AS total FROM player").get() as { total: number };
  const target = Math.min(FINISH_LIMIT, playerCount.total);
  if (target === 0) {
    return false;
  }

  if (finishedCount.total < target) {
    return false;
  }

  const updated = tx.prepare("UPDATE game SET status = 'FINISHED' WHERE id = 1 AND status = 'PLAYING'").run();
  return updated.changes === 1;
}

export function submitAnswer(playerId: string, playerToken: string, challengeId: ChallengeId, answer: unknown) {
  const now = Date.now();

  return db().transaction(() => {
    const game = getGameRow(db());
    if (!game) throw new GameError("GAME_NOT_FOUND", "Game not found");

    const player = db()
      .prepare("SELECT id, name, token, score, current_index, finished, last_submit_at FROM player WHERE id = ?")
      .get(playerId) as PlayerRow | undefined;

    if (!player || player.token !== playerToken) {
      throw new GameError("UNAUTHORIZED", "Invalid player credentials");
    }

    if (game.status !== "PLAYING") {
      throw new GameError("GAME_ENDED", "Game is not in PLAYING state");
    }

    const elapsed = player.last_submit_at ? now - player.last_submit_at : Number.POSITIVE_INFINITY;
    if (elapsed < SUBMIT_COOLDOWN_MS) {
      throw new GameError("TOO_FAST", "Please wait before submitting again");
    }

    db().prepare("UPDATE player SET last_submit_at = ? WHERE id = ?").run(now, player.id);

    const expectedChallengeId = CHALLENGE_ORDER[player.current_index];
    if (expectedChallengeId !== challengeId) {
      throw new GameError("WRONG_STAGE", "Challenge does not match current stage");
    }

    const isCorrect = validators[challengeId](game.seed, answer);
    if (!isCorrect) {
      return {
        correct: false,
        pointsAwarded: 0,
        totalScore: player.score,
        next: {
          currentIndex: player.current_index,
          finished: Boolean(player.finished),
        },
        endedByThisSubmit: false,
      };
    }

    const doneResult = db().prepare("INSERT OR IGNORE INTO done (player_id, challenge_id) VALUES (?, ?)").run(player.id, challengeId);
    if (doneResult.changes === 0) {
      const fresh = db().prepare("SELECT score, current_index, finished FROM player WHERE id = ?").get(player.id) as {
        score: number;
        current_index: number;
        finished: number;
      };
      return {
        correct: true,
        pointsAwarded: 0,
        totalScore: fresh.score,
        next: {
          currentIndex: fresh.current_index,
          finished: Boolean(fresh.finished),
        },
        endedByThisSubmit: false,
      };
    }

    let totalScore = player.score + pointsForChallenge();
    const nextIndex = player.current_index + 1;
    let finished = 0;
    let finishRank: number | null = null;
    let bonus = 0;

    if (nextIndex >= STAGE_COUNT) {
      const finishedCount = db().prepare("SELECT COUNT(*) AS total FROM player WHERE finished = 1").get() as { total: number };
      finishRank = finishedCount.total + 1;
      finished = 1;
      bonus = finishBonusForRank(finishRank);
      totalScore += bonus;
    }

    db()
      .prepare(
        "UPDATE player SET score = ?, current_index = ?, finished = ?, finish_rank = ?, last_scored_at = ? WHERE id = ?",
      )
      .run(totalScore, Math.min(nextIndex, STAGE_COUNT), finished, finishRank, now, player.id);

    const endedByThisSubmit = maybeFinishGame(db());

    return {
      correct: true,
      pointsAwarded: pointsForChallenge() + bonus,
      totalScore,
      next: {
        currentIndex: Math.min(nextIndex, STAGE_COUNT),
        finished: Boolean(finished),
      },
      endedByThisSubmit,
    };
  })();
}
