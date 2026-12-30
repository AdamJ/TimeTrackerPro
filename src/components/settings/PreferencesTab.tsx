import React, { useState } from "react";
import { Keyboard } from "lucide-react";
import { KeyboardShortcutsDialog } from "@/components/KeyboardShortcutsDialog";
import { FocusTimerLine } from "@/components/settings/FocusTimerLine";
import { ReportAuthorFields } from "@/components/settings/ReportAuthorFields";
import { SettingsLine } from "@/components/settings/SettingsLine";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { toast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { useBackgroundNotificationSetting } from "@/hooks/useBackgroundNotificationSetting";

const SWITCH =
  "relative h-11 w-12 rounded-none border-0 px-1 data-[state=checked]:bg-transparent data-[state=unchecked]:bg-transparent focus-visible:ring-0 focus-visible:ring-offset-0";

export const PreferencesTab: React.FC = () => {
  const { isAuthenticated, user } = useAuth();
  const [remindersOn, setRemindersOn] = useBackgroundNotificationSetting();
  const [showShortcuts, setShowShortcuts] = useState(false);
  const canNotify = typeof window !== "undefined" && "Notification" in window;

  const handleReminders = async (checked: boolean) => {
    if (!checked) {
      setRemindersOn(false);
      return;
    }
    if ((await Notification.requestPermission()) === "granted") {
      setRemindersOn(true);
      return;
    }
    toast({
      title: "Notifications blocked",
      description: "Allow notifications for this site in your browser settings to turn this on.",
      variant: "destructive",
    });
  };

  return (
    <div data-slot="task-sheet">
      {isAuthenticated && (
        <SettingsLine title="Report author" description="On reports you print or save. Kept in your account.">
          <ReportAuthorFields key={user?.id} />
        </SettingsLine>
      )}
      <FocusTimerLine switchClassName={SWITCH} />
      <SettingsLine
        title="Timer reminder"
        description={
          canNotify
            ? "A notification when a timer is still running and Timetraked is in the background."
            : "This browser can’t show notifications."
        }
        descriptionId="timer-reminder-help"
        isInline
      >
        <Switch
          checked={remindersOn}
          disabled={!canNotify}
          onCheckedChange={handleReminders}
          aria-label="Timer reminder"
          aria-describedby="timer-reminder-help"
          data-slot="settings-switch"
          className={SWITCH}
        />
      </SettingsLine>
      <SettingsLine title="Keyboard shortcuts" description="Press ? on any page to see them." isForKeyboard>
        <Button variant="outline" className="h-11 border" onClick={() => setShowShortcuts(true)}>
          <Keyboard aria-hidden="true" />
          Show shortcuts
        </Button>
      </SettingsLine>
      <SettingsLine title="Buy Me A Coffee" description="Click to support my work.">
        <Button variant="link" size="sm" onClick={() => window.open("https://buymeacoffee.com/adamjolicoeur")}>
          <img src="/bmc-full-logo-no-background.png" alt="Buy Me A Coffee" className="h-10 w-auto" />
        </Button>
      </SettingsLine>
      <KeyboardShortcutsDialog open={showShortcuts} onOpenChange={setShowShortcuts} />
    </div>
  );
};
