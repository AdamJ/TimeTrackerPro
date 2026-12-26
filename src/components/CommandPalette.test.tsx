import { useState } from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { CommandPalette } from "@/components/CommandPalette";
import { consumePendingMenuAction } from "@/lib/electronMenuActions";

const navigateMock = vi.fn();
let isAuthenticated = false;

vi.mock("react-router-dom", () => ({
  useNavigate: () => navigateMock,
}));

vi.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({ isAuthenticated }),
}));

describe("CommandPalette", () => {
  beforeEach(() => {
    navigateMock.mockClear();
    isAuthenticated = false;
  });

  it("renders navigation destinations when open", () => {
    render(<CommandPalette open onOpenChange={vi.fn()} onSave={vi.fn()} onOpenShortcutsHelp={vi.fn()} />);
    expect(screen.getByText("Dashboard")).toBeInTheDocument();
    expect(screen.getByText("Tasks")).toBeInTheDocument();
    expect(screen.getByText("Projects")).toBeInTheDocument();
  });

  it("is a named dialog", () => {
    render(<CommandPalette open onOpenChange={vi.fn()} onSave={vi.fn()} onOpenShortcutsHelp={vi.fn()} />);
    expect(screen.getByRole("dialog", { name: "Search" })).toHaveAccessibleDescription();
  });

  it("only shows the Weekly Report item when authenticated", () => {
    const { rerender } = render(<CommandPalette open onOpenChange={vi.fn()} onSave={vi.fn()} onOpenShortcutsHelp={vi.fn()} />);
    expect(screen.queryByText("Weekly Report")).not.toBeInTheDocument();

    isAuthenticated = true;
    rerender(<CommandPalette open onOpenChange={vi.fn()} onSave={vi.fn()} onOpenShortcutsHelp={vi.fn()} />);
    expect(screen.getByText("Weekly Report")).toBeInTheDocument();
  });

  it("navigates and closes when a destination is selected", async () => {
    const onOpenChange = vi.fn();
    const user = userEvent.setup();
    render(<CommandPalette open onOpenChange={onOpenChange} onSave={vi.fn()} onOpenShortcutsHelp={vi.fn()} />);

    await user.click(screen.getByText("Tasks"));

    expect(navigateMock).toHaveBeenCalledWith("/tasks");
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("stashes the new-task pending action and navigates home when New Task is selected", async () => {
    const onOpenChange = vi.fn();
    const user = userEvent.setup();
    render(<CommandPalette open onOpenChange={onOpenChange} onSave={vi.fn()} onOpenShortcutsHelp={vi.fn()} />);

    await user.click(screen.getByText("New Task"));

    expect(navigateMock).toHaveBeenCalledWith("/");
    expect(consumePendingMenuAction("new-task")).toBe(true);
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("calls onSave and closes when Save Changes is selected", async () => {
    const onOpenChange = vi.fn();
    const onSave = vi.fn();
    const user = userEvent.setup();
    render(<CommandPalette open onOpenChange={onOpenChange} onSave={onSave} onOpenShortcutsHelp={vi.fn()} />);

    await user.click(screen.getByText("Save Changes"));

    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("returns focus to where it was when it closes", async () => {
    const user = userEvent.setup();
    const Harness = () => {
      const [open, setOpen] = useState(false);
      return (
        <>
          <button onClick={() => setOpen(true)}>Search</button>
          <CommandPalette open={open} onOpenChange={setOpen} onSave={vi.fn()} onOpenShortcutsHelp={vi.fn()} />
        </>
      );
    };
    render(<Harness />);
    await user.click(screen.getByRole("button", { name: "Search" }));
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.getByRole("button", { name: "Search" })).toHaveFocus());
  });

  it("opens the keyboard shortcuts help", async () => {
    const onOpenShortcutsHelp = vi.fn();
    const user = userEvent.setup();
    render(<CommandPalette open onOpenChange={vi.fn()} onSave={vi.fn()} onOpenShortcutsHelp={onOpenShortcutsHelp} />);
    await user.click(screen.getByText("Keyboard Shortcuts"));
    expect(onOpenShortcutsHelp).toHaveBeenCalledOnce();
  });
});
