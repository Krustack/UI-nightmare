"use client";

import { useMemo, useState } from "react";
import { getPopupMazeSpec } from "@/shared/puzzles";
import type { ChallengeProps } from "@/challenges/types";
import styles from "./styles.module.css";

const MODALS = [
  { key: "cookies", title: "This site uses cookies", body: "Is that a problem for you?", close: "Not really, no" },
  { key: "help", title: "How can we help?", body: "Our chat assistant is ready to answer your questions.", close: "Maybe later" },
  { key: "newsletter", title: "Join our newsletter", body: "Get tips on design, once a month.", close: "No thanks" },
  { key: "location", title: "Allow location access?", body: "We would like to show you nearby offers.", close: "Not now" },
  { key: "survey", title: "Quick survey", body: "Tell us how we are doing in 2 minutes.", close: "Skip" },
  { key: "update", title: "New version available", body: "Update now to get the latest features.", close: "Open all" },
  { key: "offer", title: "Special offer", body: "Get 20% off your first order today.", close: "Close" },
] as const;

const TRAP_INDEX = MODALS.length - 2;

export default function PopupMazeChallenge({ seed, disabled, onSubmit }: ChallengeProps) {
  const spec = useMemo(() => getPopupMazeSpec(seed), [seed]);
  const [closedCount, setClosedCount] = useState(0);
  const [resets, setResets] = useState(0);
  const [done, setDone] = useState(false);

  const open = MODALS.slice(closedCount);
  const stack = open.slice(0, 3);

  const dismissAll = () => {
    if (disabled || done) return;
    setDone(true);
    setClosedCount(MODALS.length);
    onSubmit([spec.clearAllAction]);
  };

  const closeTop = () => {
    if (disabled || done) return;
    if (closedCount === TRAP_INDEX) {
      setClosedCount(0);
      setResets((n) => n + 1);
      return;
    }
    setClosedCount((n) => n + 1);
  };

  return (
    <section className={styles.wrap}>
      <header>
        <p className={styles.step}>Stage 1 of 5 · Pop-ups</p>
        <h2>Clear the screen</h2>
        <p className={styles.subtle}>
          Dialogs are stacked on the page. Somewhere there is a single control that closes them all at once. No
          submit needed.
        </p>
      </header>

      <div className={styles.stage}>
        <button type="button" className={styles.tiny} disabled={disabled || done} onClick={dismissAll}>
          dismiss all
        </button>
        <div className={styles.page} aria-hidden>
          <span />
          <span />
          <span />
        </div>
        <div className={styles.layer}>
          {stack.map((modal, i) => (
            <article
              key={`${modal.key}-${resets}`}
              className={i === 0 ? styles.modal : `${styles.modal} ${styles.behind}`}
              role="dialog"
              aria-label={modal.title}
              style={{ ["--i" as string]: i, zIndex: 10 - i }}
            >
              <h3>{modal.title}</h3>
              <p>{modal.body}</p>
              <button
                type="button"
                className={styles.ghost}
                tabIndex={i === 0 ? 0 : -1}
                disabled={disabled || done || i !== 0}
                onClick={closeTop}
              >
                {modal.close}
              </button>
            </article>
          ))}
          {open.length === 0 ? <p className={styles.success}>All clear. Verifying...</p> : null}
        </div>
      </div>

      <p className={styles.meta}>Dialogs open: {open.length}</p>
    </section>
  );
}
