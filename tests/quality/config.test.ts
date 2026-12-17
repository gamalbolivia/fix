import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";

const json = (p: string) => JSON.parse(readFileSync(p, "utf8"));

describe("quality gates and deploy config", () => {
  test("Lighthouse mobile budget: performance >= 85 and accessibility >= 95", () => {
    const { ci } = json("lighthouserc.json");
    expect(ci.collect.settings.formFactor).toBe("mobile");
    expect(ci.assert.assertions["categories:performance"]).toEqual(["error", { minScore: 0.85 }]);
    expect(ci.assert.assertions["categories:accessibility"]).toEqual(["error", { minScore: 0.95 }]);
  });

  test("the service worker is never cached by the CDN, so updates reach phones", () => {
    const rule = json("vercel.json").headers.find((h: { source: string }) => h.source === "/sw.js");
    expect(rule.headers).toEqual(expect.arrayContaining([expect.objectContaining({ key: "Cache-Control", value: expect.stringContaining("no-cache") })]));
  });

  test("camera, microphone and location are allowed for the app itself only", () => {
    const all = json("vercel.json").headers.find((h: { source: string }) => h.source === "/(.*)");
    const pp = all.headers.find((h: { key: string }) => h.key === "Permissions-Policy").value as string;
    expect(pp).toContain("geolocation=(self)");
    expect(pp).toContain("camera=(self)");
    expect(pp).toContain("microphone=(self)");
  });

  test(".env.example lists every environment variable the code reads", () => {
    const example = readFileSync(".env.example", "utf8");
    for (const name of ["NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_ANON_KEY", "FIX_VISION_MODEL", "NEXT_PUBLIC_MAP_TILE_URL", "NEXT_PUBLIC_VAPID_PUBLIC_KEY"]) {
      expect(example).toContain(`${name}=`);
    }
  });
});
