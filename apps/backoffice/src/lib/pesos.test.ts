import { describe, expect, it } from "vitest";
import { parsePesos, pesosForInput } from "./pesos";

describe("parsePesos", () => {
  it.each([
    ["150,000", 15_000_000],
    ["150000", 15_000_000],
    ["150000.5", 15_000_050],
    ["150,000.50", 15_000_050],
    ["₱78,000.00", 7_800_000],
    ["₱ 78,000", 7_800_000],
    ["  20000  ", 2_000_000],
    ["0", 0],
    ["0.05", 5],
    ["19,999.99", 1_999_999],
    ["500,000.01", 50_000_001],
    ["1,234,567.89", 123_456_789],
    ["007", 700],
  ])("reads %j as %d centavos", (text, centavos) => {
    expect(parsePesos(text)).toBe(centavos);
  });

  it.each([
    ["150k", "letters"],
    ["1,50", "a comma that does not group thousands"],
    ["1,5000", "a group of four"],
    ["0.999", "three decimals"],
    ["150000.", "a point with nothing after it"],
    [".50", "no pesos before the point"],
    ["-5", "a negative amount"],
    ["1 000", "a space inside the number"],
    ["1e5", "an exponent"],
    ["", "nothing"],
    ["₱", "only the peso sign"],
    ["PHP 100", "a currency code"],
  ])("refuses %j: %s", (text) => {
    expect(parsePesos(text)).toBeNull();
  });

  it("is exact where floating point is not", () => {
    // 150000.10 * 100 is 15000010.000000002 in floating point.
    expect(parsePesos("150000.10")).toBe(15_000_010);
    // 0.1 + 0.2 pesos, the classic: 30 centavos, exactly.
    expect(parsePesos("0.10")! + parsePesos("0.20")!).toBe(30);
    expect(parsePesos("1.15")).toBe(115);
  });

  it("refuses an amount with more digits than can be held exactly", () => {
    expect(parsePesos("9999999999999")).toBe(999_999_999_999_900);
    expect(parsePesos("99999999999999")).toBeNull();
    expect(parsePesos("99999999999999999999")).toBeNull();
  });
});

describe("pesosForInput", () => {
  it.each([
    [0, "0.00"],
    [5, "0.05"],
    [600_000, "6,000.00"],
    [7_800_000, "78,000.00"],
    [3_010_000, "30,100.00"],
    [15_000_050, "150,000.50"],
  ])("shows %d centavos as %j", (centavos, text) => {
    expect(pesosForInput(centavos)).toBe(text);
  });

  it("gives text that reads back as the same amount", () => {
    for (const centavos of [0, 1, 99, 100, 1_999_999, 50_000_001]) {
      expect(parsePesos(pesosForInput(centavos))).toBe(centavos);
    }
  });

  it("refuses a fraction of a centavo and a negative amount", () => {
    expect(() => pesosForInput(100.5)).toThrow(RangeError);
    expect(() => pesosForInput(-1)).toThrow(RangeError);
  });
});
