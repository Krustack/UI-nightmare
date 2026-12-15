import { FINISH_BONUS, POINTS_PER_CHALLENGE } from "@/shared/challenges";

export function pointsForChallenge(): number {
  return POINTS_PER_CHALLENGE;
}

export function finishBonusForRank(rank: number): number {
  if (rank <= 0 || rank > FINISH_BONUS.length) {
    return 0;
  }
  return FINISH_BONUS[rank - 1] ?? 0;
}
