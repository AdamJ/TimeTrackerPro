import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, it } from "vitest";

const read = (path: string) => readFileSync(resolve(__dirname, "../..", path), "utf8");

// The fonts were TTF files, which the service worker didn't keep, so the app
// fell back to system fonts offline.
it("keeps the app's fonts for offline use", () => {
  const fonts = [...read("src/index.css").matchAll(/url\("(\/fonts\/[^"]+)"\)/g)]
    .map(([, url]) => url)
    // Declared but not used anywhere.
    .filter((url) => !url.includes("PirataOne"));
  expect(fonts).toHaveLength(5);
  for (const url of fonts) {
    expect(url).toMatch(/\.woff2$/);
    expect(existsSync(resolve(__dirname, "../../public", `.${url}`)), url).toBe(true);
  }
  expect(read("vite.config.ts")).toMatch(/globPatterns: \[".*woff2.*"\]/);
});
