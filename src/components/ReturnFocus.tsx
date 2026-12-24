import { useEffect, useState } from "react";

/** What opened each dialog that is open now, newest first. */
const openers: Element[] = [];

/**
 * Gives focus back to whatever had it when a dialog closes. Radix only does this
 * for dialogs with their own trigger, so render this inside the content of a
 * dialog that is opened from state. When one dialog hands over to another, the
 * second returns focus to whatever opened the first.
 */
export const ReturnFocus = () => {
  // Read while rendering, before the dialog moves focus to itself.
  const [targets] = useState(() => [document.activeElement ?? document.body, ...openers]);

  useEffect(() => {
    const [opener] = targets;
    openers.unshift(opener);
    return () => {
      setTimeout(() => {
        // Only now, so that a dialog opening as this one closes can still see it.
        openers.splice(openers.indexOf(opener), 1);
        // Leave focus alone if something else moved it, such as another dialog.
        if (document.activeElement !== document.body) return;
        const target = targets.find((element) => element.isConnected && element !== document.body);
        if (target instanceof HTMLElement) target.focus();
      });
    };
  }, [targets]);
  return null;
};
