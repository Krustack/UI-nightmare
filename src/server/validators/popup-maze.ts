import { solvePopupMaze } from "@/shared/puzzles";

export function validatePopupMaze(seed: string, answer: unknown): boolean {
  if (!Array.isArray(answer)) {
    return false;
  }
  const actions = answer.filter((item): item is number => Number.isInteger(item) && item >= 0 && item < 8);
  if (actions.length !== answer.length || actions.length === 0 || actions.length > 60) {
    return false;
  }
  return solvePopupMaze(seed, actions);
}
