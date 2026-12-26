import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { InitiativeDialog } from "@/components/InitiativeDialog";
import { toLocalDateString } from "@/utils/initiativeUtils";

const addInitiativeMock = vi.fn((_data?: unknown) => ({ id: "new-id" }));
const updateInitiativeMock = vi.fn();
const deleteInitiativeMock = vi.fn();
const restoreDeletedInitiativeMock = vi.fn();
// Stable reference: the form's project options are memoized on it.
const PROJECTS = [{ id: "proj-1", name: "Website", client: "Acme" }];

vi.mock("@/hooks/useTimeTracking", () => ({
  useTimeTracking: () => ({
    projects: PROJECTS,
    addInitiative: addInitiativeMock,
    updateInitiative: updateInitiativeMock,
    deleteInitiative: deleteInitiativeMock,
    restoreDeletedInitiative: restoreDeletedInitiativeMock
  })
}));

const EXISTING_INITIATIVE = {
  id: "init-1", projectId: "proj-1", name: "Existing initiative", goal: "g",
  status: "not_started" as const, deadlineType: "date" as const, deadlineDate: "2099-01-01",
  createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-01-01T00:00:00.000Z"
};

describe("InitiativeDialog", () => {
  it("is a named, described modal dialog with a real form in add mode", () => {
    render(<InitiativeDialog open onOpenChange={() => {}} mode="add" projectId="proj-1" />);
    const dialog = screen.getByRole("dialog", { name: "New initiative" });
    expect(dialog).toHaveAccessibleDescription(/goal and a deadline/i);
    expect(dialog.querySelector("form")).toHaveAttribute("novalidate");
    expect(screen.getByLabelText(/initiative name/i)).toBeRequired();
    expect(screen.getByRole("radiogroup", { name: "Due by" })).toBeInTheDocument();
  });

  it("is titled Edit initiative in edit mode", () => {
    render(<InitiativeDialog open onOpenChange={() => {}} mode="edit" projectId="proj-1" initiative={EXISTING_INITIATIVE} />);
    expect(screen.getByRole("dialog", { name: "Edit initiative" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Save initiative" })).toHaveAttribute("type", "submit");
  });

  it("saves the status chosen for a new initiative", async () => {
    render(<InitiativeDialog open onOpenChange={() => {}} mode="add" projectId="proj-1" />);
    fireEvent.change(screen.getByLabelText(/initiative name/i), { target: { value: "Under way" } });
    fireEvent.click(screen.getByRole("combobox", { name: "Status" }));
    fireEvent.click(await screen.findByRole("option", { name: "In progress" }));
    fireEvent.click(screen.getByRole("button", { name: "Add initiative" }));
    await waitFor(() => {
      expect(addInitiativeMock).toHaveBeenCalledWith(expect.objectContaining({ status: "in_progress" }));
    });
    addInitiativeMock.mockClear();
  });

  it("requires a name before submitting", async () => {
    render(<InitiativeDialog open onOpenChange={() => {}} mode="add" projectId="proj-1" />);
    fireEvent.click(screen.getByRole("button", { name: /add/i }));
    await waitFor(() => {
      expect(screen.getByText(/name is required/i)).toBeInTheDocument();
    });
    expect(addInitiativeMock).not.toHaveBeenCalled();
  });

  it("rejects a date deadline before today when adding", async () => {
    render(<InitiativeDialog open onOpenChange={() => {}} mode="add" projectId="proj-1" />);
    fireEvent.change(screen.getByLabelText(/initiative name/i), { target: { value: "Backdated" } });
    fireEvent.change(screen.getByLabelText("Deadline"), { target: { value: "2000-01-01" } });
    fireEvent.click(screen.getByRole("button", { name: /add/i }));
    await waitFor(() => {
      expect(screen.getByText(/deadline must be on or after/i)).toBeInTheDocument();
    });
    expect(addInitiativeMock).not.toHaveBeenCalled();
  });

  it("requires a deadline date when the deadline type is date", async () => {
    render(<InitiativeDialog open onOpenChange={() => {}} mode="add" projectId="proj-1" />);
    fireEvent.change(screen.getByLabelText(/initiative name/i), { target: { value: "No deadline date" } });
    fireEvent.change(screen.getByLabelText("Deadline"), { target: { value: "" } });
    fireEvent.click(screen.getByRole("button", { name: /add/i }));
    await waitFor(() => {
      expect(screen.getByText(/deadline date is required/i)).toBeInTheDocument();
    });
    expect(addInitiativeMock).not.toHaveBeenCalled();
  });

  it("requires both a quarter and a year when the deadline type is quarter", async () => {
    render(<InitiativeDialog open onOpenChange={() => {}} mode="add" projectId="proj-1" />);
    fireEvent.change(screen.getByLabelText(/initiative name/i), { target: { value: "Partial quarter" } });
    fireEvent.click(screen.getByRole("radio", { name: "A quarter" }));
    fireEvent.change(screen.getByLabelText("Year"), { target: { value: "2027" } });
    fireEvent.click(screen.getByRole("button", { name: /add/i }));
    await waitFor(() => {
      expect(screen.getByText(/choose a quarter and a year/i)).toBeInTheDocument();
    });
    expect(addInitiativeMock).not.toHaveBeenCalled();
  });

  it("rejects a non-4-digit year for a quarter deadline", async () => {
    render(<InitiativeDialog open onOpenChange={() => {}} mode="add" projectId="proj-1" />);
    fireEvent.change(screen.getByLabelText(/initiative name/i), { target: { value: "Two digit year" } });
    fireEvent.click(screen.getByRole("radio", { name: "A quarter" }));
    fireEvent.change(screen.getByLabelText("Year"), { target: { value: "27" } });
    fireEvent.click(screen.getByRole("button", { name: /add/i }));
    await waitFor(() => {
      expect(screen.getByText(/enter a 4-digit year/i)).toBeInTheDocument();
    });
    expect(addInitiativeMock).not.toHaveBeenCalled();
  });

  it("submits a valid date-deadline initiative", async () => {
    const onOpenChange = vi.fn();
    render(<InitiativeDialog open onOpenChange={onOpenChange} mode="add" projectId="proj-1" />);
    fireEvent.change(screen.getByLabelText(/initiative name/i), { target: { value: "Redesign onboarding" } });
    fireEvent.change(screen.getByLabelText(/goal/i), { target: { value: "Cut drop-off" } });
    fireEvent.change(screen.getByLabelText("Deadline"), { target: { value: "2099-12-15" } });
    fireEvent.click(screen.getByRole("button", { name: /add/i }));
    await waitFor(() => {
      expect(addInitiativeMock).toHaveBeenCalledWith(expect.objectContaining({
        projectId: "proj-1", name: "Redesign onboarding", deadlineType: "date", deadlineDate: "2099-12-15"
      }));
      expect(onOpenChange).toHaveBeenCalledWith(false);
    });
  });

  it("pre-fills the deadline date with today's local date in add mode", () => {
    render(<InitiativeDialog open onOpenChange={() => {}} mode="add" projectId="proj-1" />);
    const input = screen.getByLabelText("Deadline") as HTMLInputElement;
    expect(input.value).toBe(toLocalDateString(new Date()));
  });

  it("pre-fills the quarter deadline year with the current year, leaving the quarter unset", () => {
    render(<InitiativeDialog open onOpenChange={() => {}} mode="add" projectId="proj-1" />);
    fireEvent.click(screen.getByRole("radio", { name: "A quarter" }));
    const year = screen.getByLabelText("Year") as HTMLInputElement;
    expect(year.value).toBe(String(new Date().getFullYear()));
  });

  it("leaves the optional start date blank by default", () => {
    render(<InitiativeDialog open onOpenChange={() => {}} mode="add" projectId="proj-1" />);
    expect((screen.getByLabelText(/start date/i) as HTMLInputElement).value).toBe("");
  });

  it("submits with only a name when the pre-filled deadline date is accepted", async () => {
    addInitiativeMock.mockClear();
    render(<InitiativeDialog open onOpenChange={() => {}} mode="add" projectId="proj-1" />);
    fireEvent.change(screen.getByLabelText(/initiative name/i), { target: { value: "Defaults only" } });
    fireEvent.click(screen.getByRole("button", { name: /add/i }));
    await waitFor(() => {
      expect(addInitiativeMock).toHaveBeenCalledWith(expect.objectContaining({
        deadlineType: "date", deadlineDate: toLocalDateString(new Date())
      }));
    });
  });

  it("keeps an existing initiative's saved deadline instead of the defaults in edit mode", () => {
    render(
      <InitiativeDialog open onOpenChange={() => {}} mode="edit" projectId="proj-1" initiative={EXISTING_INITIATIVE} />
    );
    expect((screen.getByLabelText("Deadline") as HTMLInputElement).value).toBe("2099-01-01");
  });

  it("submits an optional start date alongside the deadline", async () => {
    render(<InitiativeDialog open onOpenChange={() => {}} mode="add" projectId="proj-1" />);
    fireEvent.change(screen.getByLabelText(/initiative name/i), { target: { value: "With start" } });
    fireEvent.change(screen.getByLabelText(/start date/i), { target: { value: "2099-11-01" } });
    fireEvent.change(screen.getByLabelText("Deadline"), { target: { value: "2099-12-15" } });
    fireEvent.click(screen.getByRole("button", { name: /add/i }));
    await waitFor(() => {
      expect(addInitiativeMock).toHaveBeenCalledWith(expect.objectContaining({
        startDate: "2099-11-01", deadlineDate: "2099-12-15"
      }));
    });
  });

  it("leaves startDate undefined when the start date is left blank", async () => {
    addInitiativeMock.mockClear();
    render(<InitiativeDialog open onOpenChange={() => {}} mode="add" projectId="proj-1" />);
    fireEvent.change(screen.getByLabelText(/initiative name/i), { target: { value: "No start" } });
    fireEvent.change(screen.getByLabelText("Deadline"), { target: { value: "2099-12-15" } });
    fireEvent.click(screen.getByRole("button", { name: /add/i }));
    await waitFor(() => expect(addInitiativeMock).toHaveBeenCalled());
    expect(addInitiativeMock.mock.calls[0][0]).toEqual(expect.objectContaining({ startDate: undefined }));
  });

  it("rejects a deadline before the start date", async () => {
    addInitiativeMock.mockClear();
    render(<InitiativeDialog open onOpenChange={() => {}} mode="add" projectId="proj-1" />);
    fireEvent.change(screen.getByLabelText(/initiative name/i), { target: { value: "Inverted" } });
    fireEvent.change(screen.getByLabelText(/start date/i), { target: { value: "2099-12-15" } });
    fireEvent.change(screen.getByLabelText("Deadline"), { target: { value: "2099-11-01" } });
    fireEvent.click(screen.getByRole("button", { name: /add/i }));
    await waitFor(() => {
      expect(screen.getByText(/deadline must be on or after the start date/i)).toBeInTheDocument();
    });
    expect(addInitiativeMock).not.toHaveBeenCalled();
  });

  it("allows a backdated start and deadline, since an explicit start supersedes the creation floor", async () => {
    addInitiativeMock.mockClear();
    render(<InitiativeDialog open onOpenChange={() => {}} mode="add" projectId="proj-1" />);
    fireEvent.change(screen.getByLabelText(/initiative name/i), { target: { value: "Past work" } });
    fireEvent.change(screen.getByLabelText(/start date/i), { target: { value: "2000-01-01" } });
    fireEvent.change(screen.getByLabelText("Deadline"), { target: { value: "2000-02-01" } });
    fireEvent.click(screen.getByRole("button", { name: /add/i }));
    await waitFor(() => {
      expect(addInitiativeMock).toHaveBeenCalledWith(expect.objectContaining({
        startDate: "2000-01-01", deadlineDate: "2000-02-01"
      }));
    });
  });

  it("pre-fills the start date in edit mode and clears it when emptied", async () => {
    updateInitiativeMock.mockClear();
    render(
      <InitiativeDialog
        open
        onOpenChange={() => {}}
        mode="edit"
        projectId="proj-1"
        initiative={{ ...EXISTING_INITIATIVE, startDate: "2098-06-01" }}
      />
    );
    const input = screen.getByLabelText(/start date/i) as HTMLInputElement;
    expect(input.value).toBe("2098-06-01");
    fireEvent.change(input, { target: { value: "" } });
    fireEvent.click(screen.getByRole("button", { name: /save/i }));
    await waitFor(() => {
      expect(updateInitiativeMock).toHaveBeenCalledWith("init-1", expect.objectContaining({ startDate: undefined }));
    });
  });

  it("does not render a Delete button in add mode", () => {
    render(<InitiativeDialog open onOpenChange={() => {}} mode="add" projectId="proj-1" />);
    expect(screen.queryByRole("button", { name: /delete/i })).not.toBeInTheDocument();
  });

  it("deletes the initiative and closes the dialog when Delete is clicked in edit mode", () => {
    const onOpenChange = vi.fn();
    render(
      <InitiativeDialog
        open
        onOpenChange={onOpenChange}
        mode="edit"
        projectId="proj-1"
        initiative={EXISTING_INITIATIVE}
      />
    );
    fireEvent.click(screen.getByRole("button", { name: /delete/i }));
    expect(deleteInitiativeMock).toHaveBeenCalledWith("init-1");
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});
