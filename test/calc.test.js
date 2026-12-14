import { describe, expect, it } from "vitest";
import {
  MAX_DAYS,
  REST_DAYS,
  calculate,
  dateInputValue,
  parseDateInput,
  round2,
  toCSV,
  toPayoutCSV
} from "../shared/calc.js";

const start = "2026-01-01";

describe("day-wise interest calculator", () => {
  it("charges simple interest on actual days over 365", () => {
    const result = calculate({ principal: 1000, monthlyRatePct: 5, days: 365, mode: "simple", startDate: start });

    expect(result.days).toBe(365);
    expect(result.dailyRate).toBeCloseTo((0.05 * 12) / 365, 12);
    expect(result.rows).toHaveLength(365);
    expect(result.maturityValue).toBe(1600);
    expect(result.totalInterest).toBe(600);
    expect(result.effectiveReturnPct).toBe(60);
  });

  it("compounds at monthly rests and beats simple interest", () => {
    const simple = calculate({ principal: 1000, monthlyRatePct: 5, days: 365, mode: "simple", startDate: start });
    const compound = calculate({ principal: 1000, monthlyRatePct: 5, days: 365, mode: "compound", startDate: start });

    expect(compound.maturityValue).toBeGreaterThan(simple.maturityValue);
    expect(compound.maturityValue).toBeCloseTo(1795.86, 0);
    expect(compound.rows.filter((row) => row.capitalised > 0).length).toBeGreaterThan(0);
    expect(compound.maturityValue).toBe(round2(compound.rows.at(-1).closingValue));
  });

  it("pays the locked plan as a monthly simple payout that never compounds", () => {
    const result = calculate({
      principal: 1000,
      monthlyRatePct: 7,
      days: 365,
      mode: "simple",
      payout: "monthly",
      startDate: start
    });

    expect(result.payouts).toHaveLength(12);
    expect(result.monthlyPayout).toBe(70);
    expect(result.totalInterest).toBe(840);
    expect(result.maturityValue).toBe(1840);
    result.payouts.forEach((payout) => {
      expect(payout.interest).toBe(70);
      expect(payout.closingPrincipal).toBe(1000);
    });
  });

  it("marks a trailing partial payout when the term is not a whole number of months", () => {
    const result = calculate({
      principal: 500,
      monthlyRatePct: 7,
      days: 400,
      mode: "simple",
      payout: "monthly",
      startDate: start
    });

    expect(result.payouts.length).toBeGreaterThan(12);
    expect(result.payouts.at(-1).partial).toBe(true);
    expect(result.payouts.at(-1).payoutDate.getTime()).toBe(result.maturityDate.getTime());
  });

  it("returns an empty, zero-valued schedule for a zero principal", () => {
    const result = calculate({ principal: 0, monthlyRatePct: 5, days: 30, mode: "simple", startDate: start });
    expect(result.rows).toHaveLength(0);
    expect(result.maturityValue).toBe(0);
    expect(result.totalInterest).toBe(0);
  });

  it("clamps the term to the maximum supported duration", () => {
    const result = calculate({ principal: 10, monthlyRatePct: 5, days: MAX_DAYS + 500, mode: "simple", startDate: start });
    expect(result.days).toBe(MAX_DAYS);
  });

  it("exposes the monthly rest length and formatting helpers", () => {
    expect(REST_DAYS).toBeCloseTo(365 / 12, 10);
    expect(round2(1.005)).toBe(1.01);
    expect(dateInputValue(parseDateInput("2026-03-09"))).toBe("2026-03-09");
  });

  it("exports a CSV row per day plus a header", () => {
    const result = calculate({ principal: 100, monthlyRatePct: 5, days: 30, mode: "simple", startDate: start });
    const lines = toCSV(result).split("\n");
    expect(lines).toHaveLength(31);
    expect(lines[0]).toContain("Daily interest (USDT)");
  });

  it("exports a monthly payout CSV for locked plans", () => {
    const result = calculate({
      principal: 1000,
      monthlyRatePct: 7,
      days: 365,
      mode: "simple",
      payout: "monthly",
      startDate: start
    });
    const lines = toPayoutCSV(result).split("\n");
    expect(lines).toHaveLength(13);
    expect(lines[0]).toContain("Interest paid (USDT)");
    expect(lines[1]).toContain("Paid out");
  });
});
