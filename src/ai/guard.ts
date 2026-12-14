const BLOCKED = [
  /i (hereby )?diagnose/i,
  /you have (adhd|depression|an anxiety disorder|anxiety disorder|bipolar|ocd)\b/i,
  /у тебя (депрессия|сдвг|биполяр)/i,
  /я ставлю тебе диагноз/i,
  /law of attraction/i,
  /закон притяжения/i,
  /your (star )?sign (says|means)/i,
  /твой знак зодиака/i,
];

export function hasBlockedClaim(text: string): boolean {
  return BLOCKED.some((pattern) => pattern.test(text));
}
