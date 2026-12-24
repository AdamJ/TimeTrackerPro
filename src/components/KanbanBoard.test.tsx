import { describe, it, expect, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { KanbanBoard } from "@/components/KanbanBoard";
import type { PlannedTask } from "@/contexts/TimeTrackingContext";

let plannedTasks: PlannedTask[] = [];
let loading = false;
const categories = [{ id: "design", name: "Design", color: "#000" }];
const projects = [
  { id: "p-acme", name: "Acme", client: "Acme Co" },
  { id: "p-other", name: "Other", client: "Other Co" },
];
const clients = [
  { id: "c-acme", name: "Acme Co", archived: false, createdAt: "" },
  { id: "c-old", name: "Old Co", archived: true, createdAt: "" },
];
const updatePlannedTasks = vi.fn(() => []);
const initiatives = [
  { id: "i-launch", projectId: "p-acme", name: "Launch" },
  { id: "i-other", projectId: "p-other", name: "Other work" },
];

vi.mock("@/hooks/useTimeTracking", () => ({
  useTimeTracking: () => ({
    plannedTasks,
    categories,
    clients,
    updatePlannedTasks,
    initiatives,
    projects,
    loading,
    tasks: [],
    currentTask: null,
    movePlannedTask: vi.fn(),
    isDayStarted: false,
    isDayStale: false,
  }),
}));
let isMobile = true;
vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => isMobile }));
vi.mock("@/components/KanbanColumn", () => ({
  KanbanColumn: ({
    title,
    tasks,
    emptyMessage,
    hiddenCount = 0,
    onShowAll,
    groups,
    hiddenBadges = [],
  }: {
    title: string;
    tasks: PlannedTask[];
    emptyMessage: string;
    hiddenCount?: number;
    onShowAll?: () => void;
    groups?: { key: string; label: string; tasks: PlannedTask[] }[];
    hiddenBadges?: string[];
  }) => (
    <section aria-label={title} data-hidden-badges={hiddenBadges.join(",")}>
      {groups
        ? groups.map((g) => <h3 key={g.key}>{g.label}: {g.tasks.map((t) => t.title).join(", ")}</h3>)
        : tasks.length === 0
          ? emptyMessage
          : tasks.map((t) => <p key={t.id}>{t.title}</p>)}
      {hiddenCount > 0 && (
        <button onClick={onShowAll}>{hiddenCount} older hidden, show all</button>
      )}
    </section>
  ),
}));

const STORAGE_KEY = "timetracker_task_board_view";

const makeTask = (overrides: Partial<PlannedTask>): PlannedTask => ({
  id: "t1",
  title: "Task",
  status: "todo",
  priority: 0,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
  timeEntries: [],
  timeSpent: 0,
  ...overrides,
}) as PlannedTask;

// The filters and display options sit behind buttons on the bar.
const openPanel = (name: RegExp) => fireEvent.click(screen.getByRole("button", { name }));
const openFilters = () => openPanel(/^Filter/);
const filterField = (label: string) =>
  within(screen.getByRole("dialog", { name: "Filter tasks" })).getByLabelText(label);

const savedFilters = () => JSON.parse(localStorage.getItem(STORAGE_KEY)!).filters;

describe("KanbanBoard", () => {
  beforeEach(() => {
    localStorage.clear();
    loading = false;
    isMobile = true;
    plannedTasks = [];
  });

  describe("table view", () => {
    const setup = async (mobile: boolean) => {
      isMobile = mobile;
      plannedTasks = [
        makeTask({ id: "a", title: "Alpha", client: "Old Co", project: "Acme" }),
        makeTask({ id: "b", title: "Beta", client: "Old Co", status: "blocked" }),
        makeTask({ id: "c", title: "Gamma", client: "Acme Co" }),
        makeTask({ id: "d", title: "Shipped long ago", client: "Old Co", status: "done", updatedAt: "2020-01-01T00:00:00.000Z" }),
      ];
      const user = userEvent.setup();
      render(<KanbanBoard />);
      await user.click(screen.getByRole("button", { name: "Table" }));
      return user;
    };

    it("lists every status in one table, marks archived clients, and remembers the view", async () => {
      await setup(false);
      const table = screen.getByRole("table", { name: "Tasks" });
      expect(within(table).getByRole("row", { name: /Alpha.*To Do.*Acme.*Old Co \(archived\)/ })).toBeInTheDocument();
      expect(within(table).getByRole("row", { name: /Beta.*Blocked/ })).toBeInTheDocument();
      expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!).viewMode).toBe("table");
      expect(screen.queryByRole("button", { name: "Display" })).not.toBeInTheDocument();
      openPanel(/^Sort$/);
      expect(screen.getByLabelText("Sort by")).toBeInTheDocument();
      expect(screen.queryByLabelText("Group by")).not.toBeInTheDocument();
    });

    it("keeps old Done tasks out until they are shown", async () => {
      const user = await setup(false);
      expect(screen.queryByText("Shipped long ago")).not.toBeInTheDocument();
      await user.click(screen.getByRole("button", { name: "Show 1 hidden done task" }));
      expect(screen.getByText("Shipped long ago")).toBeInTheDocument();
    });

    it.each([["desktop", false], ["mobile", true]])("selects one or all listed tasks (%s)", async (_, mobile) => {
      const user = await setup(mobile);
      expect(screen.queryByRole("button", { name: /^Edit \d+ tasks?$/ })).not.toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Clear" })).not.toBeInTheDocument();

      await user.click(screen.getByRole("checkbox", { name: "Select Alpha" }));
      const all = screen.getByRole("checkbox", { name: "Select all listed tasks" });
      expect(screen.getByText("1 of 3 selected")).toBeInTheDocument();
      expect(all).toHaveAttribute("aria-checked", "mixed");
      expect(screen.getByRole("button", { name: /^Edit \d+ tasks?$/ })).toBeInTheDocument();

      await user.click(all);
      expect(screen.getByText("3 of 3 selected")).toBeInTheDocument();
      await user.click(screen.getByRole("button", { name: "Clear" }));
      expect(screen.getByText("3 tasks")).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: /^Edit \d+ tasks?$/ })).not.toBeInTheDocument();
      await waitFor(() => expect(all).toHaveFocus());
    });

    it("drops tasks hidden by a filter from the bulk edit", async () => {
      const user = await setup(true);
      await user.click(screen.getByRole("checkbox", { name: "Select all listed tasks" }));
      openFilters();
      await user.selectOptions(filterField("Client"), "Old Co");
      expect(screen.getByText("2 of 2 selected")).toBeInTheDocument();
      await user.click(screen.getByRole("button", { name: /^Edit \d+ tasks?$/ }));
      const dialog = screen.getByRole("dialog", { name: "Edit 2 tasks" });
      await user.selectOptions(within(dialog).getByLabelText("Client"), "Acme Co");
      await user.click(within(dialog).getByRole("button", { name: "Update 2 tasks" }));
      expect(updatePlannedTasks).toHaveBeenCalledWith([
        { id: "a", updates: { client: "Acme Co" } },
        { id: "b", updates: { client: "Acme Co" } },
      ]);
      expect(screen.getByText("2 tasks")).toBeInTheDocument();
    });
  });

  describe("filter bar", () => {
    beforeEach(() => {
      plannedTasks = [
        makeTask({ id: "a", title: "Alpha", project: "Acme", client: "Old Co" }),
        makeTask({ id: "b", title: "Beta", project: "Acme", client: "Acme Co" }),
      ];
    });

    it("counts active filters on the Filter button, and shows no count without any", async () => {
      const user = userEvent.setup();
      render(<KanbanBoard />);
      expect(screen.getByRole("button", { name: "Filter" })).toBeInTheDocument();
      openFilters();
      await user.selectOptions(filterField("Client"), "Old Co");
      await user.selectOptions(filterField("Completed tasks"), "all");
      expect(screen.getByRole("button", { name: "Filter 2 active" })).toBeInTheDocument();

      await user.click(screen.getByRole("button", { name: "Clear all" }));
      expect(screen.getByRole("button", { name: "Filter" })).toBeInTheDocument();
      expect(filterField("Completed tasks")).toHaveValue("30d");
      expect(savedFilters().client).toBe("all");
    });

    it("removes one filter from its chip and keeps focus on the bar", async () => {
      const user = userEvent.setup();
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ filters: { project: "Acme", client: "Old Co" } }));
      render(<KanbanBoard />);
      await user.click(screen.getByRole("button", { name: "Remove filter Client: Old Co (archived)" }));
      expect(savedFilters()).toMatchObject({ project: "Acme", client: "all" });
      expect(screen.getByRole("button", { name: "Filter 1 active" })).toHaveFocus();
    });
  });

  it("labels category filter options by category name, not id", () => {
    plannedTasks = [makeTask({ category: "design" })];
    render(<KanbanBoard />);
    openFilters();
    const select = filterField("Category");
    const option = Array.from(select.querySelectorAll("option")).find((o) => o.value === "design");
    expect(option).toHaveTextContent("Design");
  });

  it("filters by initiative, with Unlinked for loose and dangling links, narrowed by project", async () => {
    const user = userEvent.setup();
    plannedTasks = [
      makeTask({ id: "a", title: "Linked", project: "Acme", initiativeId: "i-launch" }),
      makeTask({ id: "b", title: "Loose", project: "Acme" }),
      makeTask({ id: "c", title: "Dangling", project: "Acme", initiativeId: "deleted" }),
      makeTask({ id: "d", title: "Elsewhere", project: "Other", initiativeId: "i-other" }),
    ];
    render(<KanbanBoard />);
    openFilters();
    const select = filterField("Initiative");
    const labels = () => Array.from(select.querySelectorAll("option")).map((o) => o.textContent);
    expect(labels()).toEqual(["All initiatives", "Unlinked", "Launch", "Other work"]);

    await user.selectOptions(select, "unlinked");
    expect(screen.getByText("Loose")).toBeInTheDocument();
    expect(screen.getByText("Dangling")).toBeInTheDocument();
    expect(screen.queryByText("Linked")).not.toBeInTheDocument();

    await user.selectOptions(select, "i-launch");
    expect(screen.getByText("Linked")).toBeInTheDocument();
    expect(screen.queryByText("Loose")).not.toBeInTheDocument();

    await user.selectOptions(filterField("Project"), "Other");
    expect(labels()).toEqual(["All initiatives", "Other work"]);
    await waitFor(() => expect(savedFilters().initiative).toBe("all"));
  });

  it("groups each column by initiative, by name, with unlinked tasks last", async () => {
    const user = userEvent.setup();
    plannedTasks = [
      makeTask({ id: "a", title: "Loose", project: "Acme" }),
      makeTask({ id: "b", title: "Other task", project: "Other", initiativeId: "i-other" }),
      makeTask({ id: "c", title: "Launch task", project: "Acme", initiativeId: "i-launch" }),
      makeTask({ id: "d", title: "Dangling", project: "Acme", initiativeId: "deleted" }),
    ];
    render(<KanbanBoard />);
    openPanel(/^Display/);
    await user.selectOptions(screen.getByLabelText("Group by"), "initiative");
    const todo = screen.getByRole("region", { name: "To Do" });
    expect(within(todo).getAllByRole("heading").map((h) => h.textContent)).toEqual([
      "Launch: Launch task",
      "Other work: Other task",
      "No initiative: Loose, Dangling",
    ]);
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!).groupBy).toBe("initiative");
  });

  it("chooses the card badges from the Display menu, on the board only", async () => {
    const user = userEvent.setup();
    isMobile = false;
    render(<KanbanBoard />);
    await user.click(screen.getByRole("button", { name: "Display" }));
    const group = screen.getByRole("group", { name: "Show on cards" });
    expect(within(group).getAllByRole("checkbox", { checked: true })).toHaveLength(5);
    await user.click(within(group).getByLabelText("Client"));
    expect(within(group).getByRole("checkbox", { name: "Client" })).not.toBeChecked();
    await user.keyboard("{Escape}");
    for (const name of ["To Do", "In Progress", "Blocked", "Done"]) {
      expect(screen.getByRole("region", { name })).toHaveAttribute("data-hidden-badges", "client");
    }

    await user.click(screen.getByRole("button", { name: "Table" }));
    await user.click(screen.getByRole("button", { name: "Sort" }));
    expect(screen.queryByRole("group", { name: "Show on cards" })).not.toBeInTheDocument();
  });

  it("resets a saved filter that no longer matches any task", async () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ sortBy: "oldest", filters: { project: "Gone", client: "all", category: "all" } }),
    );
    plannedTasks = [makeTask({ title: "Visible", project: "Acme" })];
    render(<KanbanBoard />);
    await waitFor(() => expect(savedFilters().project).toBe("all"));
    expect(screen.getByText("Visible")).toBeInTheDocument();
  });

  it("keeps saved filters while data is still loading", () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ sortBy: "oldest", filters: { project: "Acme", client: "all", category: "all" } }),
    );
    loading = true;
    render(<KanbanBoard />);
    expect(savedFilters().project).toBe("Acme");
  });

  it("explains when filters hide every task", () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ sortBy: "oldest", filters: { project: "Acme", client: "Globex", category: "all" } }),
    );
    plannedTasks = [
      makeTask({ id: "a", project: "Acme", client: "Initech" }),
      makeTask({ id: "b", project: "Other", client: "Globex" }),
    ];
    isMobile = false;
    render(<KanbanBoard />);
    expect(screen.getByText("No tasks match the current filters.")).toBeInTheDocument();
    expect(screen.getByText("Showing 0 of 2 tasks")).toBeInTheDocument();
    expect(screen.getAllByText("No matching tasks")).toHaveLength(4);
  });

  describe("one column at a time on mobile", () => {
    beforeEach(() => {
      plannedTasks = [
        makeTask({ id: "a", title: "Todo task", status: "todo" }),
        makeTask({ id: "b", title: "Doing task", status: "in_progress" }),
        makeTask({ id: "c", title: "Doing too", status: "in_progress" }),
      ];
    });

    it("shows only the To Do column first, with a count on every status tab", () => {
      render(<KanbanBoard />);
      expect(screen.getByText("Todo task")).toBeInTheDocument();
      expect(screen.queryByText("Doing task")).not.toBeInTheDocument();
      expect(screen.getAllByRole("tab")).toHaveLength(4);
      expect(screen.getByRole("tab", { name: /In Progress\s*2/ })).toBeInTheDocument();
    });

    it("switches columns when a status tab is selected", async () => {
      const user = userEvent.setup();
      render(<KanbanBoard />);
      await user.click(screen.getByRole("tab", { name: /In Progress/ }));
      expect(screen.getByText("Doing task")).toBeInTheDocument();
      expect(screen.queryByText("Todo task")).not.toBeInTheDocument();
    });

    it("opens on the last status tab the user picked", async () => {
      const user = userEvent.setup();
      const first = render(<KanbanBoard />);
      await user.click(screen.getByRole("tab", { name: /In Progress/ }));
      first.unmount();
      render(<KanbanBoard />);
      expect(screen.getByRole("tab", { name: /In Progress/ })).toHaveAttribute("aria-selected", "true");
      expect(screen.getByText("Doing task")).toBeInTheDocument();
    });

    const swipe = (from: number, to: number, dy = 0) => {
      const panel = screen.getByRole("tabpanel");
      fireEvent.touchStart(panel, { touches: [{ clientX: from, clientY: 200 }] });
      fireEvent.touchEnd(panel, { changedTouches: [{ clientX: to, clientY: 200 + dy }] });
    };

    it("swipes left to the next tab and right to the previous one", () => {
      render(<KanbanBoard />);
      swipe(300, 150);
      expect(screen.getByRole("tab", { name: /In Progress/ })).toHaveAttribute("aria-selected", "true");
      swipe(150, 300);
      expect(screen.getByRole("tab", { name: /To Do/ })).toHaveAttribute("aria-selected", "true");
    });

    it("stops at the first and last tabs instead of wrapping", () => {
      render(<KanbanBoard />);
      swipe(150, 300);
      expect(screen.getByRole("tab", { name: /To Do/ })).toHaveAttribute("aria-selected", "true");
      for (let i = 0; i < 5; i++) swipe(300, 150);
      expect(screen.getByRole("tab", { name: /Done/ })).toHaveAttribute("aria-selected", "true");
    });

    it("ignores short, mostly vertical, and screen-edge gestures", () => {
      render(<KanbanBoard />);
      swipe(300, 270);
      swipe(300, 200, 120);
      swipe(10, -150);
      expect(screen.getByRole("tab", { name: /To Do/ })).toHaveAttribute("aria-selected", "true");
    });

    it("slides the new column in from the direction of travel, not on first load", async () => {
      const user = userEvent.setup();
      render(<KanbanBoard />);
      expect(screen.getByRole("tabpanel")).not.toHaveClass("animate-in");
      await user.click(screen.getByRole("tab", { name: /Blocked/ }));
      expect(screen.getByRole("tabpanel")).toHaveClass("animate-in", "slide-in-from-right-8");
      await user.click(screen.getByRole("tab", { name: /In Progress/ }));
      expect(screen.getByRole("tabpanel")).toHaveClass("animate-in", "slide-in-from-left-8");
      expect(screen.getByRole("tabpanel")).toHaveClass("motion-reduce:animate-none");
    });

    it("shows every column at once on wider screens", () => {
      isMobile = false;
      render(<KanbanBoard />);
      expect(screen.queryByRole("tab")).not.toBeInTheDocument();
      expect(screen.getByText("Todo task")).toBeInTheDocument();
      expect(screen.getByText("Doing task")).toBeInTheDocument();
    });
  });
  describe("completed tasks", () => {
    const daysAgo = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString();

    beforeEach(() => {
      isMobile = false;
      plannedTasks = [
        makeTask({ id: "a", title: "Open task", status: "todo", updatedAt: daysAgo(90) }),
        makeTask({ id: "b", title: "Done today", status: "done", updatedAt: daysAgo(0) }),
        makeTask({ id: "c", title: "Done 10 days ago", status: "done", updatedAt: daysAgo(10) }),
        makeTask({ id: "d", title: "Done 60 days ago", status: "done", updatedAt: daysAgo(60) }),
      ];
    });

    const saveDoneRange = (doneRange: string) =>
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ doneRange }));

    const doneColumn = () => within(screen.getByRole("region", { name: "Done" }));

    it("hides done tasks older than 30 days by default but never touches other columns", () => {
      render(<KanbanBoard />);
      expect(screen.getByText("Open task")).toBeInTheDocument();
      expect(screen.getByText("Done today")).toBeInTheDocument();
      expect(screen.getByText("Done 10 days ago")).toBeInTheDocument();
      expect(screen.queryByText("Done 60 days ago")).not.toBeInTheDocument();
    });

    it("tells the Done column how many older tasks are hidden and can reveal them", async () => {
      const user = userEvent.setup();
      render(<KanbanBoard />);
      await user.click(doneColumn().getByRole("button", { name: "1 older hidden, show all" }));
      expect(screen.getByText("Done 60 days ago")).toBeInTheDocument();
      expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!).doneRange).toBe("all");
    });

    it("changes the range from the control", async () => {
      isMobile = true;
      const user = userEvent.setup();
      render(<KanbanBoard />);
      openFilters();
      await user.selectOptions(filterField("Completed tasks"), "hide");
      expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!).doneRange).toBe("hide");
      expect(screen.getByRole("tab", { name: /Done\s*0/ })).toBeInTheDocument();
    });

    it("limits to the last 7 days", () => {
      saveDoneRange("7d");
      render(<KanbanBoard />);
      expect(screen.getByText("Done today")).toBeInTheDocument();
      expect(screen.queryByText("Done 10 days ago")).not.toBeInTheDocument();
      expect(doneColumn().getByText("2 older hidden, show all")).toBeInTheDocument();
    });

    it("hides every completed task", () => {
      saveDoneRange("hide");
      render(<KanbanBoard />);
      expect(screen.queryByText("Done today")).not.toBeInTheDocument();
      expect(screen.getByText("Open task")).toBeInTheDocument();
      expect(doneColumn().getByText("3 older hidden, show all")).toBeInTheDocument();
    });

    it("shows everything when set to all", () => {
      saveDoneRange("all");
      render(<KanbanBoard />);
      expect(screen.getByText("Done 60 days ago")).toBeInTheDocument();
      expect(screen.queryByText(/older hidden/)).not.toBeInTheDocument();
    });

    it("does not report a filtered-out board when only done tasks are hidden", () => {
      plannedTasks = [makeTask({ id: "d", status: "done", updatedAt: daysAgo(60) })];
      render(<KanbanBoard />);
      expect(screen.queryByText("No tasks match the current filters.")).not.toBeInTheDocument();
    });

    it("counts only visible done tasks on the mobile Done tab", () => {
      isMobile = true;
      render(<KanbanBoard />);
      expect(screen.getByRole("tab", { name: /Done\s*2/ })).toBeInTheDocument();
    });

    it("treats a done task with an unparseable date as recent rather than losing it", () => {
      plannedTasks = [makeTask({ id: "x", title: "Odd date", status: "done", updatedAt: "not-a-date" })];
      render(<KanbanBoard />);
      expect(screen.getByText("Odd date")).toBeInTheDocument();
    });
  });
});
