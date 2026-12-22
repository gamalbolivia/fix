import { describe, expect, test } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { colors, touchTarget } from "../src/styles/tokens";

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

describe("FIX brand", () => {
  test("no repo file mentions forbidden brand names", () => {
    const files = [...walk("src"), ...walk("public")];
    const offenders = files.filter((f) =>
      /SEMAPA Repara|FixMyStreet/i.test(readFileSync(f, "utf8")),
    );
    expect(offenders).toEqual([]);
  });

  test('manifest name is "FixMyCity" and standalone', () => {
    const m = JSON.parse(readFileSync("public/manifest.webmanifest", "utf8"));
    expect(m.name).toBe("FixMyCity");
    expect(m.display).toBe("standalone");
  });

  test("contrast of text on background meets 4.5:1 in light and dark", () => {
    for (const mode of ["light", "dark"] as const) {
      expect(contrast(colors[mode].text, colors[mode].background)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(colors[mode].onPrimary, colors[mode].primary)).toBeGreaterThanOrEqual(4.5);
    }
  });

  test("the safety-yellow button keeps strong contrast (7:1) in light and dark", () => {
    for (const mode of ["light", "dark"] as const) {
      expect(contrast(colors[mode].onPrimary, colors[mode].primary)).toBeGreaterThanOrEqual(7);
    }
  });

  test("brand reads as roadworks: safety yellow primary and cone orange accent", () => {
    expect(colors.light.primary).toBe("#FFC400");
    expect(colors.dark.primary).toBe("#FFC400");
    expect(colors.light.accent).toBe("#F26B0F");
  });

  test("the browser theme color, the manifest and the icon use the brand yellow", () => {
    expect(readFileSync("src/app/layout.tsx", "utf8")).toContain(colors.light.primary);
    expect(JSON.parse(readFileSync("public/manifest.webmanifest", "utf8")).theme_color).toBe(colors.light.primary);
    expect(readFileSync("public/icon.svg", "utf8")).toContain(colors.light.primary);
  });

  test("the wrench is white inside the yellow pin, in the header logo and in every icon", () => {
    for (const f of ["src/components/Logo.tsx", "src/app/icon.svg", "public/icon.svg"]) {
      const svg = readFileSync(f, "utf8");
      expect(svg, f).toMatch(/<path d="M510 980[^"]*" fill="#FFC400"\/>/);
      expect(svg, f).toMatch(/<circle [^>]*fill="#FFFFFF"\/>/);
      expect(svg, f).toMatch(/<path d="M440 480[^"]*" fill="#FFFFFF"\/>/);
    }
  });

  test("no hard-coded old blue remains outside the status palette", () => {
    const offenders = walk("src").filter((f) => !f.endsWith("nearby-view.ts") && /#0B5FFF|#5B9BFF/i.test(readFileSync(f, "utf8")));
    expect(offenders).toEqual([]);
  });

  test("touch targets are at least 48px", () => {
    expect(touchTarget).toBeGreaterThanOrEqual(48);
  });
});
