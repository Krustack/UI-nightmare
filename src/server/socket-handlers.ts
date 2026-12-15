import type { Server } from "socket.io";
import { parse } from "cookie";
import { getEnv } from "@/server/env";
import { GameError, endGameByHost, getLeaderboard, hostSnapshot, joinPlayer, rejoinPlayer, resetGame, startGame, submitAnswer } from "@/server/game";
import { verifyHostToken, HOST_SESSION_COOKIE } from "@/lib/auth";
import type { ChallengeId } from "@/shared/challenges";

function sendError(ack: ((payload: unknown) => void) | undefined, code: string, message: string, retryAfterMs?: number) {
  if (!ack) {
    return;
  }
  ack({ ok: false, code, message, retryAfterMs });
}

function sendOk<T>(ack: ((payload: unknown) => void) | undefined, data: T) {
  if (!ack) {
    return;
  }
  ack({ ok: true, data });
}

const submitRateLimit = new Map<string, number[]>();

function isRateLimited(playerId: string, now: number): boolean {
  const oneMinuteAgo = now - 60_000;
  const history = (submitRateLimit.get(playerId) ?? []).filter((time) => time > oneMinuteAgo);
  history.push(now);
  submitRateLimit.set(playerId, history);
  return history.length > 20;
}

export function registerSocketHandlers(io: Server): void {
  io.use(async (socket, next) => {
    const rawCookie = socket.handshake.headers.cookie;
    if (!rawCookie) {
      socket.data.isHost = false;
      return next();
    }

    const cookies = parse(rawCookie);
    const token = cookies[HOST_SESSION_COOKIE];
    socket.data.isHost = await verifyHostToken(token);
    next();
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
        publicUrl: getEnv().PUBLIC_URL,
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
      const playerId = socket.data.playerId as string | undefined;
      const playerToken = typeof payload?.playerToken === "string" ? payload.playerToken : "";
      const challengeId = payload?.challengeId as ChallengeId | undefined;
      const answer = payload?.answer;

      if (!playerId || !playerToken || !challengeId) {
        sendError(ack, "INVALID_INPUT", "Invalid submit payload");
        return;
      }

      const now = Date.now();
      if (isRateLimited(playerId, now)) {
        sendError(ack, "TOO_FAST", "Too many attempts", 3000);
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
          const retryAfterMs = error.code === "TOO_FAST" ? 1500 : undefined;
          sendError(ack, error.code, error.message, retryAfterMs);
          return;
        }
        sendError(ack, "INVALID_INPUT", "Submit failed");
      }
    });
  });
}
