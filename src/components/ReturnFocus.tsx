import { useEffect, useState } from "react";

/**
 * Gives focus back to whatever had it when a dialog closes. Radix only does this
 * for dialogs with their own trigger, so render this inside the content of a
 * dialog that is opened from state.
 */
export const ReturnFocus = () => {
  // Read while rendering, before the dialog moves focus to itself.
  const [opener] = useState(() => document.activeElement);

  useEffect(
    () => () => {
      setTimeout(() => {
        // Leave focus alone if something else moved it, such as another dialog.
        if (opener instanceof HTMLElement && document.activeElement === document.body) opener.focus();
      });
    },
    [opener],
  );
  return null;
};
