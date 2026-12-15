const ROMAN: Array<[number, string]> = [
  [1000, "M"],
  [900, "CM"],
  [500, "D"],
  [400, "CD"],
  [100, "C"],
  [90, "XC"],
  [50, "L"],
  [40, "XL"],
  [10, "X"],
  [9, "IX"],
  [5, "V"],
  [4, "IV"],
  [1, "I"],
];

export function toRoman(value: number): string {
  let rest = Math.floor(value);
  let out = "";
  for (const [num, sym] of ROMAN) {
    while (rest >= num) {
      out += sym;
      rest -= num;
    }
  }
  return out;
}

export const MIN_AGE = 20;

export function isOldEnough(year: number, month: number, day: number, now: Date = new Date(), minAge = MIN_AGE): boolean {
  const cutoff = new Date(now.getFullYear() - minAge, now.getMonth(), now.getDate());
  const birth = new Date(year, month - 1, day);
  return birth.getTime() <= cutoff.getTime();
}
