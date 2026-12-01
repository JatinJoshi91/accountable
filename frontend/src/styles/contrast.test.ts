// BRD-2: every color used for text has at least 4.5:1 contrast on white panels.
import fs from "node:fs";
import path from "node:path";

const css = fs.readFileSync(path.join(__dirname, "tokens.css"), "utf8");
const token = (name: string) => {
  const m = new RegExp(`--${name}:\\s*(#[0-9A-Fa-f]{6})`).exec(css);
  if (!m) throw new Error(`no token ${name}`);
  return m[1];
};

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const lin = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

export function contrast(a: string, b: string) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const TEXT_ON_WHITE = ["ink", "muted", "sea-green-text", "marigold-text", "coral-text", "cerulean-text", "raspberry-text"];

test.each(TEXT_ON_WHITE)("%s text on white is at least 4.5:1", (name) => {
  expect(contrast(token(name), "#FFFFFF")).toBeGreaterThanOrEqual(4.5);
});

test.each(TEXT_ON_WHITE)("%s text on the tint is at least 4.5:1", (name) => {
  expect(contrast(token(name), token("tint"))).toBeGreaterThanOrEqual(4.5);
});

test("Midnight text on the light stage fills is at least 4.5:1", () => {
  for (const fill of ["sea-green", "marigold", "coral", "lost"]) {
    expect(contrast(token("ink"), token(fill))).toBeGreaterThanOrEqual(4.5);
  }
});

// The brand pairs white text with Cerulean and Raspberry. These fall short of 4.5:1, so the
// app uses them only with bold or large text (WCAG's 3:1 for large text). Recorded here so a
// change to the colors is noticed.
test("white on Cerulean and Raspberry meets the large-text level", () => {
  expect(contrast("#FFFFFF", token("cerulean"))).toBeGreaterThanOrEqual(3);
  expect(contrast("#FFFFFF", token("raspberry"))).toBeGreaterThanOrEqual(3);
  expect(contrast("#FFFFFF", token("ink"))).toBeGreaterThanOrEqual(4.5);
});

test("secondary text on the page background is at least 4.5:1", () => {
  expect(contrast(token("muted"), token("page"))).toBeGreaterThanOrEqual(4.5);
});
