import { getPasswordRuleSpec } from "@/shared/puzzles";

export function validatePasswordRules(seed: string, answer: unknown): boolean {
  if (typeof answer !== "string") {
    return false;
  }

  const spec = getPasswordRuleSpec(seed);
  if (answer.length < spec.minLength || answer.length > 100) {
    return false;
  }

  if (!answer.toLowerCase().includes(spec.city.toLowerCase())) {
    return false;
  }
  if (!answer.toLowerCase().includes(spec.token.toLowerCase())) {
    return false;
  }

  const hasUpper = /[A-Z]/.test(answer);
  const hasDigit = /\d/.test(answer);
  const hasSymbol = /[^A-Za-z0-9\s]/.test(answer);

  return hasUpper && hasDigit && hasSymbol;
}
