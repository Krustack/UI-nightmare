"use client";

import { useState } from "react";
import { isOldEnough, MIN_AGE, toRoman } from "@/shared/age";
import type { ChallengeProps } from "@/challenges/types";
import styles from "./styles.module.css";

const MONTH_VALUES = Array.from({ length: 12 }, (_, i) => i + 1);
const THIS_YEAR = new Date().getFullYear();
const YEARS = Array.from({ length: 60 }, (_, i) => THIS_YEAR - i);
const DAYS = Array.from({ length: 28 }, (_, i) => i + 1);

const EMPTY = {
  firstName: "",
  lastName: "",
  email: "",
  birthDay: "",
  birthMonth: "",
  birthYear: "",
};

function splitEmail(email: string) {
  const value = email.trim();
  const at = value.indexOf("@");
  const dot = value.lastIndexOf(".");
  if (at < 1 || dot < at + 2 || dot === value.length - 1) return null;
  return { emailLeft: value.slice(0, at), emailMid: value.slice(at + 1, dot), emailTld: value.slice(dot + 1) };
}

export default function ReverseSignupChallenge({ disabled, onSubmit }: ChallengeProps) {
  const [form, setForm] = useState(EMPTY);
  const [denyTerms, setDenyTerms] = useState(false);

  const set = (key: keyof typeof EMPTY, value: string) => setForm((prev) => ({ ...prev, [key]: value }));
  const email = splitEmail(form.email);
  const complete = Object.values(form).every((value) => value.trim() !== "") && email !== null;
  const dateChosen = form.birthDay !== "" && form.birthMonth !== "" && form.birthYear !== "";
  const tooYoung =
    dateChosen && !isOldEnough(Number(form.birthYear), Number(form.birthMonth), Number(form.birthDay));
  const locked = disabled || denyTerms;

  return (
    <section className={styles.wrap}>
      <header>
        <p className={styles.step}>Stage 2 of 5 · Sign-up form</p>
        <h2>Create your account</h2>
        <p className={styles.subtle}>Enter anything you like.</p>
      </header>

      <div className={styles.layout}>
        <form
          className={styles.form}
          onSubmit={(event) => {
            event.preventDefault();
            if (!complete || locked || !email || tooYoung) return;
            onSubmit({
              firstName: form.firstName,
              lastName: form.lastName,
              ...email,
              birthYear: Number(form.birthYear),
              birthDay: Number(form.birthDay),
              birthMonth: Number(form.birthMonth),
              denyTermsChecked: false,
            });
          }}
        >
          <fieldset disabled={locked}>
            <div className={styles.twoCol}>
              <label>
                First name
                <input
                  autoComplete="off"
                  value={form.firstName}
                  onChange={(e) => set("firstName", e.target.value)}
                />
              </label>
              <label>
                Last name
                <input
                  autoComplete="off"
                  value={form.lastName}
                  onChange={(e) => set("lastName", e.target.value)}
                />
              </label>
            </div>

            <label>
              Email
              <input
                type="email"
                autoComplete="off"
                placeholder="name@example.com"
                value={form.email}
                onChange={(e) => set("email", e.target.value)}
              />
            </label>

            <div className={styles.threeCol}>
              <label>
                Day
                <select value={form.birthDay} onChange={(e) => set("birthDay", e.target.value)}>
                  <option value="">Day</option>
                  {DAYS.map((day) => (
                    <option key={day} value={day}>
                      {toRoman(day)}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Month
                <select value={form.birthMonth} onChange={(e) => set("birthMonth", e.target.value)}>
                  <option value="">Month</option>
                  {MONTH_VALUES.map((month) => (
                    <option key={month} value={month}>
                      {toRoman(month)}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Year
                <select value={form.birthYear} onChange={(e) => set("birthYear", e.target.value)}>
                  <option value="">Year</option>
                  {YEARS.map((year) => (
                    <option key={year} value={year}>
                      {toRoman(year)}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            {tooYoung ? (
              <p className={styles.error} role="alert">
                Age requirement not met. You must be at least {MIN_AGE} years old.
              </p>
            ) : null}
          </fieldset>

          <label className={styles.checkbox}>
            <input
              type="checkbox"
              checked={denyTerms}
              disabled={disabled}
              onChange={(e) => {
                if (e.target.checked) setForm(EMPTY);
                setDenyTerms(e.target.checked);
              }}
            />
            <span>I do not accept the Terms &amp; Conditions</span>
          </label>

          <button type="submit" className={styles.submit} disabled={locked || !complete || tooYoung}>
            Create account
          </button>
        </form>
      </div>
    </section>
  );
}
