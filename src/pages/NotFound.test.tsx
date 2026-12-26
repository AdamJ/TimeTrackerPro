import { expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { PageTitleProvider } from "@/contexts/PageTitleContext";
import { usePageTitle } from "@/hooks/usePageTitle";
import NotFound from "@/pages/NotFound";

const Heading = () => <h1>{usePageTitle().title}</h1>;

// The page heading was empty, above a second one that said only "404".
it("names the page in its one heading, and links to the Dashboard", () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  render(
    <MemoryRouter>
      <PageTitleProvider>
        <Heading />
        <NotFound />
      </PageTitleProvider>
    </MemoryRouter>,
  );
  expect(screen.getByRole("heading")).toHaveTextContent("Page not found");
  expect(screen.getByRole("link", { name: "Go to the Dashboard" })).toHaveAttribute("href", "/");
});
