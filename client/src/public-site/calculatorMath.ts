export interface ProjectionPoint {
  period: number;
  balance: number;
  target?: number;
}

export interface ProjectionResult {
  points: ProjectionPoint[];
  endingBalance: number;
  inflationAdjustedBalance: number;
  totalContributions: number;
  interestEarned: number;
}

const MONTHS_PER_YEAR = 12;
const MAX_YEARS = 80;

function monthlyRate(annualRatePercent: number): number {
  return Math.pow(1 + annualRatePercent / 100, 1 / MONTHS_PER_YEAR) - 1;
}

function clampYears(years: number): number {
  return Math.min(MAX_YEARS, Math.max(0, Math.floor(years)));
}

export function projectRetirementSavings(input: {
  startingBalance: number;
  monthlyContribution: number;
  annualReturn: number;
  inflation: number;
  years: number;
}): ProjectionResult {
  const years = clampYears(input.years);
  const rate = monthlyRate(input.annualReturn);
  let balance = Math.max(0, input.startingBalance);
  let totalContributions = balance;
  const points: ProjectionPoint[] = [{ period: 0, balance }];

  for (let year = 1; year <= years; year++) {
    for (let month = 0; month < MONTHS_PER_YEAR; month++) {
      balance = balance * (1 + rate) + Math.max(0, input.monthlyContribution);
      totalContributions += Math.max(0, input.monthlyContribution);
    }
    points.push({ period: year, balance });
  }

  return {
    points,
    endingBalance: balance,
    inflationAdjustedBalance: balance / Math.pow(1 + input.inflation / 100, years),
    totalContributions,
    interestEarned: balance - totalContributions,
  };
}

export function projectWithdrawals(input: {
  startingBalance: number;
  annualWithdrawal: number;
  annualReturn: number;
  inflation: number;
  years: number;
}): {
  points: ProjectionPoint[];
  startingWithdrawalRate: number;
  endingBalance: number;
  depletedAtYear: number | null;
} {
  const years = clampYears(input.years);
  const rate = monthlyRate(input.annualReturn);
  let balance = Math.max(0, input.startingBalance);
  let depletedAtMonth: number | null = balance === 0 ? 0 : null;
  const annualWithdrawal = Math.max(0, input.annualWithdrawal);
  const points: ProjectionPoint[] = [{ period: 0, balance }];

  for (let year = 1; year <= years; year++) {
    for (let month = 0; month < MONTHS_PER_YEAR; month++) {
      const elapsedYears = (year - 1) + month / MONTHS_PER_YEAR;
      const withdrawal =
        (annualWithdrawal / MONTHS_PER_YEAR) *
        Math.pow(1 + input.inflation / 100, elapsedYears);
      if (balance <= withdrawal) {
        balance = 0;
        depletedAtMonth ??= (year - 1) * MONTHS_PER_YEAR + month + 1;
        break;
      }
      balance = (balance - withdrawal) * (1 + rate);
    }
    points.push({ period: year, balance });
    if (depletedAtMonth !== null) break;
  }

  return {
    points,
    startingWithdrawalRate:
      input.startingBalance > 0 ? (annualWithdrawal / input.startingBalance) * 100 : 0,
    endingBalance: balance,
    depletedAtYear:
      depletedAtMonth === null ? null : Math.max(0, depletedAtMonth / MONTHS_PER_YEAR),
  };
}

export function projectCompoundGrowth(input: {
  startingBalance: number;
  monthlyContribution: number;
  annualReturn: number;
  inflation: number;
  years: number;
}): ProjectionResult {
  return projectRetirementSavings(input);
}

export function project401k(input: {
  annualSalary: number;
  employeeContributionPercent: number;
  employerMatchPercent: number;
  employerMatchCapPercent: number;
  annualSalaryGrowth: number;
  annualReturn: number;
  inflation: number;
  years: number;
}): {
  points: ProjectionPoint[];
  employeeContributions: number;
  employerContributions: number;
  endingBalance: number;
  inflationAdjustedBalance: number;
} {
  const years = clampYears(input.years);
  const rate = monthlyRate(input.annualReturn);
  let balance = 0;
  let employeeContributions = 0;
  let employerContributions = 0;
  const points: ProjectionPoint[] = [{ period: 0, balance }];

  for (let year = 0; year < years; year++) {
    const salary = Math.max(0, input.annualSalary) * Math.pow(
      1 + input.annualSalaryGrowth / 100,
      year,
    );
    const employeeAnnual = salary * Math.max(0, input.employeeContributionPercent) / 100;
    const matchedSalaryPercent = Math.min(
      Math.max(0, input.employeeContributionPercent),
      Math.max(0, input.employerMatchCapPercent),
    );
    const employerAnnual =
      salary * matchedSalaryPercent / 100 * Math.max(0, input.employerMatchPercent) / 100;

    for (let month = 0; month < MONTHS_PER_YEAR; month++) {
      balance = balance * (1 + rate) + (employeeAnnual + employerAnnual) / MONTHS_PER_YEAR;
    }
    employeeContributions += employeeAnnual;
    employerContributions += employerAnnual;
    points.push({ period: year + 1, balance });
  }

  return {
    points,
    employeeContributions,
    employerContributions,
    endingBalance: balance,
    inflationAdjustedBalance: balance / Math.pow(1 + input.inflation / 100, years),
  };
}

export function projectSavingsGoal(input: {
  mode: "goal" | "emergency";
  goalAmount: number;
  monthlyExpenses: number;
  coverageMonths: number;
  startingBalance: number;
  monthlyContribution: number;
  annualReturn: number;
  inflation: number;
}): {
  points: ProjectionPoint[];
  targetToday: number;
  endingTarget: number;
  monthsToGoal: number | null;
  totalDeposits: number;
  endingBalance: number;
} {
  const start = Math.max(0, input.startingBalance);
  const rate = monthlyRate(input.annualReturn);
  const monthlyInflation = monthlyRate(input.inflation);
  const targetToday =
    input.mode === "emergency"
      ? Math.max(0, input.monthlyExpenses) * Math.max(0, input.coverageMonths)
      : Math.max(0, input.goalAmount);
  let balance = start;
  let totalDeposits = 0;
  let monthsToGoal: number | null = balance >= targetToday ? 0 : null;
  const points: ProjectionPoint[] = [
    { period: 0, balance, target: targetToday },
  ];
  const maxMonths = 600;

  for (let month = 1; month <= maxMonths; month++) {
    balance = balance * (1 + rate) + Math.max(0, input.monthlyContribution);
    totalDeposits += Math.max(0, input.monthlyContribution);
    const target = targetToday * Math.pow(1 + monthlyInflation, month);
    if (monthsToGoal === null && balance >= target) monthsToGoal = month;

    if (month % MONTHS_PER_YEAR === 0 || monthsToGoal === month) {
      points.push({
        period: month / MONTHS_PER_YEAR,
        balance,
        target,
      });
    }
    if (monthsToGoal !== null && month >= monthsToGoal) break;
  }

  const endingTarget =
    targetToday * Math.pow(1 + monthlyInflation, Math.min(maxMonths, points.at(-1)?.period ?? 0) * 12);
  return {
    points,
    targetToday,
    endingTarget,
    monthsToGoal,
    totalDeposits,
    endingBalance: balance,
  };
}
