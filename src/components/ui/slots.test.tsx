import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverTrigger } from "@/components/ui/popover";

// src/styles/primitives.css selects parts by these attributes, so losing one
// drops the styling without any other error.
describe("styling hooks", () => {
  it("names the button, with its variant and size", () => {
    render(<Button>Save</Button>);
    const button = screen.getByRole("button");
    expect(button).toHaveAttribute("data-slot", "button");
    expect(button).toHaveAttribute("data-variant", "default");
    expect(button).toHaveAttribute("data-size", "default");
  });

  it("keeps the button's hook when a trigger wraps it", () => {
    render(
      <Popover>
        <PopoverTrigger asChild>
          <Button variant="outline" size="sm">Filter</Button>
        </PopoverTrigger>
      </Popover>
    );
    const button = screen.getByRole("button");
    expect(button).toHaveAttribute("data-slot", "button");
    expect(button).toHaveAttribute("data-variant", "outline");
    expect(button).toHaveAttribute("data-size", "sm");
  });

  it("names the dialog and its parts", () => {
    render(
      <Dialog open>
        <DialogContent aria-describedby={undefined}>
          <DialogHeader data-testid="header">
            <DialogTitle>Edit</DialogTitle>
          </DialogHeader>
          <DialogFooter data-testid="footer" />
        </DialogContent>
      </Dialog>
    );
    expect(screen.getByRole("dialog")).toHaveAttribute("data-slot", "dialog-content");
    expect(screen.getByTestId("header")).toHaveAttribute("data-slot", "dialog-header");
    expect(screen.getByRole("heading")).toHaveAttribute("data-slot", "dialog-title");
    expect(screen.getByTestId("footer")).toHaveAttribute("data-slot", "dialog-footer");
    expect(document.querySelector("[data-slot=dialog-overlay]")).toBeInTheDocument();
  });

  it("names the alert dialog and styles its action as a button", () => {
    render(
      <AlertDialog open>
        <AlertDialogContent>
          <AlertDialogTitle>Delete?</AlertDialogTitle>
          <AlertDialogDescription>This can't be undone.</AlertDialogDescription>
          <AlertDialogAction>Delete</AlertDialogAction>
        </AlertDialogContent>
      </AlertDialog>
    );
    expect(screen.getByRole("alertdialog")).toHaveAttribute("data-slot", "alert-dialog-content");
    expect(screen.getByRole("button", { name: "Delete" })).toHaveAttribute("data-slot", "button");
  });

  it("names the badge, input, and label", () => {
    render(
      <>
        <Badge variant="outline">New</Badge>
        <Label htmlFor="name">Name</Label>
        <Input id="name" />
      </>
    );
    expect(screen.getByText("New")).toHaveAttribute("data-slot", "badge");
    expect(screen.getByText("Name")).toHaveAttribute("data-slot", "label");
    expect(screen.getByLabelText("Name")).toHaveAttribute("data-slot", "input");
  });
});
