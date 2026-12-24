import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, act, waitFor } from "@testing-library/react";
import {
  AuthProvider,
  BEFORE_SIGN_OUT_TIMEOUT_MS,
  SUPABASE_NOT_CONFIGURED_MESSAGE
} from "@/contexts/AuthContext";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/lib/supabase";

const calls: string[] = [];
const supabaseState = vi.hoisted(() => ({ configured: true }));
const signInMock = vi.hoisted(() => vi.fn());
const signOutMock = vi.fn(async () => {
  calls.push("supabase.signOut");
  return { error: null };
});

vi.mock("@/lib/supabase", () => ({
  supabase: {
    auth: {
      getSession: vi.fn(async () => ({ data: { session: null } })),
      onAuthStateChange: vi.fn(() => ({ data: { subscription: { unsubscribe: vi.fn() } } })),
      signOut: () => signOutMock(),
      signInWithPassword: signInMock
    }
  },
  get isSupabaseConfigured() {
    return supabaseState.configured;
  },
  clearUserCache: vi.fn(),
  trackAuthCall: vi.fn()
}));
const clearSavedReports = vi.hoisted(() => vi.fn());
vi.mock("@/services/localStorageService/clearLocalData", () => ({
  clearSavedReports,
  clearSupabaseResponseCache: vi.fn(async () => undefined)
}));

const wrapper = ({ children }: { children: React.ReactNode }) => <AuthProvider>{children}</AuthProvider>;

describe("AuthContext.signOut", () => {
  beforeEach(() => {
    calls.length = 0;
    vi.clearAllMocks();
  });

  it("runs the before-sign-out handler while the session is still valid", async () => {
    const { result } = renderHook(() => useAuth(), { wrapper });
    await waitFor(() => expect(result.current.loading).toBe(false));

    const handler = vi.fn(async () => {
      calls.push("beforeSignOut");
    });
    act(() => result.current.setBeforeSignOut(handler));

    await act(async () => {
      await result.current.signOut({ keepLocalCopy: true });
    });

    expect(handler).toHaveBeenCalledWith({ keepLocalCopy: true });
    expect(calls).toEqual(["beforeSignOut", "supabase.signOut"]);
  });

  it("passes a remove-from-device choice to the handler", async () => {
    const { result } = renderHook(() => useAuth(), { wrapper });
    await waitFor(() => expect(result.current.loading).toBe(false));

    const handler = vi.fn(async () => undefined);
    act(() => result.current.setBeforeSignOut(handler));

    await act(async () => {
      await result.current.signOut({ keepLocalCopy: false });
    });

    expect(handler).toHaveBeenCalledWith({ keepLocalCopy: false });
    expect(result.current.shouldKeepLocalCopy()).toBe(false);
  });

  it("signs out anyway when the handler takes too long", async () => {
    const { result } = renderHook(() => useAuth(), { wrapper });
    await waitFor(() => expect(result.current.loading).toBe(false));

    // test-setup mocks the system date; reset it before switching to fake timers.
    vi.useRealTimers();
    vi.useFakeTimers();
    try {
      vi.spyOn(console, "warn").mockImplementation(() => undefined);
      act(() => result.current.setBeforeSignOut(() => new Promise<void>(() => undefined)));

      let signOutDone: Promise<unknown> = Promise.resolve();
      act(() => {
        signOutDone = result.current.signOut({ keepLocalCopy: true });
      });
      expect(signOutMock).not.toHaveBeenCalled();

      await act(async () => {
        await vi.advanceTimersByTimeAsync(BEFORE_SIGN_OUT_TIMEOUT_MS);
        await signOutDone;
      });

      expect(signOutMock).toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });

  it("calls the sign-out-failed handler only when Supabase fails to sign out", async () => {
    const { result } = renderHook(() => useAuth(), { wrapper });
    await waitFor(() => expect(result.current.loading).toBe(false));

    const onFailed = vi.fn();
    act(() => result.current.setOnSignOutFailed(onFailed));

    await act(async () => {
      await result.current.signOut({ keepLocalCopy: false });
    });
    expect(onFailed).not.toHaveBeenCalled();

    signOutMock.mockImplementationOnce(async () => ({ error: new Error("network down") }) as never);
    await act(async () => {
      await result.current.signOut({ keepLocalCopy: false });
    });
    expect(onFailed).toHaveBeenCalledTimes(1);
  });

  it("still signs out when the handler fails", async () => {
    const { result } = renderHook(() => useAuth(), { wrapper });
    await waitFor(() => expect(result.current.loading).toBe(false));

    vi.spyOn(console, "error").mockImplementation(() => undefined);
    act(() => result.current.setBeforeSignOut(async () => {
      throw new Error("User not authenticated");
    }));

    await act(async () => {
      await result.current.signOut({ keepLocalCopy: true });
    });

    expect(signOutMock).toHaveBeenCalled();
  });
});

describe("AuthContext.signIn without Supabase credentials", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    supabaseState.configured = false;
  });

  afterEach(() => {
    supabaseState.configured = true;
  });

  it("returns a clear error and never calls Supabase", async () => {
    const { result } = renderHook(() => useAuth(), { wrapper });
    await waitFor(() => expect(result.current.loading).toBe(false));

    let response: Awaited<ReturnType<typeof result.current.signIn>> | undefined;
    await act(async () => {
      response = await result.current.signIn("a@example.com", "pw");
    });

    expect(response?.error?.message).toBe(SUPABASE_NOT_CONFIGURED_MESSAGE);
    expect(signInMock).not.toHaveBeenCalled();
  });
});

describe("saved reports", () => {
  it("are cleared on every sign-out, also one the user didn't start, and on nothing else", async () => {
    vi.clearAllMocks();
    renderHook(() => useAuth(), { wrapper });
    const [onChange] = vi.mocked(supabase.auth.onAuthStateChange).mock.calls[0];

    await act(async () => {
      await onChange("SIGNED_IN", null);
      await onChange("TOKEN_REFRESHED", null);
      await onChange("INITIAL_SESSION", null);
    });
    expect(clearSavedReports).not.toHaveBeenCalled();

    await act(async () => onChange("SIGNED_OUT", null));
    expect(clearSavedReports).toHaveBeenCalledOnce();
  });
});
