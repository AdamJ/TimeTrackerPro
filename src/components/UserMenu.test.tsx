import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { UserMenu } from "@/components/UserMenu";
import { SidebarProvider } from "@/components/ui/sidebar";

let hasUnsavedChanges = false;
const signOut = vi.fn();
const forceSyncToDatabase = vi.fn();

vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => false }));
vi.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({ isAuthenticated: true, user: { email: "me@example.com" }, signOut }),
}));
vi.mock("@/hooks/useTimeTracking", () => ({
  useTimeTracking: () => ({ hasUnsavedChanges, forceSyncToDatabase }),
}));

const openDialog = async () => {
  const user = userEvent.setup();
  render(
    <SidebarProvider>
      <ul>
        <UserMenu onSignInClick={vi.fn()} />
      </ul>
    </SidebarProvider>,
  );
  await user.click(screen.getByRole("button", { name: "me@example.com" }));
  await user.click(await screen.findByRole("menuitem", { name: /sign out/i }));
  await screen.findByRole("alertdialog", { name: "Sign out of Timetraked?" });
  return user;
};

describe("signing out", () => {
  beforeEach(() => {
    hasUnsavedChanges = false;
    signOut.mockReset().mockResolvedValue({ error: null });
    forceSyncToDatabase.mockReset().mockResolvedValue(true);
  });

  it("keeps nothing on the device unless asked, and saves only when something is unsaved", async () => {
    const user = await openDialog();
    expect(screen.getByRole("checkbox", { name: /keep a copy/i })).not.toBeChecked();
    await user.click(screen.getByRole("button", { name: "Sign out" }));

    expect(signOut).toHaveBeenCalledWith({ keepLocalCopy: false });
    expect(forceSyncToDatabase).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
  });

  it("keeps a copy when the box is checked", async () => {
    const user = await openDialog();
    await user.click(screen.getByRole("checkbox", { name: /keep a copy/i }));
    await user.click(screen.getByRole("button", { name: "Sign out" }));
    expect(signOut).toHaveBeenCalledWith({ keepLocalCopy: true });
  });

  it("saves unsaved changes to the account first", async () => {
    hasUnsavedChanges = true;
    const user = await openDialog();
    await user.click(screen.getByRole("button", { name: "Sign out" }));
    await waitFor(() => expect(signOut).toHaveBeenCalledOnce());
    expect(forceSyncToDatabase.mock.invocationCallOrder[0]).toBeLessThan(signOut.mock.invocationCallOrder[0]);
  });

  it("stays signed in when saving fails, says so, and can sign out anyway", async () => {
    hasUnsavedChanges = true;
    forceSyncToDatabase.mockResolvedValue(false);
    const user = await openDialog();
    await user.click(screen.getByRole("button", { name: "Sign out" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/couldn’t be saved/);
    expect(signOut).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Sign out anyway" }));
    expect(signOut).toHaveBeenCalledWith({ keepLocalCopy: false });
    expect(forceSyncToDatabase).toHaveBeenCalledOnce();
  });
});
