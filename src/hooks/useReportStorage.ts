// src/hooks/useReportStorage.ts
// The reports kept on this device: one per week (or custom dates, plus project)
// and kind, in localStorage. Nothing here is synced.

import { useCallback, useRef, useState } from "react";
import { getReportClears } from "@/services/localStorageService/clearLocalData";
import type { ReportTone } from "@/utils/reportUtils";

export interface SavedReport {
  text: string;
  generatedAt: string;
  weekLabel: string;
}

const PREFIX = "ttp_report_";
const NOTES_PREFIX = `${PREFIX}notes_`;
const TONES: ReportTone[] = ["standup", "client", "retrospective", "report"];

/** Identifies one report on this page and in storage. */
export const getReportId = (reportKey: string, tone: ReportTone) => `${reportKey}_${tone}`;

function readEntry(id: string): SavedReport | null {
  try {
    const raw = localStorage.getItem(PREFIX + id);
    return raw ? (JSON.parse(raw) as SavedReport) : null;
  } catch {
    return null;
  }
}

export interface WrittenKind {
  tone: ReportTone;
  /** Empty when the report covers every project. */
  project: string;
}

/** Every report kept for a week or custom dates, given its key without a project. */
export function listWrittenKinds(datesKey: string): WrittenKind[] {
  const start = `${PREFIX}${datesKey}_`;
  const written: WrittenKind[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    // Custom dates that start on the same day have keys of their own.
    if (!key?.startsWith(start) || /^to_\d{4}-\d{2}-\d{2}_/.test(key.slice(start.length))) continue;
    const tone = TONES.find((t) => key.endsWith(`_${t}`));
    if (tone) written.push({ tone, project: key.slice(start.length, -tone.length - 1) });
  }
  return written.sort((a, b) => TONES.indexOf(a.tone) - TONES.indexOf(b.tone) || a.project.localeCompare(b.project));
}

/**
 * What a week opens on: a report that is already written, so none looks lost.
 * The kind and project shown last come first, then the same kind, then the same
 * project. With nothing written it stays on the kind and project shown last.
 */
export function getOpeningReport(datesKey: string, last: WrittenKind, weekProjects: string[]): WrittenKind {
  const isInWeek = (project: string) => !project || weekProjects.includes(project);
  const written = listWrittenKinds(datesKey).filter(({ project }) => isInWeek(project));
  const sameKind = written.filter(({ tone }) => tone === last.tone);
  return (
    sameKind.find(({ project }) => project === last.project) ??
    sameKind[0] ??
    written.find(({ project }) => project === last.project) ??
    written[0] ?? { tone: last.tone, project: isInWeek(last.project) ? last.project : "" }
  );
}

/**
 * Custom dates used to be stored under their first day only. Moves such a
 * report to the key that names both days, if it was written for these dates.
 */
export function adoptOldRangeReports(oldKey: string, newKey: string, labels: string[]): void {
  try {
    for (const tone of TONES) {
      const entry = readEntry(getReportId(oldKey, tone));
      if (!entry || !labels.includes(entry.weekLabel) || readEntry(getReportId(newKey, tone))) continue;
      localStorage.setItem(PREFIX + getReportId(newKey, tone), JSON.stringify(entry));
      localStorage.removeItem(PREFIX + getReportId(oldKey, tone));
    }
  } catch {
    // Out of room: the report stays where it was.
  }
}

/** Moves a project's reports and notes to its new name, so they still open with it. */
export function renameReportProject(from: string, to: string): void {
  try {
    const endings = ["", ...TONES.map((tone) => `_${tone}`)];
    for (const key of Object.keys(localStorage)) {
      const dates = key.match(/^ttp_report_(?:notes_)?\d{4}-\d{2}-\d{2}(?:_to_\d{4}-\d{2}-\d{2})?_/)?.[0];
      const ending = dates && endings.find((end) => key === dates + from + end);
      if (!dates || ending === undefined || localStorage.getItem(`${dates}${to}${ending}`)) continue;
      localStorage.setItem(`${dates}${to}${ending}`, localStorage.getItem(key) ?? "");
      localStorage.removeItem(key);
    }
  } catch {
    // Out of room: the report stays where it was.
  }
}

export interface ReportStorage {
  get: (id: string) => SavedReport | null;
  /** Kept in memory when the device is out of room; `isStored` is then false. */
  put: (id: string, report: SavedReport) => void;
  remove: (id: string) => void;
  isStored: (id: string) => boolean;
}

export function useReportStorage(): ReportStorage {
  // Reads always go through here, so a save is visible right away, also to a
  // callback made before it.
  const unstoredRef = useRef(new Map<string, SavedReport>());
  const [openedAtClears] = useState(getReportClears);
  const [, setVersion] = useState(0);
  const changed = () => setVersion((version) => version + 1);

  const get = useCallback((id: string) => unstoredRef.current.get(id) ?? readEntry(id), []);
  const put = useCallback((id: string, report: SavedReport) => {
    // Signed out since this page opened: reports don't outlive that.
    if (getReportClears() !== openedAtClears) return;
    try {
      localStorage.setItem(PREFIX + id, JSON.stringify(report));
      unstoredRef.current.delete(id);
    } catch {
      unstoredRef.current.set(id, report);
    }
    changed();
  }, [openedAtClears]);
  const remove = useCallback((id: string) => {
    localStorage.removeItem(PREFIX + id);
    unstoredRef.current.delete(id);
    changed();
  }, []);
  const isStored = useCallback((id: string) => !unstoredRef.current.has(id), []);

  return { get, put, remove, isStored };
}

function readNotes(reportKey: string): string {
  try {
    return localStorage.getItem(NOTES_PREFIX + reportKey) ?? "";
  } catch {
    return "";
  }
}

/** The notes for a week, kept on this device. Every kind of report uses the same ones. */
export function useReportNotes(reportKey: string): [string, (value: string) => void] {
  const [notes, setNotes] = useState(() => ({ reportKey, value: readNotes(reportKey) }));
  const current = notes.reportKey === reportKey ? notes : { reportKey, value: readNotes(reportKey) };
  if (current !== notes) setNotes(current);

  const change = useCallback(
    (value: string) => {
      setNotes({ reportKey, value });
      try {
        if (value.trim()) localStorage.setItem(NOTES_PREFIX + reportKey, value);
        else localStorage.removeItem(NOTES_PREFIX + reportKey);
      } catch {
        // Out of room: the notes still work until the page is closed.
      }
    },
    [reportKey]
  );
  return [current.value, change];
}
