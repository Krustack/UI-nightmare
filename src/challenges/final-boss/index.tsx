"use client";

import { useMemo, useState } from "react";
import { getFinalBossSpec } from "@/shared/puzzles";
import type { ChallengeProps } from "@/challenges/types";
import styles from "./styles.module.css";

export default function FinalBossChallenge({ seed, disabled, onSubmit }: ChallengeProps) {
  const spec = useMemo(() => getFinalBossSpec(seed), [seed]);
  const [code, setCode] = useState("");
  const [sliderValue, setSliderValue] = useState(50);
  const [checks, setChecks] = useState<[boolean, boolean, boolean]>([false, false, false]);

  const setSlider = (value: number) => setSliderValue(Math.min(100, Math.max(0, value)));
  const ready = code.trim().length > 0;

  return (
    <section className={styles.wrap}>
      <header>
        <p className={styles.step}>Stage 5 of 5 · Final step</p>
        <h2>Confirm your profile</h2>
        <p className={styles.subtle}>Match the checklist, then enter the verification code.</p>
      </header>

      <form
        className={styles.form}
        onSubmit={(event) => {
          event.preventDefault();
          if (ready && !disabled) onSubmit({ code, sliderValue, checks });
        }}
      >
        <aside className={styles.card} aria-label="Checklist">
          <h3>Checklist</h3>
          <ul>
            <li>
              Daily goal: <strong>{spec.sliderTarget}</strong> (give or take 2)
            </li>
            {spec.checksLabel.map((label, i) => (
              <li key={label}>
                {label}: <strong>{spec.checksTarget[i] ? "ON" : "OFF"}</strong>
              </li>
            ))}
          </ul>
        </aside>

        <div className={styles.sliderRow}>
          <label htmlFor="goal">Daily goal</label>
          <div className={styles.stepper}>
            <button type="button" disabled={disabled} onClick={() => setSlider(sliderValue - 1)} aria-label="Decrease">
              −
            </button>
            <input
              id="goal"
              type="range"
              min={0}
              max={100}
              value={sliderValue}
              disabled={disabled}
              onChange={(event) => setSlider(Number(event.target.value))}
            />
            <button type="button" disabled={disabled} onClick={() => setSlider(sliderValue + 1)} aria-label="Increase">
              +
            </button>
            <output>{sliderValue}</output>
          </div>
        </div>

        <div className={styles.toggles}>
          {spec.checksLabel.map((label, index) => (
            <label key={label} className={styles.toggle}>
              <input
                type="checkbox"
                disabled={disabled}
                checked={checks[index]}
                onChange={(event) =>
                  setChecks((prev) => {
                    const next = [...prev] as [boolean, boolean, boolean];
                    next[index] = event.target.checked;
                    return next;
                  })
                }
              />
              <span>{label}</span>
            </label>
          ))}
        </div>

        <div className={styles.codeBox}>
          <span className={styles.code} aria-label="Verification code">
            {spec.displayCode}
          </span>
          <input
            aria-label="Type the code"
            placeholder="Type the code"
            autoComplete="off"
            value={code}
            disabled={disabled}
            onChange={(event) => setCode(event.target.value.toUpperCase())}
          />
        </div>

        <button type="submit" className={styles.submit} disabled={disabled || !ready}>
          Finish
        </button>
      </form>
    </section>
  );
}
