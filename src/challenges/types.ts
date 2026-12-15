export type ChallengeProps = {
  seed: string;
  disabled: boolean;
  cooldownMs: number;
  onSubmit: (answer: unknown) => void;
};
