import { describe, it, expect, vi, afterEach, beforeEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useElectronBackup } from "./useElectronBackup";
import { toast } from "@/hooks/use-toast";

vi.mock("@/hooks/use-toast", () => ({ toast: vi.fn() }));

afterEach(() => {
	delete (window as { electronAPI?: unknown }).electronAPI;
	vi.clearAllMocks();
});

describe("useElectronBackup", () => {
	it("no-ops writeBackup without throwing when window.electronAPI is absent", async () => {
		const { result } = renderHook(() => useElectronBackup());

		await expect(
			act(async () => {
				await result.current.writeBackup({ foo: "bar" });
			})
		).resolves.not.toThrow();
	});

	it("no-ops registerQuitFlush without throwing when window.electronAPI is absent", () => {
		const { result } = renderHook(() => useElectronBackup());

		expect(() => {
			act(() => {
				result.current.registerQuitFlush(vi.fn());
			});
		}).not.toThrow();
	});

	it("calls window.electronAPI.writeBackup with the JSON-stringified snapshot", async () => {
		const writeBackup = vi.fn().mockResolvedValue({ ok: true });
		window.electronAPI = { writeBackup, requestFlushBeforeQuit: vi.fn() } as unknown as Window["electronAPI"];

		const { result } = renderHook(() => useElectronBackup());

		await act(async () => {
			await result.current.writeBackup({ foo: "bar" });
		});

		expect(writeBackup).toHaveBeenCalledWith(JSON.stringify({ foo: "bar" }));
	});

	it("resolves with the write result and does not throw when the disk write fails", async () => {
		const writeBackup = vi.fn().mockResolvedValue({ ok: false, error: "ENOSPC: disk full" });
		window.electronAPI = { writeBackup, requestFlushBeforeQuit: vi.fn() } as unknown as Window["electronAPI"];

		const { result } = renderHook(() => useElectronBackup());

		let writeResult: { ok: boolean; error?: string } | undefined;
		await act(async () => {
			writeResult = await result.current.writeBackup({ foo: "bar" });
		});

		expect(writeResult).toEqual({ ok: false, error: "ENOSPC: disk full" });
		expect(toast).toHaveBeenCalledWith(
			expect.objectContaining({ variant: "destructive", title: "Backup failed" })
		);
	});

	it("registers a single IPC listener that always calls the latest registered quit-flush callback", () => {
		let registeredCallback: (() => void) | undefined;
		window.electronAPI = {
			writeBackup: vi.fn(),
			requestFlushBeforeQuit: vi.fn((cb: () => void) => {
				registeredCallback = cb;
			})
		} as unknown as Window["electronAPI"];

		const { result, rerender } = renderHook(() => useElectronBackup());

		const firstCallback = vi.fn();
		act(() => {
			result.current.registerQuitFlush(firstCallback);
		});
		rerender();

		const secondCallback = vi.fn();
		act(() => {
			result.current.registerQuitFlush(secondCallback);
		});
		rerender();

		expect(window.electronAPI.requestFlushBeforeQuit).toHaveBeenCalledTimes(1);

		registeredCallback?.();

		expect(firstCallback).not.toHaveBeenCalled();
		expect(secondCallback).toHaveBeenCalledTimes(1);
	});

	it("lets a quit-flush callback await a failed writeBackup without throwing, so the done-ack still fires", async () => {
		const writeBackup = vi.fn().mockResolvedValue({ ok: false, error: "EACCES: permission denied" });
		let registeredCallback: (() => void | Promise<void>) | undefined;
		window.electronAPI = {
			writeBackup,
			requestFlushBeforeQuit: vi.fn((cb: () => void | Promise<void>) => {
				registeredCallback = cb;
			})
		} as unknown as Window["electronAPI"];

		const { result } = renderHook(() => useElectronBackup());

		const quitFlushCallback = vi.fn(async () => {
			await result.current.writeBackup({ foo: "bar" });
		});
		act(() => {
			result.current.registerQuitFlush(quitFlushCallback);
		});

		await expect(registeredCallback?.()).resolves.not.toThrow();
		expect(quitFlushCallback).toHaveBeenCalledTimes(1);
	});

	describe("writeBackupDebounced", () => {
		// vi.setSystemTime() in the global test-setup.ts already puts vitest's
		// fake-timer machinery in a state where vi.useFakeTimers() throws, so the
		// real setTimeout/clearTimeout are spied on directly instead (same
		// workaround as electron/main.test.ts).
		let timeoutCallback: (() => void) | undefined;
		let setTimeoutSpy: ReturnType<typeof vi.spyOn>;

		beforeEach(() => {
			timeoutCallback = undefined;
			setTimeoutSpy = vi.spyOn(globalThis, "setTimeout").mockImplementation(((cb: () => void) => {
				timeoutCallback = cb;
				return 1 as unknown as NodeJS.Timeout;
			}) as typeof setTimeout);
		});

		afterEach(() => {
			setTimeoutSpy.mockRestore();
		});

		it("no-ops without throwing when window.electronAPI is absent", () => {
			const { result } = renderHook(() => useElectronBackup());

			expect(() => {
				act(() => {
					result.current.writeBackupDebounced({ foo: "bar" });
				});
			}).not.toThrow();
			expect(setTimeoutSpy).not.toHaveBeenCalled();
		});

		it("coalesces rapid repeated calls into a single write of the latest snapshot", () => {
			const writeBackup = vi.fn().mockResolvedValue({ ok: true });
			window.electronAPI = { writeBackup, requestFlushBeforeQuit: vi.fn() } as unknown as Window["electronAPI"];

			const { result } = renderHook(() => useElectronBackup());

			act(() => {
				result.current.writeBackupDebounced({ value: 1 });
				result.current.writeBackupDebounced({ value: 2 });
				result.current.writeBackupDebounced({ value: 3 });
			});

			// Only one timer scheduled for the whole burst.
			expect(setTimeoutSpy).toHaveBeenCalledTimes(1);
			expect(writeBackup).not.toHaveBeenCalled();

			timeoutCallback?.();

			expect(writeBackup).toHaveBeenCalledTimes(1);
			expect(writeBackup).toHaveBeenCalledWith(JSON.stringify({ value: 3 }));
		});

		it("clearDiskBackups drops a pending debounced write and clears the disk backups", async () => {
			const writeBackup = vi.fn().mockResolvedValue({ ok: true });
			const clearBackups = vi.fn().mockResolvedValue({ ok: true });
			window.electronAPI = { writeBackup, clearBackups, requestFlushBeforeQuit: vi.fn() } as unknown as Window["electronAPI"];
			const clearTimeoutSpy = vi.spyOn(globalThis, "clearTimeout");

			const { result } = renderHook(() => useElectronBackup());

			act(() => {
				result.current.writeBackupDebounced({ value: "old account data" });
			});

			let clearResult: unknown;
			await act(async () => {
				clearResult = await result.current.clearDiskBackups();
			});

			expect(clearTimeoutSpy).toHaveBeenCalled();
			expect(clearBackups).toHaveBeenCalledTimes(1);
			expect(clearResult).toEqual({ ok: true });

			// Even if the cancelled timer still fired, nothing is written.
			timeoutCallback?.();
			expect(writeBackup).not.toHaveBeenCalled();
			clearTimeoutSpy.mockRestore();
		});

		it("suppresses backup writes after clearDiskBackups until resumeBackups", async () => {
			const writeBackup = vi.fn().mockResolvedValue({ ok: true });
			const clearBackups = vi.fn().mockResolvedValue({ ok: true });
			window.electronAPI = { writeBackup, clearBackups, requestFlushBeforeQuit: vi.fn() } as unknown as Window["electronAPI"];

			const { result } = renderHook(() => useElectronBackup());

			await act(async () => {
				await result.current.clearDiskBackups();
			});

			// Quit-flush style immediate write and a debounced write are both dropped.
			await act(async () => {
				await result.current.writeBackup({ value: "old account data" });
				result.current.writeBackupDebounced({ value: "old account data" });
			});
			expect(writeBackup).not.toHaveBeenCalled();
			expect(setTimeoutSpy).not.toHaveBeenCalled();

			act(() => result.current.resumeBackups());
			await act(async () => {
				await result.current.writeBackup({ value: "guest data" });
			});
			expect(writeBackup).toHaveBeenCalledWith(JSON.stringify({ value: "guest data" }));
		});

		it("clearDiskBackups is a no-op success when window.electronAPI is absent", async () => {
			const { result } = renderHook(() => useElectronBackup());
			await expect(result.current.clearDiskBackups()).resolves.toEqual({ ok: true });
		});

		it("schedules a new timer for a call made after the previous debounce window fires", () => {
			const writeBackup = vi.fn().mockResolvedValue({ ok: true });
			window.electronAPI = { writeBackup, requestFlushBeforeQuit: vi.fn() } as unknown as Window["electronAPI"];

			const { result } = renderHook(() => useElectronBackup());

			act(() => {
				result.current.writeBackupDebounced({ value: 1 });
			});
			timeoutCallback?.();
			expect(writeBackup).toHaveBeenCalledTimes(1);

			act(() => {
				result.current.writeBackupDebounced({ value: 2 });
			});
			expect(setTimeoutSpy).toHaveBeenCalledTimes(2);

			timeoutCallback?.();
			expect(writeBackup).toHaveBeenCalledTimes(2);
			expect(writeBackup).toHaveBeenLastCalledWith(JSON.stringify({ value: 2 }));
		});
	});
});
