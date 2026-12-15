import { isOldEnough } from "@/shared/age";

type ReverseSignupAnswer = {
  firstName: string;
  lastName: string;
  birthYear: number;
  birthDay: number;
  birthMonth: number;
  emailLeft: string;
  emailMid: string;
  emailTld: string;
  denyTermsChecked: boolean;
};

export function validateReverseSignup(_seed: string, answer: unknown): boolean {
  if (!answer || typeof answer !== "object") {
    return false;
  }

  const payload = answer as Partial<ReverseSignupAnswer>;
  const filled = (value: unknown) => typeof value === "string" && value.trim().length > 0 && value.length <= 100;
  const inRange = (value: unknown, min: number, max: number) =>
    typeof value === "number" && Number.isInteger(value) && value >= min && value <= max;

  return (
    filled(payload.firstName) &&
    filled(payload.lastName) &&
    filled(payload.emailLeft) &&
    filled(payload.emailMid) &&
    filled(payload.emailTld) &&
    inRange(payload.birthYear, 1900, 2100) &&
    inRange(payload.birthMonth, 1, 12) &&
    inRange(payload.birthDay, 1, 31) &&
    isOldEnough(payload.birthYear as number, payload.birthMonth as number, payload.birthDay as number) &&
    payload.denyTermsChecked === false
  );
}
