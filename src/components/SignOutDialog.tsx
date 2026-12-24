import React, { useId, useState } from "react";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";

interface SignOutDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSignOut: (keepLocalCopy: boolean) => void;
  isSigningOut: boolean;
  /** The last changes couldn't be saved to the account. */
  saveFailed: boolean;
}

const SignOutChoices: React.FC<Pick<SignOutDialogProps, "onSignOut" | "isSigningOut" | "saveFailed">> = ({
  onSignOut,
  isSigningOut,
  saveFailed
}) => {
  const id = useId();
  // Off each time the dialog opens: nothing stays here unless it's asked for.
  const [keepsCopy, setKeepsCopy] = useState(false);

  return (
    <>
      <AlertDialogHeader>
        <AlertDialogTitle>Sign out of Timetraked?</AlertDialogTitle>
        <AlertDialogDescription>
          Your time stays in your account. Weekly reports and their notes are kept only on this
          device, so signing out deletes them.
        </AlertDialogDescription>
      </AlertDialogHeader>
      <div className="flex items-start gap-3">
        {/* The clear area around the box makes a 44px target. */}
        <Checkbox
          id={id}
          className="relative mt-3 block size-5 rounded-[5px] after:absolute after:-inset-3 after:content-['']"
          checked={keepsCopy}
          onCheckedChange={(checked) => setKeepsCopy(checked === true)}
          aria-describedby={`${id}-hint`}
        />
        <div className="flex-1">
          <Label htmlFor={id} className="block pt-3 pb-1 leading-5">
            Keep a copy of my time on this device
          </Label>
          <p id={`${id}-hint`} className="text-sm text-muted-foreground">
            To use it without signing in. Otherwise it’s removed from here.
          </p>
        </div>
      </div>
      <div role="alert">
        {saveFailed && (
          <p className="text-sm font-medium text-destructive">
            Your latest changes couldn’t be saved to your account. If you sign out now, they’re lost.
          </p>
        )}
      </div>
      <AlertDialogFooter>
        <AlertDialogCancel disabled={isSigningOut}>Cancel</AlertDialogCancel>
        {/* Not AlertDialogAction, which closes the dialog before saving is done. */}
        <Button aria-disabled={isSigningOut} onClick={() => !isSigningOut && onSignOut(keepsCopy)}>
          {isSigningOut ? "Signing out…" : saveFailed ? "Sign out anyway" : "Sign out"}
        </Button>
      </AlertDialogFooter>
    </>
  );
};

export const SignOutDialog: React.FC<SignOutDialogProps> = ({ open, onOpenChange, ...choices }) => (
  <AlertDialog open={open} onOpenChange={(next) => !choices.isSigningOut && onOpenChange(next)}>
    {/* On phones it opens from the More panel, which is at 60. */}
    <AlertDialogContent className="max-md:z-[70]">
      <SignOutChoices {...choices} />
    </AlertDialogContent>
  </AlertDialog>
);
