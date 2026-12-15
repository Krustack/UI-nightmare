"use client";

import { useEffect, useMemo, useState, type ComponentType } from "react";
import { useRouter } from "next/navigation";
import PopupMazeChallenge from "@/challenges/popup-maze";
import ReverseSignupChallenge from "@/challenges/reverse-signup";
import ReverseCaptchaChallenge from "@/challenges/reverse-captcha";
import PasswordRulesChallenge from "@/challenges/password-rules";
import FinalBossChallenge from "@/challenges/final-boss";
import type { ChallengeProps } from "@/challenges/types";
import { SUBMIT_COOLDOWN_MS, type ChallengeId } from "@/shared/challenges";
import { getSocket } from "@/lib/socket-client";
import styles from "./page.module.css";

type Ack<T> =
  | { ok: true; data: T }
  | { ok: false; code: string; message: string; retryAfterMs?: number };

type Snapshot = {
  game: {
    status: "LOBBY" | "PLAYING" | "FINISHED";
    seed: string;
    startAt: number | null;
    challengeOrder: ChallengeId[];
  };
  player: {
    id: string;
    name: string;
    score: number;
    currentIndex: number;
    finished: boolean;
  };
};

const components: Record<ChallengeId, ComponentType<ChallengeProps>> = {
  "popup-maze": PopupMazeChallenge,
  "reverse-signup": ReverseSignupChallenge,
  "reverse-captcha": ReverseCaptchaChallenge,
  "password-rules": PasswordRulesChallenge,
  "final-boss": FinalBossChallenge,
};

export default function PlayPage() {
  const socket = useMemo(() => getSocket(), []);
  const router = useRouter();
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [cooldownLeft, setCooldownLeft] = useState(0);

  useEffect(() => {
    const rawCreds = localStorage.getItem("playerCreds");
    if (!rawCreds) {
      router.replace("/join");
      return;
    }

    const creds = JSON.parse(rawCreds) as { playerId: string; playerToken: string };
    socket.connect();

    socket.emit("player:rejoin", creds, (ack: Ack<Snapshot>) => {
      if (!ack?.ok) {
        localStorage.removeItem("playerCreds");
        router.replace("/join");
        return;
      }
      setSnapshot(ack.data);
    });

    const endedHandler = () => {
      setSnapshot((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          game: { ...prev.game, status: "FINISHED" },
        };
      });
    };

    const startedHandler = (payload: { startAt: number | null; challengeOrder: ChallengeId[]; seed: string }) => {
      setSnapshot((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          game: {
            ...prev.game,
            status: "PLAYING",
            startAt: payload.startAt,
            challengeOrder: payload.challengeOrder,
            seed: payload.seed,
          },
        };
      });
    };

    const resetHandler = () => {
      localStorage.removeItem("playerCreds");
      router.replace("/join");
    };

    socket.on("game:ended", endedHandler);
    socket.on("game:started", startedHandler);
    socket.on("game:reset", resetHandler);

    return () => {
      socket.off("game:ended", endedHandler);
      socket.off("game:started", startedHandler);
      socket.off("game:reset", resetHandler);
    };
  }, [router, socket]);

  useEffect(() => {
    if (cooldownLeft <= 0) {
      return;
    }

    const timer = setInterval(() => {
      setCooldownLeft((current) => Math.max(0, current - 100));
    }, 100);

    return () => clearInterval(timer);
  }, [cooldownLeft]);

  if (!snapshot) {
    return <main className={styles.page}>Connecting...</main>;
  }

  const { game, player } = snapshot;
  const currentChallengeId = game.challengeOrder[player.currentIndex];
  const ChallengeComponent = currentChallengeId ? components[currentChallengeId] : null;

  const submit = (answer: unknown) => {
    const rawCreds = localStorage.getItem("playerCreds");
    if (!rawCreds || !currentChallengeId) {
      return;
    }

    const creds = JSON.parse(rawCreds) as { playerId: string; playerToken: string };
    setError("");
    setBusy(true);

    socket.emit(
      "player:submit",
      {
        challengeId: currentChallengeId,
        answer,
        playerToken: creds.playerToken,
      },
      (ack: Ack<{
        correct: boolean;
        pointsAwarded: number;
        totalScore: number;
        next: { currentIndex: number; finished: boolean };
      }>) => {
        setBusy(false);
        if (!ack?.ok) {
          if (ack.code === "TOO_FAST") {
            setCooldownLeft(ack.retryAfterMs ?? SUBMIT_COOLDOWN_MS);
          }
          setError(ack.message ?? "Submit failed");
          return;
        }

        const data = ack.data;
        setSnapshot((prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            player: {
              ...prev.player,
              score: data.totalScore,
              currentIndex: data.next.currentIndex,
              finished: data.next.finished,
            },
          };
        });

        if (!data.correct) {
          setCooldownLeft(SUBMIT_COOLDOWN_MS);
          setError("Wrong answer. Try again after cooldown.");
        }
      },
    );
  };

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <h1>{player.name}</h1>
        <p>Score: {player.score}</p>
        <p>
          Progress: {player.currentIndex}/{game.challengeOrder.length}
        </p>
      </header>

      {game.status === "LOBBY" ? <p>Waiting for host to start...</p> : null}
      {game.status === "FINISHED" ? <p>Game ended. Your score: {player.score}</p> : null}
      {player.finished ? <p>You finished all stages. Final score: {player.score}</p> : null}

      {game.status === "PLAYING" && !player.finished && ChallengeComponent ? (
        <ChallengeComponent seed={game.seed} disabled={busy || cooldownLeft > 0} cooldownMs={cooldownLeft} onSubmit={submit} />
      ) : null}

      {cooldownLeft > 0 ? <p>Cooldown: {(cooldownLeft / 1000).toFixed(1)}s</p> : null}
      {error ? <p className={styles.error}>{error}</p> : null}
    </main>
  );
}
