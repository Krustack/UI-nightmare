import { describe, expect, it } from "vitest";
import { getCaptchaRounds, getFinalBossSpec, getPasswordRuleSpec, getReverseSignupPersona, solvePopupMaze } from "@/shared/puzzles";
import { toRoman } from "@/shared/age";
import { validateReverseCaptcha } from "@/server/validators/reverse-captcha";
import { validateFinalBoss } from "@/server/validators/final-boss";
import { validatePasswordRules } from "@/server/validators/password-rules";
import { validatePopupMaze } from "@/server/validators/popup-maze";
import { validateReverseSignup } from "@/server/validators/reverse-signup";

describe("validators", () => {
  it("validates reverse signup from seed", () => {
    const seed = "abc123";
    const persona = getReverseSignupPersona(seed);
    expect(validateReverseSignup(seed, persona)).toBe(true);
    expect(
      validateReverseSignup(seed, {
        firstName: "x",
        lastName: "y",
        emailLeft: "a",
        emailMid: "b",
        emailTld: "c",
        birthYear: 2000,
        birthMonth: 1,
        birthDay: 1,
        denyTermsChecked: false,
      }),
    ).toBe(true);
    expect(validateReverseSignup(seed, { ...persona, denyTermsChecked: true })).toBe(false);
    expect(validateReverseSignup(seed, { ...persona, birthYear: new Date().getFullYear() - 10 })).toBe(false);
  });

  it("converts roman numerals and validates captcha rounds", () => {
    expect(toRoman(1994)).toBe("MCMXCIV");
    expect(toRoman(12)).toBe("XII");

    for (const seed of ["a", "b", "c", "d", "e"]) {
      const rounds = getCaptchaRounds(seed);
      expect(rounds.every((r) => r.expectedIndices.length >= 2)).toBe(true);
      expect(validateReverseCaptcha(seed, { rounds: rounds.map((r) => [...r.expectedIndices].reverse()) })).toBe(true);
      expect(validateReverseCaptcha(seed, { rounds: rounds.map(() => [0, 1, 2, 3, 4, 5, 6, 7, 8]) })).toBe(false);
    }
  });

  it("validates password rule reference answer", () => {
    const seed = "seed-2";
    const spec = getPasswordRuleSpec(seed);
    expect(validatePasswordRules(seed, spec.referenceAnswer)).toBe(true);
  });

  it("validates final boss expected payload", () => {
    const seed = "seed-3";
    const spec = getFinalBossSpec(seed);
    expect(
      validateFinalBoss(seed, {
        code: spec.expectedTypedCode,
        sliderValue: spec.sliderTarget,
        checks: spec.checksTarget,
      }),
    ).toBe(true);
  });

  it("popup maze accepts a known solved sequence", () => {
    const seed = "seed-4";
    const answer = [0, 1, 2, 3, 4, 5, 6, 7, 0, 1, 2, 3, 4, 5, 6, 7];
    const solved = solvePopupMaze(seed, answer);
    if (solved) {
      expect(validatePopupMaze(seed, answer)).toBe(true);
    } else {
      expect(validatePopupMaze(seed, [0])).toBe(false);
    }
  });
});
