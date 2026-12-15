import type { ChallengeId, GameStatus } from "@/shared/challenges";

export type ErrorCode =
  | "UNAUTHORIZED"
  | "INVALID_INPUT"
  | "GAME_NOT_FOUND"
  | "INVALID_PIN"
  | "ROOM_FULL"
  | "NAME_TAKEN"
  | "GAME_ALREADY_STARTED"
  | "GAME_ENDED"
  | "TOO_FAST"
  | "WRONG_STAGE";

export type AckError = {
  ok: false;
  code: ErrorCode;
  message: string;
  retryAfterMs?: number;
};

export type AckSuccess<T> = {
  ok: true;
  data: T;
};

export type Ack<T> = AckSuccess<T> | AckError;

export type PlayerCredentials = {
  playerId: string;
  playerToken: string;
};

export type HostSnapshot = {
  game: {
    pin: string;
    status: GameStatus;
    seed: string;
    startAt: number | null;
  } | null;
  publicUrl: string;
  players: Array<{ id: string; name: string; finished: boolean }>;
  ranking: Array<{
    id: string;
    name: string;
    score: number;
    challengesDone: number;
    finished: boolean;
  }>;
};

export type PlayerSnapshot = {
  game: {
    status: GameStatus;
    seed: string;
    startAt: number | null;
    challengeOrder: ChallengeId[];
  };
  player: {
    id: string;
    name: string;
    score: number;
    currentIndex: number;
    finished: boolean;
  };
};
