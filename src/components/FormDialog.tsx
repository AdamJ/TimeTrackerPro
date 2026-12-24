import React from "react";
import { Loader2 } from "lucide-react";
import { ReturnFocus } from "@/components/ReturnFocus";
import { cn } from "@/lib/util";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface FormDialogProps {
  open: boolean;
  /** Called when the dialog is dismissed (Cancel, Escape, the Close button, or clicking outside). */
  onClose: () => void;
  title: string;
  description: string;
  submitLabel: string;
  /** Shown before the submit label. */
  submitIcon?: React.ReactNode;
  /** Decorative art behind the title, edge to edge. Styled in `src/styles/form-dialog.css`. */
  cover?: React.ReactNode;
  /**
   * A title bar above fields that scroll on their own, so the title, Close, and the buttons stay put.
   * The description is then for screen readers only. Styled in `src/styles/entity-form.css`.
   */
  titleBar?: boolean;
  /** Room for two columns of fields. Goes with `titleBar`. */
  wide?: boolean;
  submitDisabled?: boolean;
  /** While true both buttons are disabled and the submit button shows a spinner and `submittingLabel`. */
  isSubmitting?: boolean;
  submittingLabel?: string;
  /** An extra footer action, such as Delete. Rendered first, so on phones it ends up last (furthest from the submit button). */
  secondaryAction?: React.ReactNode;
  /** Called when the form is submitted (Enter in a field, or the submit button). */
  onSubmit: () => void | Promise<void>;
  /** Put focus on the dialog itself instead of a field, so phones open the form without the keyboard. */
  openWithoutFieldFocus?: boolean;
  children: React.ReactNode;
}

/**
 * The shell every form dialog lives in (task forms and the project, client, and category forms): a modal dialog (full screen on phones,
 * centered from md up) wrapping a real <form> with Cancel and a submit button
 * pinned to the bottom. Used by every create/edit form.
 */
export const FormDialog: React.FC<FormDialogProps> = ({
  open,
  onClose,
  title,
  description,
  submitLabel,
  submitIcon,
  cover,
  titleBar = false,
  wide = false,
  submitDisabled = false,
  isSubmitting = false,
  submittingLabel = "Saving...",
  secondaryAction,
  onSubmit,
  openWithoutFieldFocus = false,
  children,
}) => {
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void onSubmit();
  };

  const focusDialog = (e: Event) => {
    e.preventDefault();
    (e.currentTarget as HTMLElement).focus();
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent
        data-cover={cover ? "" : undefined}
        data-title-bar={titleBar ? "" : undefined}
        className={cn(
          "md:max-h-[90dvh] md:max-w-xl md:overflow-y-auto",
          cover && "md:max-w-[37.5rem] md:p-7",
          titleBar &&
            "gap-0 overflow-hidden p-0 md:flex md:max-h-[calc(100dvh-1.5rem)] md:max-w-[37.5rem] md:overflow-hidden md:p-0",
          titleBar && wide && "md:max-w-[48.75rem]"
        )}
        onOpenAutoFocus={openWithoutFieldFocus ? focusDialog : undefined}
      >
        <ReturnFocus />
        {cover ? (
          <div data-slot="form-cover">
            {cover}
            <div data-slot="form-cover-text">
              <DialogTitle className="text-(length:--form-cover-title) leading-[1.15]">{title}</DialogTitle>
              <DialogDescription data-slot="form-cover-description">{description}</DialogDescription>
            </div>
          </div>
        ) : (
          <DialogHeader className={titleBar ? "space-y-0 text-left" : undefined}>
            <DialogTitle className={titleBar ? "text-2xl leading-[1.2] tracking-normal" : undefined}>{title}</DialogTitle>
            <DialogDescription className={titleBar ? "sr-only" : undefined}>{description}</DialogDescription>
          </DialogHeader>
        )}
        {/* noValidate: the fields validate themselves and explain errors inline,
            instead of the browser's own pop-up bubbles. On phones the form fills the
            screen so the footer sits at the bottom: an error message appearing on
            blur must not move the submit button out from under a tap. */}
        <form
          onSubmit={handleSubmit}
          noValidate
          className={
            titleBar
              ? "flex min-h-0 flex-1 flex-col"
              : "flex flex-1 flex-col gap-3 md:block md:flex-none md:space-y-3"
          }
        >
          {titleBar ? <div data-slot="form-fields">{children}</div> : children}
          <DialogFooter className={titleBar ? "static m-0 gap-3 border-t p-0 sm:space-x-0" : undefined}>
            {secondaryAction}
            <Button
              type="button"
              variant="outline"
              // same reason as the submit button: don't blur (and validate) the field on press
              onMouseDown={(e) => e.preventDefault()}
              onClick={onClose}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={submitDisabled || isSubmitting}
              // Pressing the button must not blur the focused field: blur validation would
              // show an error and shift the layout before the click lands (the press and
              // release of a real click are 50-150ms apart), losing the first tap or click.
              // Submitting validates anyway and focuses the first invalid field.
              onMouseDown={(e) => e.preventDefault()}
            >
              {isSubmitting ? <Loader2 aria-hidden="true" className="mr-2 h-4 w-4 animate-spin" /> : submitIcon}
              {isSubmitting ? submittingLabel : submitLabel}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
