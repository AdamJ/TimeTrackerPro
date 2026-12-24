import { describe, expect, it } from "vitest";
import type { DayRecord, Project } from "@/contexts/TimeTrackingContext";
import {
  applyTaskDraft,
  buildDayUpdate,
  createDayDraft,
  createTaskDraft,
  DELETED_PROJECT,
  getChangeCount,
  getDayChanges,
  getDraftErrors,
  getTaskChanges,
  hasErrors,
  NONE,
  type DayDraft,
  type TaskDraft,
} from "@/utils/archiveDraft";

const HOUR = 3_600_000;
const projects: Project[] = [
  { id: "p1", name: "Project A", client: "Client X" },
  { id: "p2", name: "Project B", client: "Client Y" },
];
const categories = [{ id: "c1", name: "Design", color: "#00f" }];

const at = (day: number, hours: number, minutes = 0) => new Date(2026, 5, day, hours, minutes);

// The day and its last task end off the quarter hour by different amounts.
const day: DayRecord = {
  id: "day-1",
  date: "Mon Jun 15 2026",
  totalDuration: 5 * HOUR,
  startTime: at(15, 9),
  endTime: at(15, 17, 44),
  notes: "Old",
  tasks: [
    {
      id: "t1",
      title: "One",
      description: "First",
      startTime: at(15, 9, 7),
      endTime: at(15, 12),
      duration: 3 * HOUR,
      category: "c1",
      project: "Project A",
      client: "Renamed client",
    },
    { id: "t2", title: "Two", startTime: at(15, 13), endTime: at(15, 17, 52), duration: 2 * HOUR, project: "Gone" },
  ],
};

const editTask = (draft: DayDraft, id: string, changes: Partial<TaskDraft>): DayDraft => ({
  ...draft,
  tasks: draft.tasks.map((task) => (task.id === id ? { ...task, ...changes } : task)),
});
const update = (draft: DayDraft, source = day) => buildDayUpdate(source, draft, projects);
const count = (draft: DayDraft) => getChangeCount(day, draft, projects, categories);

describe("archiveDraft", () => {
  const draft = createDayDraft(day, projects);

  it("starts with no changes and no errors", () => {
    expect(count(draft)).toBe(0);
    expect(hasErrors(getDraftErrors(day, draft, projects))).toBe(false);
    expect(draft.tasks[1].project).toBe(DELETED_PROJECT);
  });

  it("counts each changed field, and an added or removed task as one", () => {
    let next: DayDraft = { ...draft, notes: "New" };
    next = editTask(next, "t1", { title: "Uno", end: "12:30" });
    expect(count(next)).toBe(3);
    next = editTask(next, "t1", { removed: true });
    expect(count(next)).toBe(2);
    expect(count({ ...next, tasks: [...next.tasks, createTaskDraft(next)] })).toBe(3);
  });

  it("says what each field was", () => {
    const next = editTask(draft, "t1", { end: "12:30", project: "p2", category: NONE });
    expect(getTaskChanges(day.tasks[0], next.tasks[0], projects, categories).map((c) => c.text)).toEqual([
      "Project changed from Project A",
      "Category changed from Design",
      "End time changed from 12:00 PM",
    ]);
    expect(getDayChanges(day, { ...draft, start: "08:00", notes: "" }).map((c) => c.text)).toEqual([
      "Start time changed from 9:00 AM",
      "Notes changed",
    ]);
  });

  it("leaves whatever wasn't changed exactly as saved", () => {
    const saved = update(editTask(draft, "t1", { title: " Uno " }));
    expect(saved.tasks?.[0]).toEqual({ ...day.tasks[0], title: "Uno" });
    // A project deleted since keeps its name on the task.
    expect(saved.tasks?.[1].project).toBe("Gone");
  });

  it("rounds the last task's end like the day's, without changing its duration", () => {
    const saved = update({ ...draft, notes: "New" });
    expect(saved.endTime).toEqual(at(15, 17, 45));
    expect(saved.tasks?.[1].endTime).toEqual(at(15, 17, 45));
    expect(saved.tasks?.[1].duration).toBe(2 * HOUR);
    expect(saved.totalDuration).toBe(5 * HOUR);
  });

  it("recomputes a task's time from its fields when either time changes", () => {
    const task = applyTaskDraft(day, { ...draft.tasks[0], end: "12:30" }, projects);
    expect(task.startTime).toEqual(at(15, 9));
    expect(task.duration).toBe(3.5 * HOUR);
  });

  it("takes the client from a newly picked project", () => {
    expect(applyTaskDraft(day, { ...draft.tasks[0], project: "p2" }, projects)).toMatchObject({
      project: "Project B",
      client: "Client Y",
    });
    const none = applyTaskDraft(day, { ...draft.tasks[0], project: NONE }, projects);
    expect(none.project).toBeUndefined();
    expect(none.client).toBeUndefined();
  });

  it("sends cleared notes as an empty string so storage clears them", () => {
    expect(update({ ...draft, notes: "" }).notes).toBe("");
  });

  it("leaves out removed tasks and adds new ones", () => {
    const added = { ...createTaskDraft(draft), title: "Three", start: "12:00", end: "13:00" };
    const saved = update({ ...draft, tasks: [{ ...draft.tasks[0], removed: true }, draft.tasks[1], added] });
    expect(saved.tasks?.map((t) => t.title)).toEqual(["Two", "Three"]);
    expect(saved.tasks?.[1]).toMatchObject({ startTime: at(15, 12), endTime: at(15, 13), duration: HOUR });
    expect(saved.totalDuration).toBe(3 * HOUR);
  });

  it("starts a new task where the last one ended", () => {
    const next = editTask(draft, "t2", { end: "16:00" });
    expect(createTaskDraft(next)).toMatchObject({ start: "16:00", end: "17:45", title: "" });
  });

  it("moves the day and every task to a new date", () => {
    const saved = update({ ...draft, date: "2026-06-20" });
    expect(saved.date).toBe(at(20, 9).toDateString());
    expect(saved.startTime).toEqual(at(20, 9));
    expect(saved.tasks?.[0].startTime).toEqual(at(20, 9, 7));
    expect(saved.tasks?.[1].endTime).toEqual(at(20, 17, 45));
  });

  describe("errors", () => {
    it("needs a date and a title", () => {
      const errors = getDraftErrors(day, { ...editTask(draft, "t1", { title: "  " }), date: "" }, projects);
      expect(errors.date).toBe("Enter a date.");
      expect(errors.tasks.t1.title).toBe("Enter a title.");
    });

    it("rejects an end before its start, and allows equal times", () => {
      const wrong = getDraftErrors(day, { ...editTask(draft, "t1", { end: "08:00" }), end: "08:00" }, projects);
      expect(wrong.end).toBe("End time must be after start time.");
      expect(wrong.tasks.t1.end).toBe("End time must be after start time.");
      expect(hasErrors(getDraftErrors(day, editTask(draft, "t1", { end: "09:00" }), projects))).toBe(false);
    });

    it("ignores a removed task", () => {
      const next = editTask(draft, "t1", { title: "", removed: true });
      expect(hasErrors(getDraftErrors(day, next, projects))).toBe(false);
    });
  });

  describe("work past midnight", () => {
    const late: DayRecord = {
      ...day,
      startTime: at(15, 20),
      endTime: at(16, 1),
      tasks: [{ id: "t1", title: "Night", startTime: at(15, 22), endTime: at(16, 1), duration: 3 * HOUR }],
    };
    const lateDraft = createDayDraft(late, projects);

    it("keeps the next day's end when something else changes", () => {
      expect(hasErrors(getDraftErrors(late, lateDraft, projects))).toBe(false);
      const saved = update({ ...editTask(lateDraft, "t1", { title: "Late" }), date: "2026-06-14" }, late);
      expect(saved.endTime).toEqual(at(15, 1));
      expect(saved.tasks?.[0]).toMatchObject({ startTime: at(14, 22), endTime: at(15, 1), duration: 3 * HOUR });
    });

    it("works out changed times on the right dates", () => {
      const change = (changes: Partial<TaskDraft>) =>
        applyTaskDraft(late, { ...lateDraft.tasks[0], ...changes }, projects);
      expect(change({ start: "21:00" }).duration).toBe(4 * HOUR);
      expect(change({ end: "23:00" })).toMatchObject({ endTime: at(15, 23), duration: HOUR });
    });

    it("puts a new task after midnight on the next date", () => {
      const task = { ...createTaskDraft(lateDraft), title: "New", start: "00:15", end: "00:45" };
      expect(applyTaskDraft(late, task, projects)).toMatchObject({ startTime: at(16, 0, 15), endTime: at(16, 0, 45) });
    });

    it("accepts an end that rounds up to midnight", () => {
      const evening = { ...late, endTime: at(15, 23, 55) };
      expect(getDraftErrors(evening, createDayDraft(evening, projects), projects).end).toBeUndefined();
    });
  });
});
