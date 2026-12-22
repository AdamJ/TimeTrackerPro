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
});
