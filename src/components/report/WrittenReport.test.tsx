import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { WrittenReport } from "@/components/report/WrittenReport";

const props = {
  report: {
    text: "This is a **test** report.",
    weekLabel: "Jan 11 – Jan 17, 2026",
    generatedAt: "2026-01-18T12:00:00.000Z",
  },
  name: "Team update",
  isStored: true,
  onChange: vi.fn(),
  onDelete: vi.fn(),
  printMeta: {
    title: "Weekly Report",
    client: "Acme Corp",
    project: "Website Redesign",
    period: "Jan 11 – Jan 17, 2026",
    author: "Sam Rivera",
    role: "Product designer",
  },
};
const editor = () => screen.getByRole("textbox", { name: "Edit team update" });
const chooseMore = async (name: string) => {
  await userEvent.click(screen.getByRole("button", { name: "More actions for this team update" }));
  await userEvent.click(await screen.findByRole("menuitem", { name }));
};
const portal = () => document.body.querySelector(":scope > .summary-print-portal");

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
});
afterEach(() => {
  act(() => {
    window.dispatchEvent(new Event("afterprint"));
  });
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  delete (navigator as unknown as { share?: unknown }).share;
});

describe("WrittenReport", () => {
  it("shows the formatted report and when it was saved", () => {
    render(<WrittenReport {...props} />);
    expect(screen.getByText("test").tagName).toBe("STRONG");
    expect(screen.getByText(/^Saved/)).toHaveTextContent("Saved Jan 18");
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  });

  it("says when the report couldn't be saved", () => {
    render(<WrittenReport {...props} isStored={false} />);
    expect(screen.getByText("Not saved. This device is out of room.")).toBeInTheDocument();
  });

  it("puts the focus in the text on Edit, and saves on Done", async () => {
    render(<WrittenReport {...props} />);
    await userEvent.click(screen.getByRole("button", { name: "Edit" }));
    expect(editor()).toHaveFocus();
    fireEvent.change(editor(), { target: { value: "Changed" } });
    expect(props.onChange).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Done" }));
    expect(props.onChange).toHaveBeenCalledExactlyOnceWith("Changed");
    expect(screen.getByText("Changed")).toBeInTheDocument();
  });

  it("saves shortly after typing stops", () => {
    vi.useFakeTimers();
    try {
      render(<WrittenReport {...props} />);
      fireEvent.click(screen.getByRole("button", { name: "Edit" }));
      fireEvent.change(editor(), { target: { value: "One" } });
      fireEvent.change(editor(), { target: { value: "Two" } });
      act(() => vi.advanceTimersByTime(1000));
      expect(props.onChange).toHaveBeenCalledExactlyOnceWith("Two");
    } finally {
      vi.useRealTimers();
    }
  });

  it("saves the last edit when the page is left right away", () => {
    const { unmount } = render(<WrittenReport {...props} />);
    fireEvent.click(screen.getByRole("button", { name: "Edit" }));
    fireEvent.change(editor(), { target: { value: "Last words" } });
    unmount();
    expect(props.onChange).toHaveBeenCalledExactlyOnceWith("Last words");
  });

  it("deletes from the menu", async () => {
    render(<WrittenReport {...props} />);
    await chooseMore("Delete this report");
    await waitFor(() => expect(props.onDelete).toHaveBeenCalledTimes(1));
  });

  it.each([
    ["Download as text", "report-jan-11-jan-17-2026.txt", "text/plain"],
    ["Download as Markdown", "report-jan-11-jan-17-2026.md", "text/markdown"],
  ])("%s", async (item, fileName, type) => {
    const createUrl = vi.fn((_blob: Blob) => "blob:test");
    vi.stubGlobal("URL", Object.assign(URL, { createObjectURL: createUrl, revokeObjectURL: vi.fn() }));
    let downloaded = "";
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
      downloaded = this.download;
    });
    render(<WrittenReport {...props} />);
    await chooseMore(item);
    expect(downloaded).toBe(fileName);
    expect(createUrl.mock.calls[0][0].type).toBe(type);
  });
});

describe("copy and share", () => {
  const stubClipboard = () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    return writeText;
  };
  const stubShare = (share: ReturnType<typeof vi.fn>) =>
    Object.defineProperty(navigator, "share", { value: share, configurable: true });

  it("copies the text and says so", async () => {
    render(<WrittenReport {...props} />);
    const writeText = stubClipboard();
    fireEvent.click(screen.getByRole("button", { name: "Copy" }));
    expect(await screen.findByRole("button", { name: "Copied" })).toBeInTheDocument();
    expect(writeText).toHaveBeenCalledWith(props.report.text);
    expect(screen.getByRole("status")).toHaveTextContent("Copied");
  });

  it("offers the share sheet where there is one, and copies when it fails", async () => {
    const share = vi.fn().mockRejectedValue(new Error("failed"));
    stubShare(share);
    render(<WrittenReport {...props} />);
    await chooseMore("Share");
    expect(share).toHaveBeenCalledWith({ title: "Team update, Jan 11 – Jan 17, 2026", text: props.report.text });
    expect(await screen.findByRole("button", { name: "Copied" })).toBeInTheDocument();
  });

  it("does nothing more when the share sheet is closed", async () => {
    const share = vi.fn().mockRejectedValue(new DOMException("cancelled", "AbortError"));
    stubShare(share);
    render(<WrittenReport {...props} />);
    await chooseMore("Share");
    const writeText = stubClipboard();
    await act(async () => undefined);
    expect(share).toHaveBeenCalledTimes(1);
    expect(writeText).not.toHaveBeenCalled();
  });
});

const openPrintOptions = () => fireEvent.click(screen.getByRole("button", { name: "Print or PDF" }));
const printReport = (toggled: string[] = []) => {
  openPrintOptions();
  for (const name of toggled) fireEvent.click(screen.getByRole("checkbox", { name }));
  fireEvent.click(screen.getByRole("button", { name: "Print" }));
};

describe("printing", () => {
  it("prints only the report document, under the standard header, and names the PDF", () => {
    const originalTitle = document.title;
    const print = vi.spyOn(window, "print").mockImplementation(() => {
      expect(document.body).toHaveClass("print-summary-mode");
      expect(document.title).toBe("Weekly Report — Acme Corp — Jan 11 – Jan 17, 2026");
    });
    render(<WrittenReport {...props} />);
    expect(portal()).toBeNull();
    printReport(["Client"]);
    expect(print).toHaveBeenCalledTimes(1);

    expect(portal()?.querySelector(".report-print-title")).toHaveTextContent("Weekly Report");
    expect(portal()?.querySelector(".report-print-client")).toHaveTextContent("Acme Corp");
    const meta = portal()?.querySelector(".report-print-meta");
    for (const text of ["Period", "Jan 11 – Jan 17, 2026", "Sam Rivera", "Product designer", "Website Redesign"]) {
      expect(meta).toHaveTextContent(text);
    }

    act(() => {
      window.dispatchEvent(new Event("afterprint"));
    });
    expect(document.body).not.toHaveClass("print-summary-mode");
    expect(document.title).toBe(originalTitle);
    expect(portal()).toBeNull();
  });

  it("leaves out the generated title, so the header is the only one", () => {
    const text = "# Website Redesign weekly report\n\n**Jan 11 – Jan 17, 2026** · Sam Rivera\n\n## Overview\n\nShipped it.";
    vi.spyOn(window, "print").mockImplementation(() => undefined);
    render(<WrittenReport {...props} report={{ ...props.report, text }} />);
    printReport();
    expect(portal()).toHaveTextContent("Shipped it.");
    expect(portal()).not.toHaveTextContent("Website Redesign weekly report");
  });

  it("prints the same document for the browser's own shortcut", () => {
    render(<WrittenReport {...props} />);
    act(() => {
      window.dispatchEvent(new Event("beforeprint"));
    });
    expect(portal()?.querySelector(".report-print-title")).toHaveTextContent("Weekly Report");
  });

  it("keeps bullets and numbers, and adds no gaps between list items", () => {
    const style = document.createElement("style");
    const printCss = readFileSync(resolve(__dirname, "../../../public/print.css"), "utf8").replace(/@media print/g, "@media screen");
    // Tailwind's reset, which the print styles have to undo.
    style.textContent = `ol, ul { list-style: none; } ${printCss}`;
    try {
      vi.spyOn(window, "print").mockImplementation(() => undefined);
      render(<WrittenReport {...props} report={{ ...props.report, text: "- One\n- Two\n\n1. First" }} />);
      printReport();
      // Added last, because the print styles hide buttons.
      document.head.append(style);
      const listStyle = (selector: string) => {
        const { listStyle: all, listStyleType: type } = getComputedStyle(portal()!.querySelector(selector)!);
        return `${all} ${type}`;
      };
      expect(listStyle("ul")).toContain("disc");
      expect(listStyle("ol")).toContain("decimal");
      // `whitespace-pre-wrap` prints the line breaks between items as empty lines.
      expect(portal()!.querySelector(".summary-print-markdown")).not.toHaveClass("whitespace-pre-wrap");
    } finally {
      style.remove();
    }
  });

  it("leaves the client out unless it's picked, also from the file name", () => {
    const print = vi.spyOn(window, "print").mockImplementation(() => {
      expect(document.title).toBe("Weekly Report — Jan 11 – Jan 17, 2026");
    });
    render(<WrittenReport {...props} />);
    openPrintOptions();
    expect(screen.getByRole("checkbox", { name: "Client" })).not.toBeChecked();
    expect(screen.getByRole("checkbox", { name: "Period" })).toBeChecked();
    fireEvent.click(screen.getByRole("button", { name: "Print" }));
    expect(print).toHaveBeenCalledTimes(1);
    expect(portal()).not.toHaveTextContent("Acme Corp");
  });

  it("leaves out a section, keeps the saved report whole, and remembers it for the browser's shortcut", () => {
    vi.spyOn(window, "print").mockImplementation(() => undefined);
    const report = { ...props.report, text: "## Overview\n\nShipped it.\n\n## Time by project\n\n- Website: 4h" };
    const { unmount } = render(<WrittenReport {...props} report={report} />);
    printReport(["Time by project"]);
    expect(portal()).toHaveTextContent("Shipped it.");
    expect(portal()).not.toHaveTextContent("Website: 4h");
    act(() => {
      window.dispatchEvent(new Event("afterprint"));
    });
    expect(screen.getByRole("heading", { name: "Time by project" })).toBeInTheDocument();
    expect(props.onChange).not.toHaveBeenCalled();
    unmount();

    render(<WrittenReport {...props} report={report} />);
    act(() => {
      window.dispatchEvent(new Event("beforeprint"));
    });
    expect(portal()).toHaveTextContent("Shipped it.");
    expect(portal()).not.toHaveTextContent("Website: 4h");
  });

  it("prints nothing and forgets the choices on Cancel", () => {
    const print = vi.spyOn(window, "print").mockImplementation(() => undefined);
    render(<WrittenReport {...props} />);
    openPrintOptions();
    fireEvent.click(screen.getByRole("checkbox", { name: "Role" }));
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(print).not.toHaveBeenCalled();
    openPrintOptions();
    expect(screen.getByRole("checkbox", { name: "Role" })).toBeChecked();
  });
});
