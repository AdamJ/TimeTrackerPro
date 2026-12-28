import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import App from "@/App";

vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => true }));
vi.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({ isAuthenticated: false, user: null, loading: false, signOut: vi.fn() }),
}));
vi.mock("@/contexts/AuthContext", () => ({
  AuthProvider: ({ children }: { children: React.ReactNode }) => children,
}));
vi.mock("@/components/PwaUpdatePrompt", () => ({ PwaUpdatePrompt: () => null }));

const startTime = new Date(Date.now() - 30 * 60_000).toISOString();
const task = { id: "task-1", title: "Checkout flow", startTime };

describe("App", () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem(
      "timetracker_current_day",
      JSON.stringify({ isDayStarted: true, dayStartTime: startTime, tasks: [task], currentTask: task, _v: 1 }),
    );
  });

  // The page is lazy, so it suspends in the same render that brings in the day.
  it("shows the running task on phones when opened on a page other than the Dashboard", async () => {
    window.history.replaceState(null, "", "/archive");
    render(<App />);
    expect(await screen.findByRole("heading", { level: 1, name: "Archive" })).toBeInTheDocument();
    expect(await screen.findByRole("link", { name: /running: checkout flow/i })).toBeInTheDocument();
  });
});
