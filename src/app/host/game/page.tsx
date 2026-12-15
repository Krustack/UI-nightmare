"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { getSocket } from "@/lib/socket-client";
import styles from "./page.module.css";

type Ack<T> =
  | { ok: true; data: T }
  | { ok: false; code: string; message: string; retryAfterMs?: number };

type HostSnapshot = {
  game: {
    pin: string;
    status: "LOBBY" | "PLAYING" | "FINISHED";
    seed: string;
    startAt: number | null;
  } | null;
  publicUrl: string;
  players: Array<{ id: string; name: string; finished: boolean }>;
  ranking: Array<{ id: string; name: string; score: number; challengesDone: number; finished: boolean }>;
};

export default function HostGamePage() {
  const socket = useMemo(() => getSocket(), []);
  const router = useRouter();
  const [snapshot, setSnapshot] = useState<HostSnapshot | null>(null);
  const [error, setError] = useState("");

  const watch = useCallback(() => {
    socket.emit("host:watch", {}, (ack: Ack<HostSnapshot>) => {
      if (!ack?.ok) {
        setError(ack?.message ?? "Host watch failed");
        return;
      }
      setSnapshot(ack.data);
    });
  }, [socket]);

  useEffect(() => {
    socket.connect();
    watch();

    const playersHandler = (payload: { players: HostSnapshot["players"] }) => {
      setSnapshot((prev) => (prev ? { ...prev, players: payload.players } : prev));
    };
    const rankingHandler = (payload: { ranking: HostSnapshot["ranking"] }) => {
      setSnapshot((prev) => (prev ? { ...prev, ranking: payload.ranking } : prev));
    };
    const startedHandler = () => watch();
    const endedHandler = (payload: { finalRanking?: HostSnapshot["ranking"] }) => {
      setSnapshot((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          game: prev.game ? { ...prev.game, status: "FINISHED" } : prev.game,
          ranking: payload?.finalRanking ?? prev.ranking,
        };
      });
    };

    socket.on("players:update", playersHandler);
    socket.on("leaderboard:update", rankingHandler);
    socket.on("game:started", startedHandler);
    socket.on("game:ended", endedHandler);

    return () => {
      socket.off("players:update", playersHandler);
      socket.off("leaderboard:update", rankingHandler);
      socket.off("game:started", startedHandler);
      socket.off("game:ended", endedHandler);
    };
  }, [socket, watch]);

  const createGame = () => {
    socket.emit("host:create", {}, (ack: Ack<{ pin: string }>) => {
      if (!ack?.ok) {
        setError(ack?.message ?? "Create failed");
        return;
      }
      watch();
    });
  };

  const startGame = () => {
    socket.emit("host:start", {}, (ack: Ack<{ startAt: number }>) => {
      if (!ack?.ok) {
        setError(ack?.message ?? "Start failed");
      }
    });
  };

  const endGame = () => {
    socket.emit("host:end", {}, (ack: Ack<{ ended: boolean }>) => {
      if (!ack?.ok) {
        setError(ack?.message ?? "End failed");
      }
    });
  };

  const logout = async () => {
    await fetch("/api/host/login", { method: "DELETE" });
    router.push("/host/login");
  };

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <h1>Host Dashboard</h1>
        <div className={styles.controls}>
          <button type="button" onClick={createGame}>
            Create New Game
          </button>
          <button type="button" onClick={startGame} disabled={!snapshot?.game || snapshot.game.status !== "LOBBY"}>
            Start Game
          </button>
          <button type="button" onClick={endGame} disabled={!snapshot?.game || snapshot.game.status === "FINISHED"}>
            End Game
          </button>
          <button type="button" onClick={logout}>
            Logout
          </button>
        </div>
      </header>

      {snapshot?.game ? (
        <section className={styles.info}>
          <p>Status: {snapshot.game.status}</p>
          <p>PIN: {snapshot.game.pin}</p>
          <p>
            Join URL: {snapshot.publicUrl}
          </p>
        </section>
      ) : (
        <p>No active game yet.</p>
      )}

      <section className={styles.columns}>
        <article>
          <h2>Players ({snapshot?.players.length ?? 0})</h2>
          <ul>
            {(snapshot?.players ?? []).map((player) => (
              <li key={player.id}>
                {player.name} {player.finished ? "(done)" : ""}
              </li>
            ))}
          </ul>
        </article>
        <article>
          <h2>Leaderboard</h2>
          <ol>
            {(snapshot?.ranking ?? []).map((row) => (
              <li key={row.id}>
                {row.name}: {row.score} pts ({row.challengesDone}/5)
              </li>
            ))}
          </ol>
        </article>
      </section>

      {error ? <p className={styles.error}>{error}</p> : null}
    </main>
  );
}
