import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, it, expect } from "vitest";
import { render } from "@testing-library/react";
import { MarkdownDisplay } from "@/components/MarkdownDisplay";

describe("MarkdownDisplay", () => {
  it("styles inline code and fenced blocks differently", () => {
    const { container } = render(
      <MarkdownDisplay content={"Use `code` inline.\n\n```ts\nconst x = 1;\n```"} />
    );
    const inline = container.querySelector("p code");
    const block = container.querySelector("pre code");
    expect(inline).not.toBeNull();
    expect(block).not.toBeNull();
    expect(inline?.className).toContain("border");
    expect(block?.className).toContain("overflow-x-auto");
  });

  it("shows bullets and numbers, boxes without bullets, and no extra gaps", () => {
    const css = readFileSync(resolve(__dirname, "../styles/markdown.css"), "utf8");
    const style = document.createElement("style");
    // Tailwind's reset, which these styles have to undo. jsdom ignores layers, so that wrapper goes.
    style.textContent = `ol, ul { list-style: none; } ${css.replace("@layer components {", "").replace(/\}\s*$/, "")}`;
    document.head.append(style);
    try {
      const { container } = render(<MarkdownDisplay content={"- One\n\n1. First\n\n- [ ] Open\n- [x] Done"} />);
      const listStyle = (selector: string) => {
        const { listStyle: all, listStyleType: type } = getComputedStyle(container.querySelector(selector)!);
        return `${all} ${type}`;
      };
      expect(listStyle("ul")).toContain("disc");
      expect(listStyle("ol")).toContain("decimal");
      expect(listStyle(".task-list-item")).toContain("none");
      // `whitespace-pre-wrap` shows the line breaks between items as empty lines.
      expect(container.querySelector("[data-slot=markdown]")).not.toHaveClass("whitespace-pre-wrap");
    } finally {
      style.remove();
    }
  });

  it("names the boxes of a checklist", () => {
    const { getAllByRole } = render(<MarkdownDisplay content={"- [ ] Open\n- [x] Sent"} />);
    const boxes = getAllByRole("checkbox", { name: "Done" });
    expect(boxes).toHaveLength(2);
    expect(boxes[0]).not.toBeChecked();
    expect(boxes[1]).toBeChecked();
  });
});
