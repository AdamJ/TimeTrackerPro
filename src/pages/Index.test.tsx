import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { TooltipProvider } from "@/components/ui/tooltip";
import { PageTitleProvider } from "@/contexts/PageTitleContext";
import { TimeTrackingProvider } from "@/contexts/TimeTrackingContext";
import { usePageTitle } from "@/hooks/usePageTitle";
import { useTimeTracking } from "@/hooks/useTimeTracking";
import Index from "@/pages/Index";
import { STORAGE_KEYS } from "@/services/localStorageService/constants";
import { roundToNearest15Minutes, splitClockTime } from "@/utils/timeUtil";

vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ isAuthenticated: false, user: null }) }));

let context: ReturnType<typeof useTimeTracking>;

const Page = () => {
  const { title, description, actions } = usePageTitle();
  context = useTimeTracking();
  return (
    <>
      <h1>{title}</h1>
      <p>{description}</p>
      {actions}
      {!context.loading && <Index />}
    </>
  );
};

const renderPage = async () => {
  render(
    <MemoryRouter>
      <TooltipProvider>
        <TimeTrackingProvider>
          <PageTitleProvider>
            <Page />
          </PageTitleProvider>
        </TimeTrackingProvider>
      </TooltipProvider>
    </MemoryRouter>,
  );
  await waitFor(() => expect(context.loading).toBe(false));
};

const today = (hours: number, minutes = 0) => {
  const date = new Date();
  date.setHours(hours, minutes, 0, 0);
  return date;
};
const task = (id: string, title: string, start: Date, end: Date) => ({
  id,
  title,
  startTime: start.toISOString(),
  endTime: end.toISOString(),
  duration: end.getTime() - start.getTime(),
});

const saveEndedDay = () =>
  localStorage.setItem(
    STORAGE_KEYS.CURRENT_DAY,
    JSON.stringify({
      _v: 1,
      isDayStarted: false,
      dayStartTime: today(8).toISOString(),
      currentTask: null,
      tasks: [task("a", "Wireframes", today(8), today(9)), task("b", "Client call", today(9), today(9, 30))],
    }),
  );

describe("Dashboard", () => {
  beforeEach(() => localStorage.clear());

  it("starts the day in one press, at the time shown", async () => {
    await renderPage();
    const start = screen.getByRole("region", { name: "Start your day" });
    const { time, period } = splitClockTime(roundToNearest15Minutes(new Date()));
    expect(start).toHaveTextContent(`Start at${time} ${period}`);

    await userEvent.click(within(start).getByRole("button", { name: "Start day" }));
    expect(context.isDayStarted).toBe(true);
    expect(context.dayStartTime).toEqual(roundToNearest15Minutes(context.dayStartTime!));
    expect(screen.getByRole("button", { name: "End day" })).toBeInTheDocument();
  });

  it("starts the day at another time", async () => {
    await renderPage();
    await userEvent.click(screen.getByRole("button", { name: "Change time" }));
    const dialog = screen.getByRole("dialog", { name: "Start your day" });

    const day = within(dialog).getByLabelText("Day");
    fireEvent.change(day, { target: { value: "2999-01-01" } });
    await userEvent.click(within(dialog).getByRole("button", { name: "Start day" }));
    expect(day).toHaveAccessibleDescription("Pick today or an earlier day");
    expect(context.isDayStarted).toBe(false);

    fireEvent.change(day, { target: { value: "2024-12-02" } });
    fireEvent.change(within(dialog).getByLabelText("Start time"), { target: { value: "07:30" } });
    await userEvent.click(within(dialog).getByRole("button", { name: "Start day" }));

    expect(context.dayStartTime).toEqual(new Date(2024, 11, 2, 7, 30));
  });

  it("starts the day with a task from the board", async () => {
    localStorage.setItem(
      STORAGE_KEYS.PLANNED_TASKS,
      JSON.stringify({
        _v: 1,
        data: [{ id: "p", title: "Email template", status: "todo", priority: 0, timeEntries: [], timeSpent: 0, createdAt: "2026-01-01", updatedAt: "2026-01-01" }],
      }),
    );
    await renderPage();
    await userEvent.click(screen.getByRole("button", { name: "Start Email template" }));
    expect(context.isDayStarted).toBe(true);
    expect(context.currentTask?.title).toBe("Email template");
  });

  it("shows the finished day, with tasks that can still be deleted before posting", async () => {
    saveEndedDay();
    await renderPage();
    expect(screen.getByRole("heading", { level: 1, name: "Day complete" })).toBeInTheDocument();
    const cover = screen.getByRole("region", { name: "Your day" });
    expect(cover).toHaveTextContent("1h 30m8:00 AM to 9:30 AM, 2 tasks");

    await userEvent.click(screen.getAllByRole("button", { name: /^Delete/ })[0]);
    await userEvent.click(within(screen.getByRole("dialog", { name: "Delete Task" })).getByRole("button", { name: "Delete" }));
    expect(cover).toHaveTextContent("1h8:00 AM to 9:00 AM, 1 task");

    await userEvent.click(screen.getByRole("button", { name: "Post to Archive" }));
    await waitFor(() => expect(context.archivedDays).toHaveLength(1));
    expect(context.archivedDays[0]).toMatchObject({ totalDuration: 3600000, startTime: today(8), endTime: today(9) });
    expect(await screen.findByRole("link", { name: /Last day: .*1h, 1 task/ })).toHaveAttribute("href", "/archive");
  });

  // The end used to be kept from when the day was ended, so it missed later edits.
  it("ends the posted day with its last task, even after an edit", async () => {
    saveEndedDay();
    await renderPage();
    context.adjustTaskTime("b", today(9), today(11));
    await waitFor(() => expect(screen.getByRole("region", { name: "Your day" })).toHaveTextContent("8:00 AM to 11:00 AM"));
    await context.postDay();
    await waitFor(() => expect(context.archivedDays[0]?.endTime).toEqual(today(11)));
  });
});
