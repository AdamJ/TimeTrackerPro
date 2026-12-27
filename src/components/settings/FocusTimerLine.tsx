import React, { useState } from "react";
import { SettingsLine } from "@/components/settings/SettingsLine";
import { Label } from "@/components/ui/label";
import { ResponsiveSelect } from "@/components/ui/responsive-select";
import { Switch } from "@/components/ui/switch";
import { useFocusTimer } from "@/hooks/useFocusTimer";
import { areSystemNotificationsBlocked, askForSystemNotifications } from "@/lib/systemNotifications";
import { FOCUS_LENGTHS } from "@/utils/focusTimer";

interface FocusTimerLineProps {
  switchClassName: string;
}

/** Turns the focus timer on and sets its lengths. Kept on this device. */
export const FocusTimerLine: React.FC<FocusTimerLineProps> = ({ switchClassName }) => {
  const { settings, setIsOn, setLength } = useFocusTimer();
  const [isBlocked, setIsBlocked] = useState(areSystemNotificationsBlocked);

  const handleChange = async (checked: boolean) => {
    setIsOn(checked);
    if (!checked) return;
    // It works without them: notices also show in the app.
    await askForSystemNotifications();
    setIsBlocked(areSystemNotificationsBlocked());
  };

  return (
    <SettingsLine
      title="Focus timer"
      description={
        settings.isOn
          ? `Your task timer keeps running on breaks. Every fourth break is a long one.${
              isBlocked ? " Notifications are blocked, so notices only show in the app." : ""
            }`
          : "Timed focus sessions and breaks, shown on the task you’re timing."
      }
      descriptionId="focus-timer-help"
      isInline
      more={
        settings.isOn && (
          <div data-slot="focus-lengths">
            {FOCUS_LENGTHS.map(({ id, label, minutes }) => (
              <div key={id}>
                <Label htmlFor={`focus-length-${id}`}>{label}</Label>
                <ResponsiveSelect
                  id={`focus-length-${id}`}
                  value={String(settings.lengths[id])}
                  onValueChange={(value) => setLength(id, Number(value))}
                  options={minutes.map((n) => ({ value: String(n), label: `${n} min` }))}
                  className="h-11 w-(--select-width) gap-2 rounded-[12px] border-border bg-card px-3 font-medium"
                />
              </div>
            ))}
          </div>
        )
      }
    >
      <Switch
        checked={settings.isOn}
        onCheckedChange={handleChange}
        aria-label="Focus timer"
        aria-describedby="focus-timer-help"
        data-slot="settings-switch"
        className={switchClassName}
      />
    </SettingsLine>
  );
};
