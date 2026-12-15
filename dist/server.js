"use strict";
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));

// server.ts
var import_node_http = require("http");
var import_next = __toESM(require("next"));
var import_socket = require("socket.io");

// src/server/env.ts
var import_zod = require("zod");
var envSchema = import_zod.z.object({
  HOST_PASSWORD: import_zod.z.string().min(8, "HOST_PASSWORD is required"),
  AUTH_SECRET: import_zod.z.string().min(32, "AUTH_SECRET must be at least 32 characters"),
  DATABASE_PATH: import_zod.z.string().default("/data/game.db"),
  PORT: import_zod.z.coerce.number().int().min(1).max(65535).default(3e3),
  PUBLIC_URL: import_zod.z.string().url().default("http://localhost:3000")
});
var cachedEnv = null;
function getEnv() {
  if (!cachedEnv) {
    cachedEnv = envSchema.parse(process.env);
  }
  return cachedEnv;
}

// src/server/db.ts
var import_node_fs = __toESM(require("fs"));
var import_node_path = __toESM(require("path"));
var import_better_sqlite3 = __toESM(require("better-sqlite3"));
var SCHEMA_VERSION = 1;
var dbInstance = null;
function resolveSchemaPath() {
  const candidates = [
    import_node_path.default.join(process.cwd(), "src", "server", "schema.sql"),
    import_node_path.default.join(process.cwd(), "dist", "schema.sql")
  ];
  for (const candidate of candidates) {
    if (import_node_fs.default.existsSync(candidate)) {
      return candidate;
    }
  }
  throw new Error("schema.sql not found");
}
function migrate(db2) {
  const version = db2.pragma("user_version", { simple: true });
  if (version === SCHEMA_VERSION) {
    return;
  }
  db2.exec("DROP TABLE IF EXISTS done;");
  db2.exec("DROP TABLE IF EXISTS player;");
  db2.exec("DROP TABLE IF EXISTS game;");
  const schemaSql = import_node_fs.default.readFileSync(resolveSchemaPath(), "utf8");
  db2.exec(schemaSql);
  db2.pragma(`user_version = ${SCHEMA_VERSION}`);
}
function getDb() {
  if (dbInstance) {
    return dbInstance;
  }
  const env2 = getEnv();
  dbInstance = new import_better_sqlite3.default(env2.DATABASE_PATH);
  dbInstance.pragma("journal_mode = WAL");
  dbInstance.pragma("synchronous = NORMAL");
  dbInstance.pragma("foreign_keys = ON");
  dbInstance.pragma("busy_timeout = 5000");
  migrate(dbInstance);
  return dbInstance;
}

// src/server/socket-handlers.ts
var import_cookie = require("cookie");

// src/server/game.ts
var import_node_crypto = __toESM(require("crypto"));

// src/shared/challenges.ts
var STAGE_COUNT = 5;
var POINTS_PER_CHALLENGE = 10;
var FINISH_LIMIT = 5;
var FINISH_BONUS = [5, 4, 3, 2, 1];
var SUBMIT_COOLDOWN_MS = 1500;
var CHALLENGES = [
  { id: "popup-maze", title: "Close Every Popup", order: 1 },
  { id: "reverse-signup", title: "Reverse Signup", order: 2 },
  { id: "reverse-captcha", title: "Reverse Captcha", order: 3 },
  { id: "password-rules", title: "Impossible Password", order: 4 },
  { id: "final-boss", title: "Final Boss", order: 5 }
];
var CHALLENGE_ORDER = CHALLENGES.map((challenge) => challenge.id);

// src/server/scoring.ts
function pointsForChallenge() {
  return POINTS_PER_CHALLENGE;
}
function finishBonusForRank(rank) {
  if (rank <= 0 || rank > FINISH_BONUS.length) {
    return 0;
  }
  return FINISH_BONUS[rank - 1] ?? 0;
}

// src/shared/puzzles.ts
function xmur3(str) {
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i += 1) {
    h = Math.imul(h ^ str.charCodeAt(i), 3432918353);
    h = h << 13 | h >>> 19;
  }
  return function hash() {
    h = Math.imul(h ^ h >>> 16, 2246822507);
    h = Math.imul(h ^ h >>> 13, 3266489909);
    return (h ^= h >>> 16) >>> 0;
  };
}
function mulberry32(a) {
  return function random() {
    let t = a += 1831565813;
    t = Math.imul(t ^ t >>> 15, t | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function createRng(seed, id) {
  return mulberry32(xmur3(`${seed}:${id}`)());
}
function pick(rng, values) {
  return values[Math.floor(rng() * values.length)];
}
function shuffle(rng, values) {
  const arr = [...values];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}
function getPopupMazeSpec(seed) {
  const rng = createRng(seed, "popup-maze");
  const actionLabels = [
    "Accept all cookies",
    "Not now",
    "Close chat widget",
    "Hide ad",
    "Confirm pop-under",
    "Dismiss alert",
    "Keep browsing",
    "I understand"
  ];
  const closeMap = Array.from({ length: 4 }, () => Math.floor(rng() * actionLabels.length));
  return { popupCount: 4, actionLabels, closeMap };
}
function solvePopupMaze(seed, actions) {
  const spec = getPopupMazeSpec(seed);
  const open = Array.from({ length: spec.popupCount }, () => true);
  for (const action of actions) {
    let closedAny = false;
    for (let i = 0; i < spec.closeMap.length; i += 1) {
      if (spec.closeMap[i] === action) {
        open[i] = false;
        closedAny = true;
      }
    }
    if (!closedAny && action % 3 === 0) {
      const idx = action % spec.popupCount;
      open[idx] = true;
    }
  }
  return open.every((value) => value === false);
}
var FIRST_NAMES = ["Alex", "Mina", "Nara", "Tana", "Rin", "Ploy"];
var LAST_NAMES = ["Sato", "Miller", "Vega", "Singh", "Klein", "Lopez"];
var DOMAINS = ["mail", "portal", "box"];
var TLDS = ["com", "net", "dev"];
function getReverseSignupPersona(seed) {
  const rng = createRng(seed, "reverse-signup");
  const firstName = pick(rng, FIRST_NAMES);
  const lastName = pick(rng, LAST_NAMES);
  const birthYear = 1985 + Math.floor(rng() * 20);
  const birthMonth = 1 + Math.floor(rng() * 12);
  const birthDay = 1 + Math.floor(rng() * 28);
  const emailLeft = `${firstName.toLowerCase()}.${lastName.toLowerCase()}`;
  const emailMid = pick(rng, DOMAINS);
  const emailTld = pick(rng, TLDS);
  const denyTermsChecked = rng() > 0.5;
  return {
    firstName,
    lastName,
    birthYear,
    birthDay,
    birthMonth,
    emailLeft,
    emailMid,
    emailTld,
    denyTermsChecked
  };
}
var CAPTCHA_POOL = [
  { icon: "apple", kind: "fruit" },
  { icon: "banana", kind: "fruit" },
  { icon: "carrot", kind: "veg" },
  { icon: "broccoli", kind: "veg" },
  { icon: "circle", kind: "shape" },
  { icon: "triangle", kind: "shape" },
  { icon: "square", kind: "shape" },
  { icon: "cat", kind: "animal" },
  { icon: "dog", kind: "animal" },
  { icon: "grape", kind: "fruit" },
  { icon: "fox", kind: "animal" },
  { icon: "diamond", kind: "shape" }
];
function getCaptchaRounds(seed) {
  const rng = createRng(seed, "reverse-captcha");
  const targets = ["fruit", "shape", "animal"];
  return Array.from({ length: 3 }, (_, round) => {
    const target = targets[round % targets.length];
    const negate = rng() > 0.45;
    const cells = shuffle(rng, [...CAPTCHA_POOL]).slice(0, 9).map((item) => ({
      icon: item.icon,
      kind: item.kind
    }));
    const expectedIndices = cells.map((cell, idx) => ({ cell, idx })).filter(({ cell }) => negate ? cell.kind !== target : cell.kind === target).map(({ idx }) => idx).sort((a, b) => a - b);
    return {
      instruction: negate ? `Select every tile that is NOT ${target}` : `Select every ${target}`,
      cells,
      expectedIndices
    };
  });
}
var PASSWORD_CITIES = ["Paris", "Tokyo", "Lima", "Oslo", "Cairo", "Rome"];
function romanValue(ch) {
  if (ch === "I") return 1;
  if (ch === "V") return 5;
  if (ch === "X") return 10;
  if (ch === "L") return 50;
  if (ch === "C") return 100;
  return 0;
}
function romanSum(text) {
  const upper = text.toUpperCase();
  let total = 0;
  for (let i = 0; i < upper.length; i += 1) {
    const current = romanValue(upper[i]);
    const next2 = romanValue(upper[i + 1]);
    if (next2 > current) total -= current;
    else total += current;
  }
  return total;
}
function getPasswordRuleSpec(seed) {
  const rng = createRng(seed, "password-rules");
  const city = pick(rng, PASSWORD_CITIES);
  const token = `ZX${Math.floor(rng() * 90 + 10)}`;
  const romanTarget = [14, 16, 19, 21, 24][Math.floor(rng() * 5)];
  const roman = romanTarget === 14 ? "XIV" : romanTarget === 16 ? "XVI" : romanTarget === 19 ? "XIX" : romanTarget === 21 ? "XXI" : "XXIV";
  const referenceAnswer = `${city}!${token}-${roman}-safe`;
  return { city, token, romanTarget, referenceAnswer };
}
function getFinalBossSpec(seed) {
  const rng = createRng(seed, "final-boss");
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let displayCode = "";
  for (let i = 0; i < 8; i += 1) {
    displayCode += chars[Math.floor(rng() * chars.length)];
  }
  const expectedTypedCode = [...displayCode].reverse().join("");
  const sliderTarget = 10 + Math.floor(rng() * 81);
  const checksTarget = [rng() > 0.5, rng() > 0.5, rng() > 0.5];
  return { displayCode, expectedTypedCode, sliderTarget, checksTarget };
}

// src/server/validators/final-boss.ts
function validateFinalBoss(seed, answer) {
  if (!answer || typeof answer !== "object") {
    return false;
  }
  const payload = answer;
  if (typeof payload.code !== "string") {
    return false;
  }
  if (typeof payload.sliderValue !== "number") {
    return false;
  }
  if (!Array.isArray(payload.checks) || payload.checks.length !== 3) {
    return false;
  }
  const spec = getFinalBossSpec(seed);
  const checks = payload.checks;
  return payload.code.toUpperCase() === spec.expectedTypedCode && Math.round(payload.sliderValue) === spec.sliderTarget && checks.every((value, index) => value === spec.checksTarget[index]);
}

// src/server/validators/password-rules.ts
function validatePasswordRules(seed, answer) {
  if (typeof answer !== "string") {
    return false;
  }
  if (answer.length < 12 || answer.length > 100) {
    return false;
  }
  const spec = getPasswordRuleSpec(seed);
  if (!answer.includes(spec.city)) {
    return false;
  }
  if (!answer.includes(spec.token)) {
    return false;
  }
  const romanMatches = answer.match(/[IVXLCDM]+/gi) ?? [];
  const hasRomanTarget = romanMatches.some((roman) => romanSum(roman) === spec.romanTarget);
  return hasRomanTarget;
}

// src/server/validators/popup-maze.ts
function validatePopupMaze(seed, answer) {
  if (!Array.isArray(answer)) {
    return false;
  }
  const actions = answer.filter((item) => Number.isInteger(item) && item >= 0 && item < 8);
  if (actions.length !== answer.length || actions.length === 0 || actions.length > 60) {
    return false;
  }
  return solvePopupMaze(seed, actions);
}

// src/server/validators/reverse-captcha.ts
function normalize(values) {
  return [...new Set(values.filter((value) => Number.isInteger(value) && value >= 0 && value < 9))].sort((a, b) => a - b);
}
function validateReverseCaptcha(seed, answer) {
  if (!answer || typeof answer !== "object") {
    return false;
  }
  const payload = answer;
  if (!Array.isArray(payload.rounds) || payload.rounds.length !== 3) {
    return false;
  }
  const expected = getCaptchaRounds(seed);
  for (let i = 0; i < 3; i += 1) {
    const selected = payload.rounds[i];
    if (!Array.isArray(selected)) {
      return false;
    }
    const selectedNormalized = normalize(selected);
    const expectedNormalized = normalize(expected[i].expectedIndices);
    if (selectedNormalized.length !== expectedNormalized.length || selectedNormalized.some((value, idx) => value !== expectedNormalized[idx])) {
      return false;
    }
  }
  return true;
}

// src/server/validators/reverse-signup.ts
function validateReverseSignup(seed, answer) {
  if (!answer || typeof answer !== "object") {
    return false;
  }
  const payload = answer;
  const expected = getReverseSignupPersona(seed);
  return payload.firstName === expected.firstName && payload.lastName === expected.lastName && payload.birthYear === expected.birthYear && payload.birthDay === expected.birthDay && payload.birthMonth === expected.birthMonth && payload.emailLeft === expected.emailLeft && payload.emailMid === expected.emailMid && payload.emailTld === expected.emailTld && payload.denyTermsChecked === expected.denyTermsChecked;
}

// src/server/game.ts
var GameError = class extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
};
var validators = {
  "popup-maze": validatePopupMaze,
  "reverse-signup": validateReverseSignup,
  "reverse-captcha": validateReverseCaptcha,
  "password-rules": validatePasswordRules,
  "final-boss": validateFinalBoss
};
function db() {
  return getDb();
}
function randomPin() {
  return String(1e5 + Math.floor(Math.random() * 9e5));
}
function randomSeed() {
  return import_node_crypto.default.randomBytes(8).toString("hex");
}
function getGameRow(tx) {
  return tx.prepare("SELECT pin, status, seed, start_at FROM game WHERE id = 1").get();
}
function resetGame() {
  const now = Date.now();
  const pin = randomPin();
  const seed = randomSeed();
  db().transaction(() => {
    db().prepare("DELETE FROM done").run();
    db().prepare("DELETE FROM player").run();
    db().prepare("DELETE FROM game").run();
    db().prepare("INSERT INTO game (id, pin, status, seed, created_at) VALUES (1, ?, 'LOBBY', ?, ?)").run(pin, seed, now);
  })();
  return { pin, seed };
}
function hostSnapshot() {
  const game = getGameRow(db());
  const players = db().prepare("SELECT id, name, finished FROM player ORDER BY joined_at ASC").all();
  const ranking = getLeaderboard();
  return {
    game: game ? {
      pin: game.pin,
      status: game.status,
      seed: game.seed,
      startAt: game.start_at
    } : null,
    players: players.map((row) => ({ ...row, finished: Boolean(row.finished) })),
    ranking
  };
}
function getLeaderboard() {
  const rows = db().prepare(
    "SELECT id, name, score, current_index AS challengesDone, finished FROM player ORDER BY score DESC, last_scored_at ASC, joined_at ASC"
  ).all();
  return rows.map((row) => ({ ...row, finished: Boolean(row.finished) }));
}
function joinPlayer(pin, name) {
  const cleanName = name.trim();
  const now = Date.now();
  return db().transaction(() => {
    const game = getGameRow(db());
    if (!game) throw new GameError("GAME_NOT_FOUND", "No active game");
    if (game.pin !== pin) throw new GameError("INVALID_PIN", "Invalid PIN");
    if (game.status !== "LOBBY") throw new GameError("GAME_ALREADY_STARTED", "Game already started");
    const count = db().prepare("SELECT COUNT(*) AS total FROM player").get();
    if (count.total >= 50) throw new GameError("ROOM_FULL", "Room is full");
    const playerId = import_node_crypto.default.randomUUID();
    const playerToken = import_node_crypto.default.randomBytes(16).toString("hex");
    try {
      db().prepare(
        "INSERT INTO player (id, name, name_key, token, joined_at, score, current_index, finished) VALUES (?, ?, ?, ?, ?, 0, 0, 0)"
      ).run(playerId, cleanName, cleanName.toLowerCase(), playerToken, now);
    } catch {
      throw new GameError("NAME_TAKEN", "Name already used in this game");
    }
    return { playerId, playerToken };
  })();
}
function startGame() {
  const startAt = Date.now() + 2500;
  const updated = db().prepare("UPDATE game SET status = 'PLAYING', start_at = ? WHERE id = 1 AND status = 'LOBBY'").run(startAt);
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
    seed: game.seed
  };
}
function endGameByHost() {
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
function rejoinPlayer(playerId, playerToken) {
  const game = getGameRow(db());
  if (!game) {
    throw new GameError("GAME_NOT_FOUND", "No active game");
  }
  const player = db().prepare("SELECT id, name, token, score, current_index, finished FROM player WHERE id = ?").get(playerId);
  if (!player || player.token !== playerToken) {
    throw new GameError("UNAUTHORIZED", "Player credentials are invalid");
  }
  return {
    game: {
      status: game.status,
      seed: game.seed,
      startAt: game.start_at,
      challengeOrder: CHALLENGE_ORDER
    },
    player: {
      id: player.id,
      name: player.name,
      score: player.score,
      currentIndex: player.current_index,
      finished: Boolean(player.finished)
    }
  };
}
function maybeFinishGame(tx) {
  const finishedCount = tx.prepare("SELECT COUNT(*) AS total FROM player WHERE finished = 1").get();
  const playerCount = tx.prepare("SELECT COUNT(*) AS total FROM player").get();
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
function submitAnswer(playerId, playerToken, challengeId, answer) {
  const now = Date.now();
  return db().transaction(() => {
    const game = getGameRow(db());
    if (!game) throw new GameError("GAME_NOT_FOUND", "Game not found");
    const player = db().prepare("SELECT id, name, token, score, current_index, finished, last_submit_at FROM player WHERE id = ?").get(playerId);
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
          finished: Boolean(player.finished)
        },
        endedByThisSubmit: false
      };
    }
    const doneResult = db().prepare("INSERT OR IGNORE INTO done (player_id, challenge_id) VALUES (?, ?)").run(player.id, challengeId);
    if (doneResult.changes === 0) {
      const fresh = db().prepare("SELECT score, current_index, finished FROM player WHERE id = ?").get(player.id);
      return {
        correct: true,
        pointsAwarded: 0,
        totalScore: fresh.score,
        next: {
          currentIndex: fresh.current_index,
          finished: Boolean(fresh.finished)
        },
        endedByThisSubmit: false
      };
    }
    let totalScore = player.score + pointsForChallenge();
    const nextIndex = player.current_index + 1;
    let finished = 0;
    let finishRank = null;
    let bonus = 0;
    if (nextIndex >= STAGE_COUNT) {
      const finishedCount = db().prepare("SELECT COUNT(*) AS total FROM player WHERE finished = 1").get();
      finishRank = finishedCount.total + 1;
      finished = 1;
      bonus = finishBonusForRank(finishRank);
      totalScore += bonus;
    }
    db().prepare(
      "UPDATE player SET score = ?, current_index = ?, finished = ?, finish_rank = ?, last_scored_at = ? WHERE id = ?"
    ).run(totalScore, Math.min(nextIndex, STAGE_COUNT), finished, finishRank, now, player.id);
    const endedByThisSubmit = maybeFinishGame(db());
    return {
      correct: true,
      pointsAwarded: pointsForChallenge() + bonus,
      totalScore,
      next: {
        currentIndex: Math.min(nextIndex, STAGE_COUNT),
        finished: Boolean(finished)
      },
      endedByThisSubmit
    };
  })();
}

// src/lib/auth.ts
var import_jose = require("jose");
var HOST_SESSION_COOKIE = "host_session";
function getSecret() {
  const value = process.env.AUTH_SECRET ?? "";
  return new TextEncoder().encode(value);
}
async function verifyHostToken(token) {
  if (!token) {
    return false;
  }
  try {
    const result = await (0, import_jose.jwtVerify)(token, getSecret());
    return result.payload.role === "host";
  } catch {
    return false;
  }
}

// src/server/socket-handlers.ts
function sendError(ack, code, message, retryAfterMs) {
  if (!ack) {
    return;
  }
  ack({ ok: false, code, message, retryAfterMs });
}
function sendOk(ack, data) {
  if (!ack) {
    return;
  }
  ack({ ok: true, data });
}
var submitRateLimit = /* @__PURE__ */ new Map();
function isRateLimited(playerId, now) {
  const oneMinuteAgo = now - 6e4;
  const history = (submitRateLimit.get(playerId) ?? []).filter((time) => time > oneMinuteAgo);
  history.push(now);
  submitRateLimit.set(playerId, history);
  return history.length > 20;
}
function registerSocketHandlers(io) {
  io.use(async (socket, next2) => {
    const rawCookie = socket.handshake.headers.cookie;
    if (!rawCookie) {
      socket.data.isHost = false;
      return next2();
    }
    const cookies = (0, import_cookie.parse)(rawCookie);
    const token = cookies[HOST_SESSION_COOKIE];
    socket.data.isHost = await verifyHostToken(token);
    next2();
  });
  io.on("connection", (socket) => {
    socket.on("host:watch", (_payload, ack) => {
      if (!socket.data.isHost) {
        sendError(ack, "UNAUTHORIZED", "Host authentication required");
        return;
      }
      socket.join("host");
      const snapshot = hostSnapshot();
      sendOk(ack, {
        ...snapshot,
        publicUrl: getEnv().PUBLIC_URL
      });
    });
    socket.on("host:create", (_payload, ack) => {
      if (!socket.data.isHost) {
        sendError(ack, "UNAUTHORIZED", "Host authentication required");
        return;
      }
      try {
        const game = resetGame();
        io.to("game").emit("game:reset", {});
        io.to("host").emit("players:update", { players: [] });
        io.to("host").emit("leaderboard:update", { ranking: [] });
        sendOk(ack, { pin: game.pin });
      } catch {
        sendError(ack, "INVALID_INPUT", "Unable to create game");
      }
    });
    socket.on("host:start", (_payload, ack) => {
      if (!socket.data.isHost) {
        sendError(ack, "UNAUTHORIZED", "Host authentication required");
        return;
      }
      try {
        const started = startGame();
        io.to("game").emit("game:started", started);
        io.to("host").emit("leaderboard:update", { ranking: getLeaderboard() });
        sendOk(ack, started);
      } catch (error) {
        const message = error instanceof Error ? error.message : "Unable to start game";
        sendError(ack, "INVALID_INPUT", message);
      }
    });
    socket.on("host:end", (_payload, ack) => {
      if (!socket.data.isHost) {
        sendError(ack, "UNAUTHORIZED", "Host authentication required");
        return;
      }
      try {
        const result = endGameByHost();
        if (result.changed) {
          io.to("game").emit("game:ended", {});
          io.to("host").emit("game:ended", { finalRanking: getLeaderboard() });
        }
        sendOk(ack, { ended: result.changed });
      } catch (error) {
        const message = error instanceof Error ? error.message : "Unable to end game";
        sendError(ack, "INVALID_INPUT", message);
      }
    });
    socket.on("player:join", (payload, ack) => {
      const pin = typeof payload?.pin === "string" ? payload.pin.trim() : "";
      const name = typeof payload?.name === "string" ? payload.name.trim() : "";
      if (!/^\d{6}$/.test(pin) || name.length < 1 || name.length > 20) {
        sendError(ack, "INVALID_INPUT", "Invalid join payload");
        return;
      }
      try {
        const result = joinPlayer(pin, name);
        socket.data.playerId = result.playerId;
        socket.join("game");
        const snapshot = hostSnapshot();
        io.to("host").emit("players:update", { players: snapshot.players });
        io.to("host").emit("leaderboard:update", { ranking: snapshot.ranking });
        sendOk(ack, result);
      } catch (error) {
        if (error instanceof GameError) {
          sendError(ack, error.code, error.message);
          return;
        }
        sendError(ack, "INVALID_INPUT", "Unable to join game");
      }
    });
    socket.on("player:rejoin", (payload, ack) => {
      const playerId = typeof payload?.playerId === "string" ? payload.playerId : "";
      const playerToken = typeof payload?.playerToken === "string" ? payload.playerToken : "";
      if (!playerId || !playerToken) {
        sendError(ack, "INVALID_INPUT", "Missing player credentials");
        return;
      }
      try {
        const snapshot = rejoinPlayer(playerId, playerToken);
        socket.data.playerId = playerId;
        socket.join("game");
        sendOk(ack, snapshot);
      } catch (error) {
        if (error instanceof GameError) {
          sendError(ack, error.code, error.message);
          return;
        }
        sendError(ack, "UNAUTHORIZED", "Unable to rejoin");
      }
    });
    socket.on("player:submit", (payload, ack) => {
      const playerId = socket.data.playerId;
      const playerToken = typeof payload?.playerToken === "string" ? payload.playerToken : "";
      const challengeId = payload?.challengeId;
      const answer = payload?.answer;
      if (!playerId || !playerToken || !challengeId) {
        sendError(ack, "INVALID_INPUT", "Invalid submit payload");
        return;
      }
      const now = Date.now();
      if (isRateLimited(playerId, now)) {
        sendError(ack, "TOO_FAST", "Too many attempts", 3e3);
        return;
      }
      try {
        const result = submitAnswer(playerId, playerToken, challengeId, answer);
        io.to("host").emit("leaderboard:update", { ranking: getLeaderboard() });
        if (result.endedByThisSubmit) {
          io.to("game").emit("game:ended", {});
          io.to("host").emit("game:ended", { finalRanking: getLeaderboard() });
        }
        sendOk(ack, result);
      } catch (error) {
        if (error instanceof GameError) {
          const retryAfterMs = error.code === "TOO_FAST" ? 1500 : void 0;
          sendError(ack, error.code, error.message, retryAfterMs);
          return;
        }
        sendError(ack, "INVALID_INPUT", "Submit failed");
      }
    });
  });
}

// server.ts
var env = getEnv();
var dev = process.env.NODE_ENV !== "production";
var app = (0, import_next.default)({ dev, dir: process.cwd() });
var handle = app.getRequestHandler();
void app.prepare().then(() => {
  getDb();
  const server = (0, import_node_http.createServer)((req, res) => {
    void handle(req, res);
  });
  const io = new import_socket.Server(server, {
    cors: {
      origin: true,
      credentials: true
    }
  });
  registerSocketHandlers(io);
  server.listen(env.PORT, () => {
    console.log(`LAN game listening on :${env.PORT}`);
  });
});
