"use client";

import { useMemo, useState } from "react";
import { getCaptchaRounds } from "@/shared/puzzles";
import type { ChallengeProps } from "@/challenges/types";
import styles from "./styles.module.css";

const EMOJI: Record<string, string> = {
  apple: "🍎",
  banana: "🍌",
  grape: "🍇",
  carrot: "🥕",
  broccoli: "🥦",
  circle: "🔴",
  triangle: "🔺",
  square: "🟦",
  diamond: "🔶",
  cat: "🐱",
  dog: "🐶",
  fox: "🦊",
};

export default function ReverseCaptchaChallenge({ seed, disabled, onSubmit }: ChallengeProps) {
  const rounds = useMemo(() => getCaptchaRounds(seed), [seed]);
  const pictures = useMemo(() => {
    const names = Object.keys(EMOJI);
    let hash = 0;
    for (let i = 0; i < seed.length; i += 1) hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
    return rounds.map((round, r) =>
      round.cells.map((cell, c) => {
        const own = names.indexOf(cell.icon);
        const offset = 1 + ((hash + r * 7 + c * 5 + r * c) % (names.length - 1));
        return EMOJI[names[(own + offset) % names.length]];
      }),
    );
  }, [rounds, seed]);
  const [selected, setSelected] = useState<number[][]>(() => rounds.map(() => []));
  const [step, setStep] = useState(0);
  const [message, setMessage] = useState("");

  const round = rounds[step];
  const last = step === rounds.length - 1;

  const toggle = (cellIndex: number) => {
    setMessage("");
    setSelected((prev) =>
      prev.map((items, i) =>
        i !== step ? items : items.includes(cellIndex) ? items.filter((v) => v !== cellIndex) : [...items, cellIndex],
      ),
    );
  };

  const next = () => {
    const chosen = selected[step];
    const correct = chosen.filter((i) => round.expectedIndices.includes(i)).length;
    const wrong = chosen.length - correct;
    if (wrong > 0 || correct !== round.expectedIndices.length) {
      setMessage(`Not quite: ${correct} of ${round.expectedIndices.length} correct, ${wrong} wrong. Adjust and try again.`);
      return;
    }
    if (last) onSubmit({ rounds: selected });
    else setStep(step + 1);
  };

  return (
    <section className={styles.wrap}>
      <header>
        <p className={styles.step}>Stage 3 of 5 · Are you human?</p>
        <h2>Verify you are not a robot</h2>
        <p className={styles.subtle}>
          Round {step + 1} of {rounds.length}
        </p>
      </header>

      <div className={styles.box}>
        <p className={styles.instruction}>
          {round.instruction} ({round.expectedIndices.length} to find)
        </p>
        <div className={styles.grid}>
          {round.cells.map((cell, cellIndex) => {
            const active = selected[step].includes(cellIndex);
            return (
              <button
                key={`${cell.icon}-${cellIndex}`}
                type="button"
                disabled={disabled}
                aria-pressed={active}
                aria-label={cell.icon}
                className={active ? `${styles.tile} ${styles.active}` : styles.tile}
                onClick={() => toggle(cellIndex)}
              >
                <span aria-hidden>{pictures[step][cellIndex]}</span>
                <small>{cell.icon}</small>
              </button>
            );
          })}
        </div>
        {message ? (
          <p className={styles.error} role="alert">
            {message}
          </p>
        ) : null}
        <div className={styles.footer}>
          <span className={styles.dots} aria-hidden>
            {rounds.map((_, i) => (
              <i key={i} className={i <= step ? styles.dotOn : ""} />
            ))}
          </span>
          <button
            type="button"
            className={styles.primary}
            disabled={disabled}
            onClick={next}
          >
            {last ? "Verify" : "Next"}
          </button>
        </div>
      </div>
    </section>
  );
}
