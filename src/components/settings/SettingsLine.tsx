import React from "react";

interface SettingsLineProps {
  title: string;
  description: React.ReactNode;
  /** For the control's `aria-describedby`. */
  descriptionId?: string;
  /** Keeps a small control beside the text on phones instead of under it. */
  isInline?: boolean;
  /** Hidden on touch screens, where there is usually no keyboard. */
  isForKeyboard?: boolean;
  children?: React.ReactNode;
  /** Beside the control when there is room, else on a line under it. */
  more?: React.ReactNode;
}

/** One setting: what it is, and its control. */
export const SettingsLine: React.FC<SettingsLineProps> = ({
  title,
  description,
  descriptionId,
  isInline = false,
  isForKeyboard = false,
  children,
  more,
}) => (
  <section data-slot="settings-line" data-inline={isInline || undefined} data-keyboard={isForKeyboard || undefined}>
    <div data-part="text">
      <h2>{title}</h2>
      <p id={descriptionId}>{description}</p>
    </div>
    <div data-part="control">{children}</div>
    {more && <div data-part="more">{more}</div>}
  </section>
);
