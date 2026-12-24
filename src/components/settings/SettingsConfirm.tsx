import React, { useRef } from "react";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";

interface SettingsConfirmProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description: string;
  action: string;
  /** Return false to keep the dialog open. */
  onConfirm: () => boolean | void;
  /** Takes the focus when what opened the dialog is gone. */
  fallbackRef: React.RefObject<HTMLElement | null>;
  children?: React.ReactNode;
}

/** Asks before something is deleted. */
export const SettingsConfirm: React.FC<SettingsConfirmProps> = ({
  open,
  onClose,
  title,
  description,
  action,
  onConfirm,
  fallbackRef,
  children,
}) => {
  const openerRef = useRef<Element | null>(null);

  return (
    <AlertDialog open={open} onOpenChange={(next) => !next && onClose()}>
      <AlertDialogContent
        onOpenAutoFocus={() => {
          openerRef.current = document.activeElement;
        }}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          const opener = openerRef.current;
          const target =
            opener instanceof HTMLElement && opener.isConnected && opener !== document.body
              ? opener
              : fallbackRef.current;
          target?.focus();
        }}
      >
        <form
          noValidate
          className="contents"
          onSubmit={(event) => {
            event.preventDefault();
            if (onConfirm() !== false) onClose();
          }}
        >
          <AlertDialogHeader>
            <AlertDialogTitle>{title}</AlertDialogTitle>
            <AlertDialogDescription>{description}</AlertDialogDescription>
          </AlertDialogHeader>
          {children}
          <AlertDialogFooter>
            <AlertDialogCancel type="button">Cancel</AlertDialogCancel>
            <Button type="submit" variant="destructive">
              {action}
            </Button>
          </AlertDialogFooter>
        </form>
      </AlertDialogContent>
    </AlertDialog>
  );
};
