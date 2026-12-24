import React, { useState } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { UserLock, LogOut, UserCircle, ChevronsUpDown } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu';
import { useSidebar } from '@/components/ui/sidebar';
import { NavButton } from '@/components/navigation/NavRow';
import { SignOutDialog } from '@/components/SignOutDialog';
import { toast } from '@/hooks/use-toast';
import { useTimeTracking } from '@/hooks/useTimeTracking';

const SAVE_TIMEOUT_MS = 10_000;

interface UserMenuProps {
  onSignInClick: () => void;
}

export const UserMenu: React.FC<UserMenuProps> = ({ onSignInClick }) => {
  const { user, signOut, isAuthenticated } = useAuth();
  const { isMobile } = useSidebar()
  const { hasUnsavedChanges, forceSyncToDatabase } = useTimeTracking();
  const [confirmOpen, setConfirmOpen] = useState(false);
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
    setConfirmOpen(false);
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

  if (!isAuthenticated) {
    return (
      <li>
        <NavButton icon={<UserLock aria-hidden="true" />} label="Sign In" onClick={onSignInClick} />
      </li>
    );
  }

  return (
    <li>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <NavButton
            icon={<UserCircle aria-hidden="true" />}
            label={user?.email}
            trailing={<ChevronsUpDown aria-hidden="true" data-slot="nav-row-trailing" />}
          />
        </DropdownMenuTrigger>
        <DropdownMenuContent
          className="w-(--radix-dropdown-menu-trigger-width) min-w-56 rounded-lg max-md:z-[70]"
          side={isMobile ? "top" : "right"}
          align="end"
          sideOffset={4}
        >
          <DropdownMenuLabel className="p-0 font-normal">
            <div className="flex items-center gap-2 px-1 py-1.5 text-left text-sm">
              <UserCircle className="size-4" />
              <div className="grid flex-1 text-left text-sm leading-tight">
                {/*<span className="truncate font-medium">{user?.id}</span>*/}
                <span className="truncate text-xs text-muted-foreground">
                  {user?.email}
                </span>
              </div>
            </div>
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            onSelect={() => {
              setSaveFailed(false);
              setConfirmOpen(true);
            }}
            className="flex items-center gap-2 hover:cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
            Sign Out…
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <SignOutDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        onSignOut={handleSignOut}
        isSigningOut={isSigningOut}
        saveFailed={saveFailed}
      />
    </li>
  );
};
