import { centsToDollars, dollarsToCents, expectedCents, usd, usdShort, usdWhole } from "./money";

test("full money shows the currency, and cents only when there are some", () => {
  expect(usd(1_250_000)).toBe("US$12,500");
  expect(usd(1_250_050)).toBe("US$12,500.50");
  expect(usd(0)).toBe("US$0");
  expect(usd(5)).toBe("US$0.05");
  expect(usd(100_880_000)).toBe("US$1,008,800");
});

test("whole dollars round half up", () => {
  expect(usdWhole(1_865_050)).toBe("US$18,651");
  expect(usdWhole(1_865_049)).toBe("US$18,650");
});

test("short money rounds at k and M", () => {
  expect(usdShort(95_000)).toBe("US$950");
  expect(usdShort(99_949)).toBe("US$999");
  expect(usdShort(100_000)).toBe("US$1k");
  expect(usdShort(1_860_000)).toBe("US$18.6k");
  expect(usdShort(18_700_000)).toBe("US$187k");
  expect(usdShort(98_700_000)).toBe("US$987k");
  expect(usdShort(99_940_000)).toBe("US$999k");
  expect(usdShort(99_960_000)).toBe("US$1M");
  expect(usdShort(120_000_000)).toBe("US$1.2M");
  expect(usdShort(157_000_000)).toBe("US$1.57M");
  expect(usdShort(1_250_000_000)).toBe("US$12.5M");
  expect(usdShort(0)).toBe("US$0");
});

test("dollars to cents without float errors", () => {
  expect(dollarsToCents("12,500")).toBe(1_250_000);
  expect(dollarsToCents("0.1")).toBe(10);
  expect(dollarsToCents("1.15")).toBe(115);
  expect(dollarsToCents("19.99")).toBe(1999);
  expect(dollarsToCents("$1,234.5")).toBe(123_450);
  expect(dollarsToCents("US$7")).toBe(700);
  expect(dollarsToCents(" 42 ")).toBe(4200);
  expect(dollarsToCents("")).toBeNull();
  expect(dollarsToCents("1.234")).toBeNull();
  expect(dollarsToCents("-5")).toBeNull();
  expect(dollarsToCents("abc")).toBeNull();
});

test("cents to an editable dollar string", () => {
  expect(centsToDollars(1_250_000)).toBe("12500");
  expect(centsToDollars(1_250_050)).toBe("12500.50");
  expect(centsToDollars(5)).toBe("0.05");
});

test("expected revenue rounds half up to the cent, like the backend", () => {
  expect(expectedCents(5, 10)).toBe(1);
  expect(expectedCents(4, 10)).toBe(0);
  expect(expectedCents(3_333_300, 75)).toBe(2_499_975);
  expect(expectedCents(33_333, 75)).toBe(25_000);
});
