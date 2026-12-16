// src/lib/reportProfile.ts
// Report author details and per-project report contexts for the Full Report
// tone. Stored in the signed-in user's Supabase auth metadata (no table or
// schema change): it arrives with the session, so reading it costs no extra
// calls, and saving it is a single auth.updateUser call that syncs across
// devices.

import type { User } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";
import { REPORT_CONTEXTS, ReportContextId, isReportContextId } from "@/utils/reportUtils";

export interface ReportProfile {
  authorName: string;
  authorTitle: string;
  /** Project id → report context id */
  projectContexts: Record<string, ReportContextId>;
}

// Top-level metadata keys. updateUser merges `data` into user_metadata at the
// top level, so separate keys avoid clobbering each other.
const NAME_KEY = "report_author_name";
const TITLE_KEY = "report_author_title";
const CONTEXTS_KEY = "report_project_contexts";

export function getReportProfile(user: User | null | undefined): ReportProfile {
  const meta = (user?.user_metadata ?? {}) as Record<string, unknown>;
  const rawContexts = meta[CONTEXTS_KEY];
  const projectContexts: Record<string, ReportContextId> = {};
  if (rawContexts && typeof rawContexts === "object" && !Array.isArray(rawContexts)) {
    for (const [projectId, value] of Object.entries(rawContexts as Record<string, unknown>)) {
      if (isReportContextId(value)) projectContexts[projectId] = value;
    }
  }
  return {
    authorName: typeof meta[NAME_KEY] === "string" ? (meta[NAME_KEY] as string) : "",
    authorTitle: typeof meta[TITLE_KEY] === "string" ? (meta[TITLE_KEY] as string) : "",
    projectContexts,
  };
}

/** The author line for a report: "Name, Title", falling back to the email. */
export function getReportAuthorLine(user: User | null | undefined): string {
  const { authorName, authorTitle } = getReportProfile(user);
  const name = authorName.trim() || user?.email || "";
  const title = authorTitle.trim();
  if (!name) return title;
  return title ? `${name}, ${title}` : name;
}

export async function saveReportAuthor(name: string, title: string): Promise<{ error: Error | null }> {
  const { error } = await supabase.auth.updateUser({
    data: { [NAME_KEY]: name.trim(), [TITLE_KEY]: title.trim() },
  });
  return { error };
}

/**
 * Saves one project's report context. Skips the call when nothing changed.
 * Passing the default context removes the entry to keep the metadata small.
 */
export async function saveProjectReportContext(
  user: User | null | undefined,
  projectId: string,
  context: ReportContextId
): Promise<{ error: Error | null }> {
  const { projectContexts } = getReportProfile(user);
  const current = projectContexts[projectId] ?? REPORT_CONTEXTS[0].id;
  if (current === context) return { error: null };
  const next = { ...projectContexts };
  if (context === REPORT_CONTEXTS[0].id) {
    delete next[projectId];
  } else {
    next[projectId] = context;
  }
  const { error } = await supabase.auth.updateUser({ data: { [CONTEXTS_KEY]: next } });
  return { error };
}
