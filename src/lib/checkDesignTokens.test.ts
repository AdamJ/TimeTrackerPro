import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

const SCRIPT = resolve(process.cwd(), "scripts/check-design-tokens.mjs");

describe("check:design-tokens", () => {
  let dir: string;

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), "design-tokens-"));
  });

  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  const check = (className: string) => {
    writeFileSync(join(dir, "Sample.tsx"), `<div className="${className}" />\n`);
    return spawnSync(process.execPath, [SCRIPT, dir], { encoding: "utf8" });
  };

  // The classes are assembled here so this file doesn't trip the check itself.
  it.each([
    ["bg", "indigo", "9"],
    ["text", "mauve", "11"],
    ["hover:bg", "blue", "2"],
    ["prose-a:text", "blue", "12"],
    ["shadow", "blue", "a4"],
    ["bg", "blue", "500"],
  ])("rejects %s-%s-%s", (utility, color, step) => {
    const className = [utility, color, step].join("-");
    const result = check(className);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain(className.split(":").pop());
  });

  it("accepts theme tokens and non-color numbers", () => {
    const result = check("bg-primary text-chart-2 bg-secondary/50 border-2 ring-2 shadow-md");
    expect(result.stderr).toBe("");
    expect(result.status).toBe(0);
  });
});
