/** Money is held in integer cents and always shown with its currency. */

const whole = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
const withCents = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Full amount, such as US$12,500 or US$12,500.50 when there are cents. */
export function usd(cents: number): string {
  const sign = cents < 0 ? "-" : "";
  const abs = Math.abs(cents);
  const text = abs % 100 === 0 ? whole.format(abs / 100) : withCents.format(abs / 100);
  return `${sign}US$${text}`;
}

/** Whole dollars, rounded half up, such as US$12,501. */
export function usdWhole(cents: number): string {
  const sign = cents < 0 ? "-" : "";
  return `${sign}US$${whole.format(Math.floor((Math.abs(cents) + 50) / 100))}`;
}

function trim(n: number, digits: number): string {
  return n.toFixed(digits).replace(/\.0+$/, "").replace(/(\.\d*?)0+$/, "$1");
}

/** Short amount for tight spaces, such as US$1.2M, US$987k or US$950. */
export function usdShort(cents: number): string {
  const sign = cents < 0 ? "-" : "";
  const dollars = Math.abs(cents) / 100;
  if (dollars >= 999_500) {
    const m = dollars / 1_000_000;
    return `${sign}US$${trim(m, m >= 100 ? 0 : m >= 10 ? 1 : 2)}M`;
  }
  if (dollars >= 1_000) {
    const k = dollars / 1_000;
    return `${sign}US$${trim(k, k >= 100 ? 0 : 1)}k`;
  }
  return `${sign}US$${Math.round(dollars)}`;
}

/** Value times probability, rounded half up to the cent, as the backend does. */
export function expectedCents(valueCents: number, probability: number): number {
  return Math.floor((valueCents * probability + 50) / 100);
}

/**
 * Parses dollars typed by a person, such as "12,500" or "$1,234.5", into cents,
 * without floating-point arithmetic. Returns null when it isn't an amount.
 */
export function dollarsToCents(input: string): number | null {
  const cleaned = input.trim().replace(/^US\$|^\$/i, "").replace(/,/g, "").trim();
  const match = /^(\d+)(?:\.(\d{0,2}))?$/.exec(cleaned);
  if (!match) return null;
  const dollars = Number(match[1]);
  const cents = Number((match[2] ?? "").padEnd(2, "0"));
  const total = dollars * 100 + cents;
  return Number.isSafeInteger(total) ? total : null;
}

/** Cents as an editable dollar string, such as "12500" or "12500.50". */
export function centsToDollars(cents: number): string {
  const dollars = Math.floor(cents / 100);
  const rest = cents % 100;
  return rest === 0 ? String(dollars) : `${dollars}.${String(rest).padStart(2, "0")}`;
}
