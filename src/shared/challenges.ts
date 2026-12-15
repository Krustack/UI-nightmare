export const STAGE_COUNT = 5;
export const POINTS_PER_CHALLENGE = 10;
export const FINISH_LIMIT = 5;
export const FINISH_BONUS = [5, 4, 3, 2, 1] as const;
export const SUBMIT_COOLDOWN_MS = 1500;

export const CHALLENGES = [
  { id: "popup-maze", title: "Close Every Popup", order: 1 },
  { id: "reverse-signup", title: "Reverse Signup", order: 2 },
  { id: "reverse-captcha", title: "Reverse Captcha", order: 3 },
  { id: "password-rules", title: "Impossible Password", order: 4 },
  { id: "final-boss", title: "Final Boss", order: 5 },
] as const;

export type ChallengeId = (typeof CHALLENGES)[number]["id"];
export const CHALLENGE_ORDER: ChallengeId[] = CHALLENGES.map((challenge) => challenge.id);

export type GameStatus = "LOBBY" | "PLAYING" | "FINISHED";
