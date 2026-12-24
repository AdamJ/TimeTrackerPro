import { useState } from "react";
import { toast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { useTimeTracking } from "@/hooks/useTimeTracking";

const SAVE_TIMEOUT_MS = 10_000;

/** Signing out with its question first. Spread `dialogProps` on a `SignOutDialog`. */
export function useSignOut() {
  const { signOut } = useAuth();
  const { hasUnsavedChanges, forceSyncToDatabase } = useTimeTracking();
  const [open, setOpen] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);

  // Signing out clears this device, so anything unsaved goes to the account first.
  const saveBeforeSignOut = async () => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<boolean>((resolve) => {
      timer = setTimeout(() => resolve(false), SAVE_TIMEOUT_MS);
    });
    try {
      return await Promise.race([forceSyncToDatabase(), timeout]);
    } catch {
      return false;
    } finally {
      clearTimeout(timer);
    }
  };

  const handleSignOut = async (keepLocalCopy: boolean) => {
    setIsSigningOut(true);
    // After a failed save the button says "Sign out anyway".
    if (hasUnsavedChanges && !saveFailed && !(await saveBeforeSignOut())) {
      setSaveFailed(true);
      setIsSigningOut(false);
      return;
    }
    const { error } = await signOut({ keepLocalCopy });
    setIsSigningOut(false);
    setOpen(false);
    if (error) {
      toast({
        title: "Couldn't sign out",
        description: keepLocalCopy
          ? "You're still signed in. Check your connection and try again."
          : "You're still signed in and your data is still on this device. Check your connection and try again.",
        variant: "destructive"
      });
    }
  };

  return {
    askToSignOut: () => {
      setSaveFailed(false);
      setOpen(true);
    },
    dialogProps: { open, onOpenChange: setOpen, onSignOut: handleSignOut, isSigningOut, saveFailed },
  };
}
