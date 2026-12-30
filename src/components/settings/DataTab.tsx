import React, { useEffect, useRef, useState } from "react";
import { CircleAlert, CircleCheck, History, LogOut, RotateCcw, Trash2, User } from "lucide-react";
import { AuthDialog } from "@/components/AuthDialog";
import { DataRecoveryDialog } from "@/components/DataRecoveryDialog";
import { SignOutDialog } from "@/components/SignOutDialog";
import { DownloadTime } from "@/components/settings/DownloadTime";
import { ImportTime } from "@/components/settings/ImportTime";
import { SettingsConfirm } from "@/components/settings/SettingsConfirm";
import { SettingsLine } from "@/components/settings/SettingsLine";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DEFAULT_PROJECTS } from "@/config/projects";
import { toast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { type RecoveryBackup, useDataRecovery } from "@/hooks/useDataRecovery";
import { useSignOut } from "@/hooks/useSignOut";
import { useTimeTracking } from "@/hooks/useTimeTracking";
import { eraseThisDevice } from "@/services/localStorageService/clearLocalData";
import { plural } from "@/utils/settingsUtils";

const DANGER = "h-11 border border-destructive text-destructive hover:bg-destructive hover:text-destructive-foreground";
const CONFIRM_WORD = "delete";

/** Where a signed-in person's time is kept, with a button when something isn't saved yet. */
const AccountLine: React.FC = () => {
  const { user } = useAuth();
  const { isSyncing, hasUnsavedChanges, forceSyncToDatabase } = useTimeTracking();
  const { askToSignOut, dialogProps } = useSignOut();

  return (
    <SettingsLine title="In your account" description={user?.email}>
      <div data-slot="account-status">
        <p data-slot="settings-status">
          {isSyncing ? (
            "Saving"
          ) : hasUnsavedChanges ? (
            <>
              <CircleAlert aria-hidden="true" />
              Unsaved changes
            </>
          ) : (
            <>
              <CircleCheck aria-hidden="true" />
              All changes saved
            </>
          )}
        </p>
        {hasUnsavedChanges && !isSyncing && (
          <Button variant="outline" className="h-11 border" onClick={() => forceSyncToDatabase()}>
            Save now
          </Button>
        )}
        <Button variant="outline" className="h-11 border" onClick={askToSignOut}>
          <LogOut aria-hidden="true" />
          Sign out
        </Button>
      </div>
      <SignOutDialog {...dialogProps} />
    </SettingsLine>
  );
};

/** Restoring and deleting what is kept on this device, for people without an account. */
const DeviceLines: React.FC<{ fallbackRef: React.RefObject<HTMLElement | null> }> = ({ fallbackRef }) => {
  const { listBackups } = useDataRecovery();
  const [backups, setBackups] = useState<RecoveryBackup[]>();
  const [showBackups, setShowBackups] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [typed, setTyped] = useState("");
  const [hasTypo, setHasTypo] = useState(false);

  useEffect(() => {
    let isCurrent = true;
    listBackups()
      .then((found) => isCurrent && setBackups(found))
      .catch(() => isCurrent && setBackups([]));
    return () => {
      isCurrent = false;
    };
  }, [listBackups]);

  const latest = backups?.[0];

  return (
    <>
      <SettingsLine
        title="Restore a backup"
        description={
          !backups
            ? "Looking for backups"
            : latest
              ? `${backups.length} saved on this device, the latest from ${new Date(latest.timestamp).toLocaleDateString(undefined, { month: "short", day: "numeric" })}.`
              : "None yet. One is saved before a big update."
        }
        isInline
      >
        {latest && (
          <Button variant="outline" className="h-11 border" onClick={() => setShowBackups(true)}>
            <History aria-hidden="true" />
            See backups
          </Button>
        )}
      </SettingsLine>
      <SettingsLine
        title="Delete everything"
        description="All days, tasks, and projects on this device. This can’t be undone."
        isInline
      >
        <Button
          variant="outline"
          className={DANGER}
          onClick={() => {
            setTyped("");
            setHasTypo(false);
            setIsDeleting(true);
          }}
        >
          <Trash2 aria-hidden="true" />
          Delete…
        </Button>
      </SettingsLine>

      <DataRecoveryDialog isOpen={showBackups} onClose={() => setShowBackups(false)} />
      <SettingsConfirm
        open={isDeleting}
        onClose={() => setIsDeleting(false)}
        title="Delete everything?"
        description="Every day, task, project, client, and category on this device is deleted, and so are its reports. This can’t be undone. Download your time first if you want to keep it."
        action="Delete everything"
        onConfirm={() => {
          if (typed.trim().toLowerCase() !== CONFIRM_WORD) {
            setHasTypo(true);
            document.getElementById("confirm-delete")?.focus();
            return false;
          }
          void eraseThisDevice().then(({ ok }) => {
            if (ok) return;
            toast({
              title: "Nothing was deleted",
              description: "The backup files on this computer couldn’t be removed. Try again.",
              variant: "destructive",
            });
          });
        }}
        fallbackRef={fallbackRef}
      >
        <div className="space-y-2">
          <Label htmlFor="confirm-delete">Type “{CONFIRM_WORD}” to go ahead</Label>
          <Input
            id="confirm-delete"
            className="h-11"
            value={typed}
            onChange={(e) => {
              setTyped(e.target.value);
              setHasTypo(false);
            }}
            autoComplete="off"
            autoCapitalize="none"
            aria-invalid={hasTypo || undefined}
            aria-describedby="confirm-delete-error"
          />
          <p id="confirm-delete-error" role="alert" className="text-sm font-medium text-destructive">
            {hasTypo && `Type the word “${CONFIRM_WORD}” first.`}
          </p>
        </div>
      </SettingsConfirm>
    </>
  );
};

export const DataTab: React.FC = () => {
  const { isAuthenticated, loading: isAuthLoading } = useAuth();
  const { archivedDays, archiveSince, resetProjectsToDefaults } = useTimeTracking();
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [isResetting, setIsResetting] = useState(false);
  const resetRef = useRef<HTMLButtonElement>(null);
  const names = DEFAULT_PROJECTS.map((project) => project.name).join(" and ");

  return (
    <div data-slot="task-sheet">
      {isAuthenticated ? (
        <AccountLine />
      ) : (
        <SettingsLine title="Only on this device" description="Sign in to keep it in an account as well." isInline>
          <Button variant="outline" className="h-11 border" onClick={() => setIsSigningIn(true)}>
            <User aria-hidden="true" />
            Sign in
          </Button>
        </SettingsLine>
      )}
      <SettingsLine
        title="Download your time"
        description={archiveSince ? "All your archived days, or the dates you choose." : `${plural(archivedDays.length, "archived day")}.`}
      >
        <DownloadTime />
      </SettingsLine>
      <ImportTime />
      <SettingsLine title="Reset projects" description="Deletes yours and restores the original two." isInline>
        <Button ref={resetRef} variant="outline" className={DANGER} onClick={() => setIsResetting(true)}>
          <RotateCcw aria-hidden="true" />
          Reset…
        </Button>
      </SettingsLine>
      {!isAuthenticated && !isAuthLoading && <DeviceLines fallbackRef={resetRef} />}

      <AuthDialog isOpen={isSigningIn} onClose={() => setIsSigningIn(false)} />
      <SettingsConfirm
        open={isResetting}
        onClose={() => setIsResetting(false)}
        title="Reset projects?"
        description={`Every project you added is deleted, with its initiatives, and ${names} are restored. Time you tracked stays in your Archive, without the hourly rates of deleted projects. This can’t be undone.`}
        action="Reset projects"
        onConfirm={() => {
          resetProjectsToDefaults();
          toast({ title: "Projects reset" });
        }}
        fallbackRef={resetRef}
      />
    </div>
  );
};
