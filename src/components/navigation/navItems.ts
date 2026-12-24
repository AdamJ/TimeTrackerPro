import {
  Archive,
  ChartNoAxesColumn,
  CircleHelp,
  ClipboardList,
  House,
  SlidersHorizontal,
  Target,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  title: string;
  icon: LucideIcon;
  to: string;
  /** Leaves the app, so it opens in a new tab. */
  external?: boolean;
}

/** The main pages, in the order shown in the sidebar and the phone tab bar. */
export const mainNavItems: NavItem[] = [
  { title: "Dashboard", to: "/", icon: House },
  { title: "Tasks", to: "/tasks", icon: ClipboardList },
  { title: "Initiatives", to: "/initiatives", icon: Target },
  { title: "Archive", to: "/archive", icon: Archive },
];

/** Signed in only. In the sidebar it follows the main pages; phones list it under More. */
export const reportNavItem: NavItem = { title: "Weekly Report", to: "/report", icon: ChartNoAxesColumn };

/** The bottom of the sidebar, and under More on phones. */
export const secondaryNavItems: NavItem[] = [
  { title: "Settings", to: "/settings", icon: SlidersHorizontal },
  {
    title: "Support",
    to: "https://github.com/AdamJ/TimeTrackerPro/issues/new/choose",
    icon: CircleHelp,
    external: true,
  },
];
