export const SS_FRA = 67;

export function ssFactorAtAge(claimAge: number, fra: number = SS_FRA): number {
  if (!Number.isFinite(claimAge)) return 1;
  const age = Math.max(62, Math.min(70, claimAge));
  const diff = age - fra;
  if (diff === 0) return 1;
  if (diff > 0) {
    return 1 + 0.08 * Math.min(diff, 70 - fra);
  }
  const months = Math.abs(diff) * 12;
  const earlyReduction =
    Math.min(months, 36) * (5 / 900) + Math.max(0, months - 36) * (5 / 1200);
  return 1 - earlyReduction;
}

export function ssBenefitAtAge(
  fraBenefit: number,
  claimAge: number,
  fra: number = SS_FRA
): number {
  return fraBenefit * ssFactorAtAge(claimAge, fra);
}

export function fraEquivalent(
  amountAtClaimAge: number,
  claimAge: number,
  fra: number = SS_FRA
): number {
  const f = ssFactorAtAge(claimAge, fra);
  if (f <= 0) return amountAtClaimAge;
  return amountAtClaimAge / f;
}

export function convertSsAmount(
  amountAtClaimAge: number,
  claimAge: number,
  targetAge: number,
  fra: number = SS_FRA
): number {
  const fraBase = fraEquivalent(amountAtClaimAge, claimAge, fra);
  return ssBenefitAtAge(fraBase, targetAge, fra);
}
