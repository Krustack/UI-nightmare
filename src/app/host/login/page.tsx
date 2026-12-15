"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import styles from "./page.module.css";

export default function HostLoginPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const login = async () => {
    setBusy(true);
    setError("");
    const response = await fetch("/api/host/login", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ password }),
    });
    const payload = await response.json().catch(() => ({ ok: false }));
    setBusy(false);

    if (!response.ok || !payload.ok) {
      setError(payload.message ?? "Login failed");
      return;
    }

    router.push("/host");
  };

  return (
    <main className={styles.page}>
      <section className={styles.card}>
        <h1>Host Login</h1>
        <input
          type="password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          placeholder="Host password"
        />
        <button type="button" disabled={busy} onClick={login}>
          {busy ? "Checking..." : "Login"}
        </button>
        {error ? <p className={styles.error}>{error}</p> : null}
      </section>
    </main>
  );
}
