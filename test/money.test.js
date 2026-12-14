import { describe, expect, it } from "vitest";
import {
  csvCell,
  formatInrCents,
  formatUsdtCents,
  fromCents,
  normalizePlan,
  pct,
  planDays,
  planRange,
  planRate,
  planShortLabel,
  toCents
} from "../shared/money.js";
import { DEFAULT_CONFIG, PLAN_IDS } from "../shared/constants.js";

describe("money helpers", () => {
  it("converts between USDT strings and integer cents without float drift", () => {
    expect(toCents("1,082.49")).toBe(108249);
    expect(toCents("0.1")).toBe(10);
    expect(fromCents(108249)).toBe(1082.49);
    expect(Number.isNaN(toCents("-5"))).toBe(true);
    expect(toCents("not a number")).toBeNaN();
  });

  it("formats USDT and INR consistently", () => {
    expect(formatUsdtCents(108249)).toBe("1,082.49 USDT");
    expect(formatUsdtCents(108249, { unit: false })).toBe("1,082.49");
    expect(formatInrCents(108249, 92.38)).toBe("₹1,00,000.43");
  });

  it("knows every supported plan, rate and deposit band", () => {
    expect(PLAN_IDS).toHaveLength(6);
    expect(normalizePlan("unknown")).toBe("flex");
    expect(planShortLabel("starter7")).toBe("Starter 7%");
    expect(planRate("locked", DEFAULT_CONFIG)).toBe(7);
    expect(planRate("starter7", DEFAULT_CONFIG)).toBe(7);
    expect(planRange("starter", DEFAULT_CONFIG)).toEqual({ minCents: 10000, maxCents: 50000 });
    expect(planRange("growth", DEFAULT_CONFIG)).toEqual({ minCents: 50000, maxCents: 100000 });
    expect(planDays(DEFAULT_CONFIG)).toBe(365);
  });

  it("formats percentages without trailing zeros", () => {
    expect(pct(5)).toBe("5%");
    expect(pct(7.5)).toBe("7.50%");
    expect(pct(0)).toBe("0%");
  });

  it("guards CSV exports against spreadsheet formula injection", () => {
    expect(csvCell("=SUM(A1:A2)")).toBe("\"'=SUM(A1:A2)\"");
    expect(csvCell('He said "hi"')).toBe('"He said ""hi"""');
    expect(csvCell("plain")).toBe('"plain"');
  });
});
