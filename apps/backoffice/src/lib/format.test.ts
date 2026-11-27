import { describe, expect, it } from "vitest";
import { formatCentavos, formatDateTime } from "./format";

describe("formatCentavos", () => {
  it("formats whole pesos with two decimals and thousands separators", () => {
    expect(formatCentavos(15_000_000)).toBe("₱150,000.00");
  });

  it("keeps every centavo", () => {
    expect(formatCentavos(525_345)).toBe("₱5,253.45");
    expect(formatCentavos(5)).toBe("₱0.05");
    expect(formatCentavos(0)).toBe("₱0.00");
  });

  it("formats negative amounts with a leading minus sign", () => {
    expect(formatCentavos(-1_050)).toBe("-₱10.50");
  });

  it("refuses an amount that is not a whole number of centavos", () => {
    expect(() => formatCentavos(100.5)).toThrow(RangeError);
    expect(() => formatCentavos(Number.NaN)).toThrow(RangeError);
  });
});

describe("formatDateTime", () => {
  it("shows Philippine time for a UTC timestamp", () => {
    // 16:30 UTC on 27 November is 00:30 on 28 November in Manila (UTC+8).
    const text = formatDateTime("2026-11-27T16:30:00.000Z");

    expect(text).toContain("Nov 28, 2026");
    expect(text).toContain("12:30:00");
  });

  it("refuses a value that is not a timestamp", () => {
    expect(() => formatDateTime("yesterday")).toThrow(RangeError);
  });
});
