import React from "react";
import { AlertCircle, Check, CloudOff, RefreshCw } from "lucide-react";
import { NavButton, RailTooltip } from "@/components/navigation/NavRow";
import { useAuth } from "@/hooks/useAuth";
import { useTimeTracking } from "@/hooks/useTimeTracking";

const LOCAL_ONLY = "Saved on this device";

/** Where the data stands. Signed in, pressing it saves now, or loads again after a failed load. */
export const SyncStatus: React.FC = () => {
  const { isAuthenticated } = useAuth();
  const { isSyncing, hasUnsavedChanges, loadFailed, retryLoad, forceSyncToDatabase } = useTimeTracking();

  if (!isAuthenticated) {
    return (
      <li>
        <RailTooltip label={LOCAL_ONLY}>
          <div data-slot="nav-row" data-static>
            <CloudOff aria-hidden="true" />
            <span data-slot="nav-row-label">{LOCAL_ONLY}</span>
          </div>
        </RailTooltip>
      </li>
    );
  }

  const status = loadFailed
    ? { state: "unsaved", icon: <AlertCircle aria-hidden="true" />, label: "Couldn't load" }
    : isSyncing
    ? { state: "saving", icon: <RefreshCw aria-hidden="true" className="motion-safe:animate-spin" />, label: "Saving" }
    : hasUnsavedChanges
      ? { state: "unsaved", icon: <AlertCircle aria-hidden="true" />, label: "Unsaved changes" }
      : { state: "saved", icon: <Check aria-hidden="true" />, label: "All changes saved" };

  return (
    <li>
      <NavButton
        data-sync={status.state}
        icon={status.icon}
        label={status.label}
        disabled={isSyncing}
        onClick={() => (loadFailed ? retryLoad() : void forceSyncToDatabase())}
      />
      <span role="status" className="sr-only">
        {status.label}
      </span>
    </li>
  );
};
