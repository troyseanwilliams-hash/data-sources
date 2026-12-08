import assert from "node:assert/strict";
import * as m from "../shared/retirementMath";
const near = (a: number, b: number, t = 0.01, msg = "") => assert.ok(Math.abs(a - b) <= t, `${msg} ${a} !~ ${b}`);

// 401k limits incl. catch-ups
assert.equal(m.max401kContribution(35), 25500);
assert.equal(m.max401kContribution(50), 34000);
assert.equal(m.max401kContribution(62), 37250);
assert.equal(m.max401kContribution(64), 34000);

// Social Security factors (FRA 67)
near(m.ssClaimFactor(62), 0.70, 1e-9);
near(m.ssClaimFactor(64), 0.80, 1e-9);
near(m.ssClaimFactor(67), 1, 1e-9);
near(m.ssClaimFactor(68), 1.08, 1e-9);
near(m.ssClaimFactor(70), 1.24, 1e-9);
near(m.ssClaimFactor(55), 0.70, 1e-9, "clamped below 62");
near(m.ssClaimFactor(75), 1.24, 1e-9, "clamped above 70");
// round trip
near(m.fraBenefitFromClaim(m.ssBenefitAtAge(2000, 63), 63), 2000, 1e-6);

// Old code treated the entered benefit as FRA. A user entering $2,000 at age 62 really has FRA $2,857.
const fra = m.fraBenefitFromClaim(2000, 62);
near(fra, 2857.14, 0.01);
near(m.ssBenefitAtAge(fra, 70), 3542.86, 0.01);

// Break-even: claim 62 @2000 vs 70 @3542.86 -> skipped 8 yrs of checks
const be = m.ssBreakevenAge(2000, 62, 3542.86, 70)!;
near(be, 70 + (2000 * 96) / (1542.86 * 12), 1e-6);
assert.ok(be > 80 && be < 81, `breakeven ${be}`);
assert.equal(m.ssBreakevenAge(2000, 70, 2000, 70), null);

// Annuity math
near(m.futureValueOfMonthly(500, 0.07, 20), 500 * 12 * ((1.07 ** 20 - 1) / 0.07), 1e-6);
near(m.projectNestEgg({ currentSavings: 0, portfolioValue: 0, monthlyContrib: 500, annualReturn: 0.07, yearsToRetire: 20 }), m.futureValueOfMonthly(500, 0.07, 20), 1e-6);
near(m.monthlyContribForTarget(m.futureValueOfMonthly(500, 0.07, 20), 0.07, 20), 500, 1e-9);
// zero-return guard (old code divided by zero -> NaN)
assert.equal(m.futureValueOfMonthly(500, 0, 10), 60000);
near(m.monthlyContribForTarget(60000, 0, 10), 500, 1e-9);
assert.ok(Number.isFinite(m.monthlyContribForTarget(100000, 0, 15)));

// Inflation
near(m.inflate(2000, 0.03, 20), 3612.22, 0.01);
assert.equal(m.inflate(2000, 0.03, -5), 2000);

// RMD age
assert.equal(m.rmdStartAge(1955), 73);
assert.equal(m.rmdStartAge(1960), 75);
assert.equal(m.rmdStartAge(1990), 75);
console.log("retirementMath: all tests passed");
