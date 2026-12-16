// src/components/SummaryOutput.test.tsx
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor, act } from "@testing-library/react";
import SummaryOutput from "@/components/SummaryOutput";

vi.mock("@/components/MarkdownDisplay", () => ({
	MarkdownDisplay: ({ content }: { content: string }) => (
		<div data-testid="markdown-display">{content}</div>
	),
}));

const defaultProps = {
	summary: "This is a **test** summary.",
	weekLabel: "Jan 11 – Jan 17, 2026",
	onUpdate: vi.fn(),
	onRegenerate: vi.fn(),
};

describe("SummaryOutput", () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	it("renders a textarea in edit mode by default", () => {
		render(<SummaryOutput {...defaultProps} />);
		expect(screen.getByRole("textbox")).toBeInTheDocument();
		expect(screen.queryByTestId("markdown-display")).not.toBeInTheDocument();
	});

	it("switches to preview mode and renders MarkdownDisplay", () => {
		render(<SummaryOutput {...defaultProps} />);
		fireEvent.click(screen.getByRole("button", { name: /preview/i }));
		expect(screen.getByTestId("markdown-display")).toBeInTheDocument();
		expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
	});

	it("switches back to edit mode from preview", () => {
		render(<SummaryOutput {...defaultProps} />);
		fireEvent.click(screen.getByRole("button", { name: /preview/i }));
		fireEvent.click(screen.getByRole("button", { name: /^edit$/i }));
		expect(screen.getByRole("textbox")).toBeInTheDocument();
	});

	it("calls onUpdate when the textarea value changes", () => {
		render(<SummaryOutput {...defaultProps} />);
		fireEvent.change(screen.getByRole("textbox"), {
			target: { value: "updated text" },
		});
		expect(defaultProps.onUpdate).toHaveBeenCalledWith("updated text");
	});

	it("calls onRegenerate when the regenerate button is clicked", () => {
		render(<SummaryOutput {...defaultProps} />);
		fireEvent.click(screen.getByRole("button", { name: /regenerate/i }));
		expect(defaultProps.onRegenerate).toHaveBeenCalledTimes(1);
	});

	it("calls window.print when the print button is clicked", () => {
		const printSpy = vi.spyOn(window, "print").mockImplementation(() => {});
		render(<SummaryOutput {...defaultProps} />);
		fireEvent.click(screen.getByRole("button", { name: /print/i }));
		expect(printSpy).toHaveBeenCalledTimes(1);
		printSpy.mockRestore();
	});

	it("triggers a file download with a slugified filename when download button is clicked", () => {
		const createObjectURLSpy = vi
			.spyOn(URL, "createObjectURL")
			.mockReturnValue("blob:test");
		vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});

		// Spy on createElement to capture the anchor's download attribute
		const anchors: HTMLAnchorElement[] = [];
		const originalCreate = document.createElement.bind(document);
		const createSpy = vi.spyOn(document, "createElement").mockImplementation((tag: string) => {
			const el = originalCreate(tag);
			if (tag === "a") anchors.push(el as HTMLAnchorElement);
			return el;
		});

		render(<SummaryOutput {...defaultProps} />);
		fireEvent.click(screen.getByRole("button", { name: /download summary as text file/i }));

		expect(createObjectURLSpy).toHaveBeenCalledWith(expect.any(Blob));
		expect(anchors.length).toBeGreaterThan(0);
		expect(anchors[0].download).toBe("summary-jan-11-jan-17-2026.txt");

		createObjectURLSpy.mockRestore();
		createSpy.mockRestore();
	});

	it("downloads a Markdown file from the .md button", () => {
		const createObjectURLSpy = vi
			.spyOn(URL, "createObjectURL")
			.mockReturnValue("blob:test");
		vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
		const anchors: HTMLAnchorElement[] = [];
		const originalCreate = document.createElement.bind(document);
		const createSpy = vi.spyOn(document, "createElement").mockImplementation((tag: string) => {
			const el = originalCreate(tag);
			if (tag === "a") anchors.push(el as HTMLAnchorElement);
			return el;
		});

		render(<SummaryOutput {...defaultProps} />);
		fireEvent.click(screen.getByRole("button", { name: /download summary as markdown file/i }));

		expect(anchors[0].download).toBe("summary-jan-11-jan-17-2026.md");
		const blob = createObjectURLSpy.mock.calls[0][0] as Blob;
		expect(blob.type).toBe("text/markdown");

		createObjectURLSpy.mockRestore();
		createSpy.mockRestore();
	});

	it("opens in preview mode when defaultMode is preview", () => {
		render(<SummaryOutput {...defaultProps} defaultMode="preview" />);
		expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
		expect(screen.getByTestId("markdown-display")).toBeInTheDocument();
	});

	it("mounts a rendered print copy in <body> only while printing", () => {
		// An earlier print test never fires afterprint, so clear its leftover class
		document.body.classList.remove("print-summary-mode");
		let afterPrint: (() => void) | undefined;
		const printSpy = vi.spyOn(window, "print").mockImplementation(() => {
			expect(document.body.classList.contains("print-summary-mode")).toBe(true);
			expect(document.body.querySelector(":scope > .summary-print-portal")).not.toBeNull();
		});
		const originalAdd = window.addEventListener.bind(window);
		const addListener = vi.spyOn(window, "addEventListener").mockImplementation(((
			type: string,
			listener: EventListenerOrEventListenerObject,
			options?: boolean | AddEventListenerOptions
		) => {
			if (type === "afterprint") afterPrint = listener as () => void;
			else originalAdd(type, listener, options);
		}) as typeof window.addEventListener);

		render(<SummaryOutput {...defaultProps} />);
		expect(document.querySelector(".summary-print-portal")).toBeNull();
		fireEvent.click(screen.getByRole("button", { name: /print/i }));
		expect(printSpy).toHaveBeenCalledTimes(1);

		act(() => afterPrint?.());
		expect(document.body.classList.contains("print-summary-mode")).toBe(false);
		expect(document.querySelector(".summary-print-portal")).toBeNull();

		printSpy.mockRestore();
		addListener.mockRestore();
	});

	describe("share / copy button", () => {
		afterEach(() => {
			delete (navigator as unknown as { share?: unknown }).share;
		});

		it("renders a Share button and calls navigator.share when the Web Share API is available", () => {
			const shareMock = vi.fn().mockResolvedValue(undefined);
			Object.defineProperty(navigator, "share", { value: shareMock, configurable: true });

			render(<SummaryOutput {...defaultProps} />);
			expect(screen.queryByRole("button", { name: /^copy$/i })).not.toBeInTheDocument();
			fireEvent.click(screen.getByRole("button", { name: /^share$/i }));

			expect(shareMock).toHaveBeenCalledWith({
				title: `Summary — ${defaultProps.weekLabel}`,
				text: defaultProps.summary,
			});
		});

		it("falls back to clipboard copy when the Web Share API is unavailable", async () => {
			delete (navigator as unknown as { share?: unknown }).share;
			const writeTextMock = vi.fn().mockResolvedValue(undefined);
			Object.defineProperty(navigator, "clipboard", {
				value: { writeText: writeTextMock },
				configurable: true,
			});

			render(<SummaryOutput {...defaultProps} />);
			expect(screen.queryByRole("button", { name: /^share$/i })).not.toBeInTheDocument();
			fireEvent.click(screen.getByRole("button", { name: /^copy$/i }));

			await waitFor(() => expect(writeTextMock).toHaveBeenCalledWith(defaultProps.summary));
			expect(await screen.findByText(/copied/i)).toBeInTheDocument();
		});

		it("falls back to clipboard copy when navigator.share rejects with a non-abort error", async () => {
			const shareMock = vi.fn().mockRejectedValue(new Error("share failed"));
			Object.defineProperty(navigator, "share", { value: shareMock, configurable: true });
			const writeTextMock = vi.fn().mockResolvedValue(undefined);
			Object.defineProperty(navigator, "clipboard", {
				value: { writeText: writeTextMock },
				configurable: true,
			});

			render(<SummaryOutput {...defaultProps} />);
			fireEvent.click(screen.getByRole("button", { name: /^share$/i }));

			await waitFor(() => expect(writeTextMock).toHaveBeenCalledWith(defaultProps.summary));
		});

		it("does not fall back to clipboard copy when the user cancels the native share sheet", async () => {
			const abortError = new DOMException("cancelled", "AbortError");
			const shareMock = vi.fn().mockRejectedValue(abortError);
			Object.defineProperty(navigator, "share", { value: shareMock, configurable: true });
			const writeTextMock = vi.fn().mockResolvedValue(undefined);
			Object.defineProperty(navigator, "clipboard", {
				value: { writeText: writeTextMock },
				configurable: true,
			});

			render(<SummaryOutput {...defaultProps} />);
			fireEvent.click(screen.getByRole("button", { name: /^share$/i }));

			await waitFor(() => expect(shareMock).toHaveBeenCalledTimes(1));
			expect(writeTextMock).not.toHaveBeenCalled();
		});
	});

	describe("templated print document", () => {
		const printMeta = {
			title: "Weekly Report",
			client: "Acme Corp",
			project: "Website Redesign",
			period: "Jan 11 – Jan 17, 2026",
			author: "Adam Jolicoeur",
			role: "Lead Product Designer",
		};

		beforeEach(() => {
			// An earlier print test never fires afterprint, so clear its leftover class
			document.body.classList.remove("print-summary-mode");
		});

		it("prints only the templated report document with the standard header", () => {
			const printSpy = vi.spyOn(window, "print").mockImplementation(() => {});
			render(<SummaryOutput {...defaultProps} printMeta={printMeta} />);
			fireEvent.click(screen.getByRole("button", { name: /print/i }));

			const portal = document.body.querySelector(".summary-print-portal");
			expect(portal).not.toBeNull();
			expect(portal!.querySelector(".report-print-title")?.textContent).toBe("Weekly Report");
			expect(portal!.querySelector(".report-print-client")?.textContent).toBe("Acme Corp");
			const metaText = portal!.querySelector(".report-print-meta")?.textContent ?? "";
			expect(metaText).toContain("Period");
			expect(metaText).toContain("Jan 11 – Jan 17, 2026");
			expect(metaText).toContain("Prepared by");
			expect(metaText).toContain("Adam Jolicoeur");
			expect(metaText).toContain("Role");
			expect(metaText).toContain("Lead Product Designer");
			expect(metaText).toContain("Project");
			expect(metaText).toContain("Website Redesign");

			printSpy.mockRestore();
			act(() => {
				window.dispatchEvent(new Event("afterprint"));
			});
			expect(document.body.classList.contains("print-summary-mode")).toBe(false);
			expect(document.querySelector(".summary-print-portal")).toBeNull();
		});

		it("strips the generated title block so the standard header is the only title", () => {
			const printSpy = vi.spyOn(window, "print").mockImplementation(() => {});
			const generated = [
				"# Website Redesign weekly report",
				"",
				"**Jan 11 – Jan 17, 2026** · Adam Jolicoeur, Lead Product Designer",
				"",
				"## Overview",
				"",
				"Shipped the new marketing site.",
				"",
			].join("\n");
			render(
				<SummaryOutput {...defaultProps} summary={generated} printMeta={printMeta} />
			);
			fireEvent.click(screen.getByRole("button", { name: /print/i }));

			const body = screen.getByTestId("markdown-display").textContent ?? "";
			expect(body).toContain("## Overview");
			expect(body).not.toContain("weekly report");
			expect(body).not.toContain("Adam Jolicoeur, Lead Product Designer");

			printSpy.mockRestore();
			act(() => {
				window.dispatchEvent(new Event("afterprint"));
			});
		});

		it("names the printout after the report type, client, and period", () => {
			const originalTitle = document.title;
			const printSpy = vi
				.spyOn(window, "print")
				.mockImplementation(() => {
					expect(document.title).toBe("Weekly Report — Acme Corp — Jan 11 – Jan 17, 2026");
				});
			render(<SummaryOutput {...defaultProps} printMeta={printMeta} />);
			fireEvent.click(screen.getByRole("button", { name: /print/i }));
			expect(printSpy).toHaveBeenCalledTimes(1);

			act(() => {
				window.dispatchEvent(new Event("afterprint"));
			});
			expect(document.title).toBe(originalTitle);
			printSpy.mockRestore();
		});

		it("prints the templated document for browser print shortcuts (beforeprint)", () => {
			render(<SummaryOutput {...defaultProps} printMeta={printMeta} />);
			expect(document.querySelector(".summary-print-portal")).toBeNull();

			act(() => {
				window.dispatchEvent(new Event("beforeprint"));
			});
			expect(document.body.classList.contains("print-summary-mode")).toBe(true);
			expect(
				document.body.querySelector(".summary-print-portal .report-print-title")?.textContent
			).toBe("Weekly Report");

			act(() => {
				window.dispatchEvent(new Event("afterprint"));
			});
			expect(document.body.classList.contains("print-summary-mode")).toBe(false);
			expect(document.querySelector(".summary-print-portal")).toBeNull();
		});
	});
});
