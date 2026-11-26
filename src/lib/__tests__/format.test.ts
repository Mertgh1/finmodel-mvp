import { describe, expect, it } from "vitest";
import { formatCurrency, formatCurrencyCompact, formatDelta, formatPercent, parseNumberInput } from "../format";

describe("format", () => {
  it("uses parentheses for negatives", () => {
    expect(formatCurrency(1_250_000)).toBe("$1,250,000");
    expect(formatCurrency(-45_000)).toBe("($45,000)");
    expect(formatCurrency(-0.0000001, "USD", 2)).toBe("$0.00");
    expect(formatPercent(-0.125)).toBe("(12.5%)");
  });

  it("formats compact values identically to what the browser renders", () => {
    expect(formatCurrencyCompact(478_400)).toBe("$478.4K");
    expect(formatCurrencyCompact(9_890_000)).toBe("$9.89M");
    expect(formatCurrencyCompact(-45_200)).toBe("($45.2K)");
    expect(formatCurrencyCompact(950)).toBe("$950");
  });

  it("signs deltas", () => {
    expect(formatDelta(12_000)).toBe("+$12,000");
    expect(formatDelta(-4_500)).toBe("−$4,500");
  });

  it("parses loose numeric input", () => {
    expect(parseNumberInput("$1,250")).toBe(1250);
    expect(parseNumberInput("45k")).toBe(45_000);
    expect(parseNumberInput("1.5M")).toBe(1_500_000);
    expect(parseNumberInput("(300)")).toBe(-300);
    expect(parseNumberInput("12%")).toBe(12);
    expect(parseNumberInput("abc")).toBeNaN();
    expect(parseNumberInput("")).toBeNaN();
  });
});
