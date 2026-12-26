import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { BackdatedEntryDialog } from "@/components/BackdatedEntryDialog";

let isMobile = false;
const addBackdatedDay = vi.fn();
const projects = [{ id: "p1", name: "Website", client: "Acme" }];
const categories = [{ id: "c1", name: "Design", color: "#000" }];

vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => isMobile }));
vi.mock("@/hooks/useTimeTracking", () => ({
  useTimeTracking: () => ({ addBackdatedDay, projects, categories }),
}));

const onClose = vi.fn();
const open = () => render(<BackdatedEntryDialog isOpen onClose={onClose} />);
const task = (name: string) => within(screen.getByRole("group", { name }));
const press = (name: string) => fireEvent.click(screen.getByRole("button", { name }));

// The test clock is set to December 3, 2024.
describe("BackdatedEntryDialog", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    isMobile = false;
    addBackdatedDay.mockResolvedValue(undefined);
  });

  it("starts at yesterday with one task", () => {
    open();
    expect(screen.getByRole("dialog", { name: "Add past day" })).toBeInTheDocument();
    expect(screen.getByLabelText("Date")).toHaveValue("2024-12-02");
    expect(screen.getByRole("status")).toHaveTextContent("1 task, 1h");
    expect(screen.queryByRole("button", { name: /^Remove/ })).not.toBeInTheDocument();
  });

  it("adds the whole day in one call", async () => {
    open();
    fireEvent.change(screen.getByLabelText("Date"), { target: { value: "2024-11-27" } });
    fireEvent.change(screen.getByLabelText("Notes"), { target: { value: "  Quiet day " } });
    await userEvent.type(task("New task").getByLabelText("Title"), "Wireframes");
    press("Add task");
    const second = task("New task");
    expect(second.getByLabelText("Title")).toHaveFocus();
    expect(second.getByLabelText("Start")).toHaveValue("10:00");
    await userEvent.type(second.getByLabelText("Title"), "Kickoff");
    fireEvent.change(task("Kickoff").getByLabelText("End"), { target: { value: "12:30" } });
    expect(screen.getByRole("status")).toHaveTextContent("2 tasks, 3h 30m");
    press("Add day");

    await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
    expect(addBackdatedDay).toHaveBeenCalledOnce();
    const day = addBackdatedDay.mock.calls[0][0];
    expect(day).toMatchObject({
      date: "Wed Nov 27 2024",
      startTime: new Date(2024, 10, 27, 9),
      endTime: new Date(2024, 10, 27, 17),
      totalDuration: 3.5 * 3_600_000,
      notes: "Quiet day",
    });
    expect(day.id).toBeTruthy();
    expect(day.tasks).toHaveLength(2);
    expect(day.tasks[1]).toMatchObject({
      title: "Kickoff",
      startTime: new Date(2024, 10, 27, 10),
      endTime: new Date(2024, 10, 27, 12, 30),
    });
  });

  it("copies and removes a task", async () => {
    open();
    await userEvent.type(task("New task").getByLabelText("Title"), "Wireframes");
    press("Copy Wireframes");
    expect(task("Wireframes (copy)").getByLabelText("Title")).toHaveFocus();
    press("Remove Wireframes (copy)");
    expect(screen.queryByRole("group", { name: "Wireframes (copy)" })).not.toBeInTheDocument();
  });

  it("marks what is missing and focuses it instead of saving", () => {
    open();
    press("Add day");
    const title = task("New task").getByLabelText("Title");
    expect(title).toHaveFocus();
    expect(title).toHaveAccessibleDescription("Enter a title.");
    expect(screen.getByRole("status")).toHaveTextContent("Not saved. Fix the marked fields.");
    expect(addBackdatedDay).not.toHaveBeenCalled();
  });

  it("rejects today, and a task that ends when it starts", async () => {
    open();
    await userEvent.type(task("New task").getByLabelText("Title"), "Wireframes");
    fireEvent.change(task("Wireframes").getByLabelText("End"), { target: { value: "09:00" } });
    fireEvent.change(screen.getByLabelText("Date"), { target: { value: "2024-12-03" } });
    press("Add day");
    expect(screen.getByLabelText("Date")).toHaveFocus();
    expect(screen.getByLabelText("Date")).toHaveAccessibleDescription("Pick a date before today.");
    expect(task("Wireframes").getByLabelText("End")).toHaveAccessibleDescription("End time must be after start time.");
    expect(addBackdatedDay).not.toHaveBeenCalled();
  });

  it("keeps what was typed when saving fails", async () => {
    addBackdatedDay.mockRejectedValueOnce(new Error("offline"));
    open();
    await userEvent.type(task("New task").getByLabelText("Title"), "Wireframes");
    press("Add day");
    expect(await screen.findByRole("button", { name: "Try again" })).toBeInTheDocument();
    expect(task("Wireframes").getByLabelText("Title")).toHaveValue("Wireframes");
    expect(onClose).not.toHaveBeenCalled();
  });

  it("opens the folded task that needs fixing on phones", () => {
    isMobile = true;
    open();
    fireEvent.click(screen.getByRole("button", { name: /^New task/ }));
    expect(screen.queryByLabelText("Title")).not.toBeInTheDocument();
    press("Add day");
    expect(screen.getByLabelText("Title")).toHaveFocus();
  });

  it("previews notes and task descriptions", async () => {
    open();
    fireEvent.change(screen.getByLabelText("Notes"), { target: { value: "**Quiet**" } });
    press("Preview notes");
    expect(screen.getByText("Quiet").tagName).toBe("STRONG");
    press("Add description");
    expect(screen.getByRole("button", { name: "Preview description" })).toBeInTheDocument();
  });
});
