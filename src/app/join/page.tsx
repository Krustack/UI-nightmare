"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { getSocket } from "@/lib/socket-client";
import styles from "./page.module.css";

type Ack<T> =
  | { ok: true; data: T }
  | { ok: false; code: string; message: string; retryAfterMs?: number };

type JoinResponse = {
  playerId: string;
  playerToken: string;
};

export default function JoinPage() {
  const socket = useMemo(() => getSocket(), []);
  const router = useRouter();
  const [pin, setPin] = useState("");
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const joinGame = () => {
    setError("");
    if (!/^\d{6}$/.test(pin)) {
      setError("PIN must be 6 digits");
      return;
    }
    if (!name.trim() || name.trim().length > 20) {
      setError("Name must be 1-20 chars");
      return;
    }

    setSubmitting(true);
    socket.connect();
    socket.emit("player:join", { pin, name: name.trim() }, (ack: Ack<JoinResponse>) => {
      setSubmitting(false);
      if (!ack?.ok) {
        setError(ack?.message ?? "Unable to join");
        return;
      }

      localStorage.setItem("playerCreds", JSON.stringify(ack.data));
      router.push("/play");
    });
  };

  return (
    <main className={styles.page}>
      <section className={styles.card}>
        <h1>Join LAN Game</h1>
        <label>
          PIN
          <input value={pin} maxLength={6} onChange={(event) => setPin(event.target.value.replace(/\D/g, ""))} />
        </label>
        <label>
          Nickname
          <input value={name} maxLength={20} onChange={(event) => setName(event.target.value)} />
        </label>
        <button type="button" disabled={submitting} onClick={joinGame}>
          {submitting ? "Joining..." : "Join"}
        </button>
        {error ? <p className={styles.error}>{error}</p> : null}
      </section>
    </main>
  );
}
