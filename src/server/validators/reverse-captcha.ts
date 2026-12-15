import { getCaptchaRounds } from "@/shared/puzzles";

type ReverseCaptchaAnswer = {
  rounds: number[][];
};

function normalize(values: number[]): number[] {
  return [...new Set(values.filter((value) => Number.isInteger(value) && value >= 0 && value < 9))].sort((a, b) => a - b);
}

export function validateReverseCaptcha(seed: string, answer: unknown): boolean {
  if (!answer || typeof answer !== "object") {
    return false;
  }

  const payload = answer as Partial<ReverseCaptchaAnswer>;
  if (!Array.isArray(payload.rounds) || payload.rounds.length !== 3) {
    return false;
  }

  const expected = getCaptchaRounds(seed);
  for (let i = 0; i < 3; i += 1) {
    const selected = payload.rounds[i];
    if (!Array.isArray(selected)) {
      return false;
    }
    const selectedNormalized = normalize(selected);
    const expectedNormalized = normalize(expected[i].expectedIndices);
    if (
      selectedNormalized.length !== expectedNormalized.length ||
      selectedNormalized.some((value, idx) => value !== expectedNormalized[idx])
    ) {
      return false;
    }
  }

  return true;
}
