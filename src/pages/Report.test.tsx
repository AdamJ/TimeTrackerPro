import { MemoryRouter } from "react-router-dom";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TooltipProvider } from "@/components/ui/tooltip";
import { PageTitleProvider } from "@/contexts/PageTitleContext";
import type { DayRecord } from "@/contexts/TimeTrackingContext";
import Report from "@/pages/Report";

const HOUR = 3_600_000;
const makeDay = (month: number, date: number, project: string, hours: number): DayRecord => {
  const startTime = new Date(2026, month - 1, date, 9);
  const endTime = new Date(startTime.getTime() + hours * HOUR);
  const id = `${month}-${date}`;
  return {
    id,
    date: startTime.toDateString(),
    totalDuration: hours * HOUR,
    startTime,
    endTime,
    tasks: [{ id: `${id}-t`, title: `Task ${id}`, startTime, endTime, duration: hours * HOUR, project }],
  };
};

const context = vi.hoisted(() => ({ value: {} as Record<string, unknown> }));
vi.mock("@/hooks/useTimeTracking", () => ({ useTimeTracking: () => context.value }));
const auth = vi.hoisted(() => ({ value: {} as Record<string, unknown> }));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => auth.value }));
const invoke = vi.hoisted(() => vi.fn());
vi.mock("@/lib/supabase", () => ({ supabase: { functions: { invoke } } }));
const mockToast = vi.hoisted(() => vi.fn());
vi.mock("@/hooks/use-toast", () => ({ toast: mockToast, useToast: () => ({ toast: mockToast }) }));

const reply = (text: string) => ({ data: { candidates: [{ content: { parts: [{ text }] } }] }, error: null });
const lastPrompt = () => invoke.mock.lastCall?.[1].body.contents[0].parts[0].text as string;
const page = () =>
  render(
    <MemoryRouter>
      <TooltipProvider>
        <PageTitleProvider>
          <Report />
        </PageTitleProvider>
      </TooltipProvider>
    </MemoryRouter>
  );
const store = (id: string, text: string) =>
  localStorage.setItem(
    `ttp_report_${id}`,
    JSON.stringify({ text, weekLabel: "Dec 13 – Dec 19, 2026", generatedAt: "2026-12-20T12:00:00.000Z" })
  );
const weekName = () => screen.getByRole("heading", { level: 2, name: /Choose another week/ });
const tab = (name: string | RegExp) => screen.getByRole("tab", { name });
const press = (name: string | RegExp) => userEvent.click(screen.getByRole("button", { name }));
const showDates = async (from: string, to: string) => {
  await press(/Choose another week/);
  await press("Custom dates");
  fireEvent.change(screen.getByLabelText("First day"), { target: { value: from } });
  fireEvent.change(screen.getByLabelText("Last day"), { target: { value: to } });
  await press("Show dates");
};

// jsdom has no pointer capture or scrolling, which the Radix select uses.
Element.prototype.hasPointerCapture ??= () => false;
Element.prototype.scrollIntoView ??= () => undefined;

describe("Weekly report page", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"], now: new Date(2026, 11, 24, 12) });
    vi.clearAllMocks();
    localStorage.clear();
    context.value = {
      loading: false,
      archivedDays: [
        makeDay(12, 22, "Storefront", 7),
        makeDay(12, 15, "Storefront", 6),
        makeDay(12, 16, "Co-op", 2),
        makeDay(12, 8, "Storefront", 5),
      ],
      todoItems: [],
      projects: [],
      plannedTasks: [],
      initiatives: [],
      categories: [],
      clients: [],
    };
    auth.value = { user: { email: "sam@example.com", user_metadata: {} }, isAuthenticated: true, loading: false };
  });
  afterEach(() => vi.useRealTimers());

  it("opens on last week, with its hours and what goes in the report", () => {
    page();
    expect(weekName()).toHaveTextContent("Dec 13 to 19");
    expect(screen.getByText("8h", { selector: "strong" }).parentElement).toHaveTextContent("8h on 2 projects");
    expect(tab("Team update")).toHaveAttribute("aria-selected", "true");
    const work = screen.getAllByRole("listitem").filter((item) => item.closest("[data-slot='report-work']"));
    expect(work.map((item) => item.textContent)).toEqual([
      expect.stringMatching(/^Storefront.*6h/),
      expect.stringMatching(/^Co-op.*2h/),
    ]);
  });

  it("goes back a week on the first press of Previous", async () => {
    page();
    await press("Previous week, Dec 6 to 12");
    expect(weekName()).toHaveTextContent("Dec 6 to 12");
    expect(screen.getByRole("button", { name: "No previous week" })).toHaveAttribute("aria-disabled", "true");
    await press("Next week, Dec 13 to 19");
    await press("Next week, Dec 20 to 26");
    expect(weekName()).toHaveTextContent("Dec 20 to 26");
  });

  it("lists only whole weeks until older days are loaded, and loads them for older custom dates", async () => {
    const loadFullArchive = vi.fn().mockResolvedValue([]);
    // December 8 is loaded, but its week starts before the loaded days do.
    Object.assign(context.value, { archiveSince: new Date(2026, 11, 7), loadFullArchive });
    page();
    expect(screen.getByRole("button", { name: "No previous week" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Load older days" })).toBeInTheDocument();
    await showDates("2026-12-15", "2026-12-16");
    expect(loadFullArchive).not.toHaveBeenCalled();
    await showDates("2026-12-06", "2026-12-08");
    expect(loadFullArchive).toHaveBeenCalledOnce();
    await waitFor(() => expect(weekName()).toHaveTextContent("Dec 6 to 8"));
  });

  it("lists the weeks with their hours and written reports", async () => {
    store("2026-12-06_report", "Text");
    page();
    await press(/Choose another week/);
    const weeks = within(screen.getByRole("dialog", { name: "Choose a week" })).getAllByRole("listitem");
    expect(weeks.map((week) => week.textContent)).toEqual([
      "This week Dec 20 to 26 7h",
      "Last week Dec 13 to 19 8h",
      "Dec 6 to 12 5hWritten: Full report",
    ]);
    await userEvent.click(within(weeks[2]).getByRole("button"));
    expect(weekName()).toHaveTextContent("Dec 6 to 12");
    expect(tab("Full report, written")).toBeInTheDocument();
  });

  it("shows custom dates as picked, and asks for missing or reversed ones", async () => {
    page();
    await showDates("2026-12-16", "2026-12-15");
    expect(screen.getByRole("alert")).toHaveTextContent("The last day is before the first.");
    expect(screen.getByLabelText("Last day")).toHaveFocus();
    fireEvent.change(screen.getByLabelText("Last day"), { target: { value: "2026-12-17" } });
    await press("Show dates");
    expect(weekName()).toHaveTextContent("Dec 16 to 17");
    expect(screen.queryByText(/^Storefront/)).not.toBeInTheDocument();
  });

  it("says when the dates have no tracked time", async () => {
    page();
    await showDates("2026-11-02", "2026-11-06");
    expect(screen.getByText("No tracked time from Nov 2 to 6")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add past day" })).toBeInTheDocument();
    expect(screen.queryByRole("tab")).not.toBeInTheDocument();
  });

  it("writes a report with the notes, keeps it, and moves the focus to it", async () => {
    invoke.mockResolvedValue(reply("Shipped the storefront."));
    page();
    fireEvent.change(screen.getByLabelText("Notes for this week"), { target: { value: "Waiting on access" } });
    await press("Write team update");
    expect(await screen.findByText("Shipped the storefront.")).toBeInTheDocument();
    expect(lastPrompt()).toContain("Waiting on access");
    expect(localStorage.getItem("ttp_report_2026-12-13_standup")).toContain("Shipped the storefront.");
    expect(tab("Team update, written")).toBeInTheDocument();
    expect(screen.getByRole("tabpanel")).toHaveFocus();
    expect(screen.getByText("Team update written.")).toHaveAttribute("role", "status");
  });

  it("opens saved reports from their tab and writes about one project", async () => {
    store("2026-12-13_client", "For the client");
    invoke.mockResolvedValue(reply("Menus are done."));
    page();
    await userEvent.click(tab("Client update, written"));
    expect(screen.getByText("For the client")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("combobox", { name: "Project" }));
    await userEvent.click(await screen.findByRole("option", { name: "Co-op" }));
    expect(screen.queryByText("For the client")).not.toBeInTheDocument();
    await press("Write client update");
    await screen.findByText("Menus are done.");
    expect(lastPrompt()).toContain("Task 12-16");
    expect(lastPrompt()).not.toContain("Task 12-15");
    expect(localStorage.getItem("ttp_report_2026-12-13_Co-op_client")).toContain("Menus are done.");
  });

  it("keeps a project's report in view after changing weeks", async () => {
    invoke.mockResolvedValue(reply("Menus are done."));
    page();
    await userEvent.click(tab("Client update"));
    await userEvent.click(screen.getByRole("combobox", { name: "Project" }));
    await userEvent.click(await screen.findByRole("option", { name: "Co-op" }));
    await press("Write client update");
    await screen.findByText("Menus are done.");

    await press(/^Previous week/);
    expect(screen.queryByText("Menus are done.")).not.toBeInTheDocument();
    await press(/^Next week/);
    expect(screen.getByText("Menus are done.")).toBeInTheDocument();
    expect(invoke).toHaveBeenCalledTimes(1);
  });

  it("opens on the report that is already written after coming back to the page", () => {
    store("2026-12-13_Co-op_report", "The full story");
    page();
    expect(screen.getByText("The full story")).toBeInTheDocument();
    expect(tab("Full report, written")).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("combobox", { name: "Project" })).toHaveTextContent("Co-op");
  });

  it("keeps a report that finishes after the week was changed", async () => {
    let finish: (value: unknown) => void = () => undefined;
    invoke.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    page();
    await press("Write team update");
    await press(/^Previous week/);
    finish(reply("Finished later."));
    await waitFor(() => expect(localStorage.getItem("ttp_report_2026-12-13_standup")).toContain("Finished later."));
    await press(/^Next week/);
    expect(screen.getByText("Finished later.")).toBeInTheDocument();
  });

  it("brings the edited version back after writing again", async () => {
    store("2026-12-13_standup", "My edited version");
    invoke.mockResolvedValue(reply("The new version"));
    page();
    await press("Write again");
    await screen.findByText("The new version");
    await press("Undo");
    expect(screen.getByText("My edited version")).toBeInTheDocument();
    expect(localStorage.getItem("ttp_report_2026-12-13_standup")).toContain("My edited version");
    await press("Use the new one");
    expect(screen.getByText("The new version")).toBeInTheDocument();
  });

  it("keeps the old report when writing again fails, and offers another try", async () => {
    store("2026-12-13_standup", "My edited version");
    invoke.mockResolvedValueOnce({ data: null, error: { message: "Down" } });
    invoke.mockResolvedValueOnce(reply("Second try"));
    page();
    await press("Write again");
    expect(await screen.findByText("The team update wasn’t written")).toBeInTheDocument();
    expect(screen.getByText("My edited version")).toBeInTheDocument();
    await press("Try again");
    expect(await screen.findByText("Second try")).toBeInTheDocument();
    expect(screen.queryByText("The team update wasn’t written")).not.toBeInTheDocument();
  });

  it("offers Undo after deleting a report", async () => {
    store("2026-12-13_standup", "Text to delete");
    page();
    await press("More actions for this team update");
    await userEvent.click(await screen.findByRole("menuitem", { name: "Delete this report" }));
    await waitFor(() => expect(screen.queryByText("Text to delete")).not.toBeInTheDocument());
    expect(localStorage.getItem("ttp_report_2026-12-13_standup")).toBeNull();
    expect(mockToast).toHaveBeenCalledWith(expect.objectContaining({ title: "Team update deleted" }));
  });

  it("asks for sign in instead of writing when signed out", () => {
    auth.value = { user: null, isAuthenticated: false, loading: false };
    page();
    expect(screen.getByRole("button", { name: "Sign in" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Write/ })).not.toBeInTheDocument();
  });

  it("points to the Dashboard and past days when nothing is archived yet", () => {
    context.value.archivedDays = [];
    page();
    expect(screen.getByRole("heading", { name: "No tracked weeks yet" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Go to Dashboard" })).toHaveAttribute("href", "/");
    expect(screen.getByRole("button", { name: "Add past day" })).toBeInTheDocument();
  });

  it("shows no empty state while the archive loads", () => {
    context.value = { ...context.value, archivedDays: [], loading: true };
    page();
    expect(screen.queryByText("No tracked weeks yet")).not.toBeInTheDocument();
  });
});
