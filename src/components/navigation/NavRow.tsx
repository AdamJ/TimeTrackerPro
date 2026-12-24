import React, { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useSidebar } from "@/components/ui/sidebar";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { NavItem } from "@/components/navigation/navItems";

/** Shows a row's name beside its icon when the sidebar is collapsed to icons. */
export const RailTooltip: React.FC<{ label: React.ReactNode; children: React.ReactElement }> = ({
  label,
  children,
}) => {
  const { state, isMobile } = useSidebar();
  const [open, setOpen] = useState(false);
  // Closed, not just hidden: an open tooltip takes the first Escape, which should close the More panel.
  const labelsHidden = state === "collapsed" && !isMobile;
  return (
    <Tooltip open={open && labelsHidden} onOpenChange={setOpen}>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent side="right">{label}</TooltipContent>
    </Tooltip>
  );
};

interface NavButtonProps extends Omit<React.ComponentPropsWithoutRef<"button">, "children"> {
  icon: React.ReactNode;
  label: React.ReactNode;
  /** After the label, such as a chevron. Hidden when the sidebar is collapsed. */
  trailing?: React.ReactNode;
}

/** A navigation row that does something in place, such as opening a menu. */
export const NavButton = React.forwardRef<HTMLButtonElement, NavButtonProps>(
  ({ icon, label, trailing, ...props }, ref) => (
    <RailTooltip label={label}>
      <button ref={ref} type="button" data-slot="nav-row" {...props}>
        {icon}
        <span data-slot="nav-row-label">{label}</span>
        {trailing}
      </button>
    </RailTooltip>
  ),
);
NavButton.displayName = "NavButton";

/** A navigation row that goes to a page. The current page is marked with a painted blaze. */
export const NavLinkRow: React.FC<{ item: NavItem }> = ({ item }) => {
  const { pathname } = useLocation();
  const contents = (
    <>
      <item.icon aria-hidden="true" />
      <span data-slot="nav-row-label">
        {item.title}
        {item.external && <span className="sr-only"> (opens in a new tab)</span>}
      </span>
    </>
  );

  return (
    <li>
      <RailTooltip label={item.title}>
        {item.external ? (
          <a data-slot="nav-row" href={item.to} target="_blank" rel="noopener noreferrer">
            {contents}
          </a>
        ) : (
          <Link data-slot="nav-row" to={item.to} aria-current={pathname === item.to ? "page" : undefined}>
            {contents}
          </Link>
        )}
      </RailTooltip>
    </li>
  );
};
