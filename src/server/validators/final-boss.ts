import { getFinalBossSpec } from "@/shared/puzzles";

type FinalBossAnswer = {
  code: string;
  sliderValue: number;
  checks: [boolean, boolean, boolean];
};

export function validateFinalBoss(seed: string, answer: unknown): boolean {
  if (!answer || typeof answer !== "object") {
    return false;
  }

  const payload = answer as Partial<FinalBossAnswer>;
  if (typeof payload.code !== "string") {
    return false;
  }
  if (typeof payload.sliderValue !== "number") {
    return false;
  }
  if (!Array.isArray(payload.checks) || payload.checks.length !== 3) {
    return false;
  }

  const spec = getFinalBossSpec(seed);
  const checks = payload.checks as boolean[];

  return (
    payload.code.toUpperCase() === spec.expectedTypedCode &&
    Math.abs(Math.round(payload.sliderValue) - spec.sliderTarget) <= 2 &&
    checks.every((value, index) => value === spec.checksTarget[index])
  );
}
