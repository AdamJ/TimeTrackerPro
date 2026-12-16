// src/lib/reportProfile.test.ts
import { describe, it, expect, vi, beforeEach } from "vitest";
import type { User } from "@supabase/supabase-js";

const updateUser = vi.hoisted(() => vi.fn(async () => ({ data: {}, error: null })));
vi.mock("@/lib/supabase", () => ({ supabase: { auth: { updateUser } } }));

import {
  getReportProfile,
  getReportAuthorLine,
  saveReportAuthor,
  saveProjectReportContext,
} from "@/lib/reportProfile";

function makeUser(meta: Record<string, unknown>, email = "me@example.com"): User {
  return { id: "u1", email, user_metadata: meta } as unknown as User;
}

describe("reportProfile", () => {
  beforeEach(() => updateUser.mockClear());

  it("reads the profile and drops unknown context ids", () => {
    const profile = getReportProfile(
      makeUser({
        report_author_name: "Adam",
        report_author_title: "Designer",
        report_project_contexts: { p1: "construction", p2: "bogus" },
      })
    );
    expect(profile).toEqual({ authorName: "Adam", authorTitle: "Designer", projectContexts: { p1: "construction" } });
    expect(getReportProfile(null)).toEqual({ authorName: "", authorTitle: "", projectContexts: {} });
  });

  it("builds the author line, falling back to the email", () => {
    expect(getReportAuthorLine(makeUser({ report_author_name: "Adam", report_author_title: "Designer" }))).toBe("Adam, Designer");
    expect(getReportAuthorLine(makeUser({ report_author_title: "Designer" }))).toBe("me@example.com, Designer");
    expect(getReportAuthorLine(makeUser({}))).toBe("me@example.com");
    expect(getReportAuthorLine(null)).toBe("");
  });

  it("saves the author with one trimmed updateUser call", async () => {
    await saveReportAuthor(" Adam ", " Designer ");
    expect(updateUser).toHaveBeenCalledTimes(1);
    expect(updateUser).toHaveBeenCalledWith({ data: { report_author_name: "Adam", report_author_title: "Designer" } });
  });

  it("skips the call when a project's context is unchanged", async () => {
    await saveProjectReportContext(makeUser({ report_project_contexts: { p1: "design" } }), "p1", "design");
    await saveProjectReportContext(makeUser({}), "p1", "general");
    expect(updateUser).not.toHaveBeenCalled();
  });

  it("merges a changed context and removes entries reset to the default", async () => {
    const user = makeUser({ report_project_contexts: { p1: "design", p2: "software" } });
    await saveProjectReportContext(user, "p3", "construction");
    expect(updateUser).toHaveBeenLastCalledWith({
      data: { report_project_contexts: { p1: "design", p2: "software", p3: "construction" } },
    });
    await saveProjectReportContext(user, "p1", "general");
    expect(updateUser).toHaveBeenLastCalledWith({ data: { report_project_contexts: { p2: "software" } } });
  });
});
