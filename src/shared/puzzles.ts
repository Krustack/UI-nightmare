import type { ChallengeId } from "@/shared/challenges";

function xmur3(str: string): () => number {
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i += 1) {
    h = Math.imul(h ^ str.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return function hash() {
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return (h ^= h >>> 16) >>> 0;
  };
}

function mulberry32(a: number): () => number {
  return function random() {
    let t = (a += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createRng(seed: string, id: ChallengeId): () => number {
  return mulberry32(xmur3(`${seed}:${id}`)());
}

function pick<T>(rng: () => number, values: readonly T[]): T {
  return values[Math.floor(rng() * values.length)] as T;
}

function shuffle<T>(rng: () => number, values: T[]): T[] {
  const arr = [...values];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export type PopupMazeSpec = {
  popupCount: number;
  actionLabels: string[];
  closeMap: number[];
  requiredActions: number[];
  clearAllAction: number;
};

export function getPopupMazeSpec(seed: string): PopupMazeSpec {
  const rng = createRng(seed, "popup-maze");
  const actionLabels = [
    "Close cookie banner",
    "Close welcome chat",
    "Close promo card",
    "Remind me later",
    "Open settings",
    "Learn more",
    "Keep browsing",
    "Contact support",
  ];

  const closeMap = Array.from({ length: 3 }, () => Math.floor(rng() * 3));
  const requiredActions = [...new Set(closeMap)].sort((a, b) => a - b);
  const clearAllAction = Math.floor(rng() * actionLabels.length);
  return { popupCount: 3, actionLabels, closeMap, requiredActions, clearAllAction };
}

export function solvePopupMaze(seed: string, actions: number[]): boolean {
  const spec = getPopupMazeSpec(seed);

  if (actions.includes(spec.clearAllAction)) {
    return true;
  }

  const open = Array.from({ length: spec.popupCount }, () => true);

  for (const action of actions) {
    let closedAny = false;
    for (let i = 0; i < spec.closeMap.length; i += 1) {
      if (spec.closeMap[i] === action) {
        open[i] = false;
        closedAny = true;
      }
    }

    if (!closedAny) {
      continue;
    }
  }

  return open.every((value) => value === false);
}

const FIRST_NAMES = ["Alex", "Mina", "Nara", "Tana", "Rin", "Ploy"] as const;
const LAST_NAMES = ["Sato", "Miller", "Vega", "Singh", "Klein", "Lopez"] as const;
const DOMAINS = ["mail", "portal", "box"] as const;
const TLDS = ["com", "net", "dev"] as const;

export type ReverseSignupPersona = {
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

export function getReverseSignupPersona(seed: string): ReverseSignupPersona {
  const rng = createRng(seed, "reverse-signup");
  const firstName = pick(rng, FIRST_NAMES);
  const lastName = pick(rng, LAST_NAMES);
  const birthYear = 1985 + Math.floor(rng() * 20);
  const birthMonth = 1 + Math.floor(rng() * 12);
  const birthDay = 1 + Math.floor(rng() * 28);
  const emailLeft = `${firstName.toLowerCase()}.${lastName.toLowerCase()}`;
  const emailMid = pick(rng, DOMAINS);
  const emailTld = pick(rng, TLDS);
  const denyTermsChecked = false;

  return {
    firstName,
    lastName,
    birthYear,
    birthDay,
    birthMonth,
    emailLeft,
    emailMid,
    emailTld,
    denyTermsChecked,
  };
}

const CAPTCHA_POOL = [
  { icon: "apple", kind: "fruit" },
  { icon: "banana", kind: "fruit" },
  { icon: "carrot", kind: "veg" },
  { icon: "broccoli", kind: "veg" },
  { icon: "circle", kind: "shape" },
  { icon: "triangle", kind: "shape" },
  { icon: "square", kind: "shape" },
  { icon: "cat", kind: "animal" },
  { icon: "dog", kind: "animal" },
  { icon: "grape", kind: "fruit" },
  { icon: "fox", kind: "animal" },
  { icon: "diamond", kind: "shape" },
] as const;

export type CaptchaRound = {
  instruction: string;
  cells: Array<{ icon: string; kind: string }>;
  expectedIndices: number[];
};

export function getCaptchaRounds(seed: string): CaptchaRound[] {
  const rng = createRng(seed, "reverse-captcha");
  const targets = ["fruit", "shape", "animal"] as const;

  return Array.from({ length: 3 }, (_, round) => {
    const target = targets[round % targets.length];
    const targetItems = shuffle(rng, CAPTCHA_POOL.filter((item) => item.kind === target));
    const otherItems = shuffle(rng, CAPTCHA_POOL.filter((item) => item.kind !== target));
    const targetCount = Math.min(targetItems.length, 2 + Math.floor(rng() * 2));
    const cells = shuffle(rng, [...targetItems.slice(0, targetCount), ...otherItems.slice(0, 9 - targetCount)]).map(
      (item) => ({ icon: item.icon, kind: item.kind }),
    );
    const expectedIndices = cells
      .map((cell, idx) => ({ cell, idx }))
      .filter(({ cell }) => cell.kind === target)
      .map(({ idx }) => idx)
      .sort((a, b) => a - b);

    return {
      instruction: `Select every ${target}`,
      cells,
      expectedIndices,
    };
  });
}

const PASSWORD_CITIES = ["Paris", "Tokyo", "Lima", "Oslo", "Cairo", "Rome"] as const;

function romanValue(ch: string): number {
  if (ch === "I") return 1;
  if (ch === "V") return 5;
  if (ch === "X") return 10;
  if (ch === "L") return 50;
  if (ch === "C") return 100;
  return 0;
}

export function romanSum(text: string): number {
  const upper = text.toUpperCase();
  let total = 0;
  for (let i = 0; i < upper.length; i += 1) {
    const current = romanValue(upper[i]);
    const next = romanValue(upper[i + 1]);
    if (next > current) total -= current;
    else total += current;
  }
  return total;
}

export type PasswordRuleSpec = {
  city: string;
  token: string;
  minLength: number;
  referenceAnswer: string;
};

export function getPasswordRuleSpec(seed: string): PasswordRuleSpec {
  const rng = createRng(seed, "password-rules");
  const city = pick(rng, PASSWORD_CITIES);
  const token = `ZX${Math.floor(rng() * 90 + 10)}`;
  const minLength = 10;
  const referenceAnswer = `${city}!${token}2026`;

  return { city, token, minLength, referenceAnswer };
}

export type FinalBossSpec = {
  displayCode: string;
  expectedTypedCode: string;
  sliderTarget: number;
  checksTarget: [boolean, boolean, boolean];
  checksLabel: [string, string, string];
};

export function getFinalBossSpec(seed: string): FinalBossSpec {
  const rng = createRng(seed, "final-boss");
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let displayCode = "";
  for (let i = 0; i < 8; i += 1) {
    displayCode += chars[Math.floor(rng() * chars.length)];
  }
  const expectedTypedCode = displayCode;
  const sliderTarget = 10 + Math.floor(rng() * 81);
  const checksTarget: [boolean, boolean, boolean] = [rng() > 0.5, rng() > 0.5, rng() > 0.5];
  const checksLabel: [string, string, string] = [
    "Email me product news",
    "Show my profile publicly",
    "Use dark theme",
  ];

  return { displayCode, expectedTypedCode, sliderTarget, checksTarget, checksLabel };
}
