// Pure retirement math shared by the server recommendation engine and the
// dashboard. No imports, no side effects, so it can be unit-tested in isolation.

/** IRS limits for tax year 2027 (IRS release IR-2026-136, Nov 12 2026). Update each November. */
export const IRS_LIMITS = {
  year: 2027,
  k401: 25500,
  k401Catchup50: 8500,
  k401SuperCatchup60to63: 11750, // replaces the 50+ catch-up at ages 60-63
  ira: 7500,
  iraCatchup50: 1100,
} as const;

/** Maximum employee 401(k) deferral for someone of this age, including catch-up. */
export function max401kContribution(age: number): number {
  const { k401, k401Catchup50, k401SuperCatchup60to63 } = IRS_LIMITS;
  if (age >= 60 && age <= 63) return k401 + k401SuperCatchup60to63;
  if (age >= 50) return k401 + k401Catchup50;
  return k401;
}

/** Future value of a lump sum plus level monthly contributions (annual compounding, contributions at year end). */
export function projectNestEgg(opts: {
  currentSavings: number;
  portfolioValue: number;
  monthlyContrib: number;
  annualReturn: number;
  yearsToRetire: number;
}): number {
  const { currentSavings, portfolioValue, monthlyContrib, annualReturn, yearsToRetire } = opts;
  let bal = portfolioValue + currentSavings;
  for (let y = 0; y < yearsToRetire; y++) bal = bal * (1 + annualReturn) + monthlyContrib * 12;
  return Math.max(0, bal);
}

/** Future value of level monthly payments (same year-end convention as projectNestEgg). */
export function futureValueOfMonthly(monthly: number, annualReturn: number, years: number): number {
  if (years <= 0 || monthly <= 0) return 0;
  if (annualReturn === 0) return monthly * 12 * years;
  return monthly * 12 * ((Math.pow(1 + annualReturn, years) - 1) / annualReturn);
}

/** Monthly contribution needed to accumulate `target` in `years` (inverse of futureValueOfMonthly). */
export function monthlyContribForTarget(target: number, annualReturn: number, years: number): number {
  if (target <= 0 || years <= 0) return 0;
  if (annualReturn === 0) return target / (12 * years);
  return target / (12 * ((Math.pow(1 + annualReturn, years) - 1) / annualReturn));
}

/** Convert a today's-dollar amount to nominal dollars `years` from now. */
export function inflate(amount: number, inflationRate: number, years: number): number {
  return amount * Math.pow(1 + inflationRate, Math.max(0, years));
}

/** Multiplier applied to a Primary Insurance Amount for claiming at `claimAge` (FRA default 67). */
export function ssClaimFactor(claimAge: number, fra = 67): number {
  if (claimAge >= 70) return 1 + (70 - fra) * 0.08;
  if (claimAge < fra) {
    const monthsEarly = Math.min((fra - Math.max(claimAge, 62)) * 12, (fra - 62) * 12);
    const reduction = monthsEarly <= 36 ? (monthsEarly * 5) / 900 : (36 * 5) / 900 + ((monthsEarly - 36) * 5) / 1200;
    return 1 - reduction;
  }
  return 1 + ((claimAge - fra) * 12 * 2) / 300;
}

/** Benefit at `claimAge` given the benefit at full retirement age. */
export function ssBenefitAtAge(fraMonthly: number, claimAge: number, fra = 67): number {
  return fraMonthly * ssClaimFactor(claimAge, fra);
}

/** Back out the FRA benefit from a benefit the user entered for a given claim age. */
export function fraBenefitFromClaim(benefitAtClaim: number, claimAge: number, fra = 67): number {
  return benefitAtClaim / ssClaimFactor(claimAge, fra);
}

/**
 * Age at which delaying to `delayAge` has paid back the checks skipped.
 * Returns null when the delayed benefit is not larger than the early one.
 */
export function ssBreakevenAge(earlyMonthly: number, earlyAge: number, delayedMonthly: number, delayAge: number): number | null {
  const extra = delayedMonthly - earlyMonthly;
  if (extra <= 0 || delayAge <= earlyAge) return null;
  const forgone = earlyMonthly * 12 * (delayAge - earlyAge);
  return delayAge + forgone / (extra * 12);
}

/** First age at which Required Minimum Distributions apply (SECURE 2.0). */
export function rmdStartAge(birthYear: number): number {
  if (birthYear >= 1960) return 75;
  if (birthYear >= 1951) return 73;
  return 72;
}
