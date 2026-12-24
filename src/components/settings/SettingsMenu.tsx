import React, { useRef } from "react";
import { MoreHorizontal, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export interface SettingsMenuItem {
  label: string;
  icon: LucideIcon;
  /** Opens a link instead of running something. */
  href?: string;
  run?: () => void;
  /** Why it can't be used right now. It stays in the menu, so the reason can be read. */
  blocked?: string;
  destructive?: boolean;
}

/** The More button of a client, project, or category. */
export const SettingsMenu: React.FC<{ name: string; items: SettingsMenuItem[] }> = ({ name, items }) => {
  // Runs once the menu has closed and given focus back to its button. Otherwise
  // a dialog would later return focus to a menu item that is gone.
  const afterMenuRef = useRef<(() => void) | undefined>(undefined);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="size-11" aria-label={`More for ${name}`}>
          <MoreHorizontal aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        data-slot="settings-menu"
        onCloseAutoFocus={() => {
          const run = afterMenuRef.current;
          afterMenuRef.current = undefined;
          if (run) setTimeout(run);
        }}
      >
        {items.map(({ label, icon: Icon, href, run, blocked, destructive }) => {
          const content = (
            <>
              <Icon aria-hidden="true" />
              <span>
                {label}
                {blocked && <span data-part="reason">{blocked}</span>}
              </span>
            </>
          );
          return href ? (
            <DropdownMenuItem key={label} asChild>
              <a href={href} target={href.startsWith("mailto:") ? undefined : "_blank"} rel="noopener noreferrer">
                {content}
              </a>
            </DropdownMenuItem>
          ) : (
            <DropdownMenuItem
              key={label}
              aria-disabled={blocked ? true : undefined}
              variant={destructive ? "destructive" : undefined}
              onSelect={(event) => {
                if (blocked) event.preventDefault();
                else afterMenuRef.current = run;
              }}
            >
              {content}
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
