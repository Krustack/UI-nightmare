"use client";

import { useMemo, useState } from "react";
import { getPasswordRuleSpec } from "@/shared/puzzles";
import type { ChallengeProps } from "@/challenges/types";
import styles from "./styles.module.css";

export default function PasswordRulesChallenge({ seed, disabled, onSubmit }: ChallengeProps) {
  const spec = useMemo(() => getPasswordRuleSpec(seed), [seed]);
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);

  const lower = password.toLowerCase();
  const rules = [
    { label: `At least ${spec.minLength} characters`, ok: password.length >= spec.minLength && password.length <= 100 },
    { label: "At least 1 capital letter", ok: /[A-Z]/.test(password) },
    { label: "At least 1 numeral", ok: /\d/.test(password) },
    { label: "At least 1 symbol (for example ! or #)", ok: /[^A-Za-z0-9\s]/.test(password) },
    { label: `Contains the city "${spec.city}"`, ok: lower.includes(spec.city.toLowerCase()) },
    { label: `Contains the code "${spec.token}"`, ok: lower.includes(spec.token.toLowerCase()) },
  ];
  const allOk = rules.every((rule) => rule.ok);

  return (
    <section className={styles.wrap}>
      <header>
        <p className={styles.step}>Stage 4 of 5 · Choose a password</p>
        <h2>Create your password</h2>
        <p className={styles.subtle}>Every rule updates live. Meet them all to continue.</p>
      </header>

      <form
        className={styles.form}
        onSubmit={(event) => {
          event.preventDefault();
          if (allOk && !disabled) onSubmit(password);
        }}
      >
        <div className={styles.field}>
          <input
            aria-label="Password"
            type={visible ? "text" : "password"}
            value={password}
            disabled={disabled}
            autoComplete="off"
            placeholder="Choose Password"
            onChange={(event) => setPassword(event.target.value)}
          />
          <button type="button" className={styles.toggle} onClick={() => setVisible((v) => !v)}>
            {visible ? "Hide" : "Show"}
          </button>
        </div>

        <ul className={styles.rules}>
          {rules.map((rule) => (
            <li key={rule.label} className={rule.ok ? styles.ok : styles.todo}>
              <span aria-hidden>{rule.ok ? "✓" : "○"}</span> {rule.label}
            </li>
          ))}
          <li className={styles.optional}>
            <span aria-hidden>·</span> Optional: a Cyrillic character is allowed but not required
          </li>
        </ul>

        <button type="submit" className={styles.submit} disabled={disabled || !allOk}>
          Next
        </button>
      </form>
    </section>
  );
}
