import React, { useState } from "react";
import { PanelLeft, Search } from "lucide-react";
import { AuthDialog } from "@/components/AuthDialog";
import { SyncStatus } from "@/components/SyncStatus";
import { UserMenu } from "@/components/UserMenu";
import { mainNavItems, reportNavItem, secondaryNavItems } from "@/components/navigation/navItems";
import { NavLinkRow, RailTooltip } from "@/components/navigation/NavRow";
import { RunningTaskLink } from "@/components/navigation/RunningTaskLink";
import { Kbd } from "@/components/ui/kbd";
import { Sidebar, SidebarContent, SidebarFooter, SidebarHeader, useSidebar } from "@/components/ui/sidebar";
import { useAuth } from "@/hooks/useAuth";
import { isMac, modKey } from "@/lib/platform";

interface AppSidebarProps {
  onOpenSearch: () => void;
}

/**
 * Navigation from `md` up. Phones use `MobileNav` instead. The panel, its
 * collapsing, and Cmd/Ctrl+B come from `ui/sidebar`; the look is in
 * `src/styles/navigation.css`.
 */
export const AppSidebar: React.FC<AppSidebarProps> = ({ onOpenSearch }) => {
  const [showAuthDialog, setShowAuthDialog] = useState(false);
  const { isMobile, state, toggleSidebar } = useSidebar();
  const { isAuthenticated } = useAuth();

  if (isMobile) return null;

  const toggleLabel = state === "expanded" ? "Collapse navigation" : "Expand navigation";
  const pages = isAuthenticated ? [...mainNavItems, reportNavItem] : mainNavItems;

  return (
    <>
      <Sidebar collapsible="icon" className="group-data-[side=left]:border-r-0 print:hidden">
        <SidebarHeader className="gap-3.5 p-0">
          <div data-slot="nav-brand">
            <span data-slot="nav-wordmark">Timetraked</span>
            <RailTooltip label={toggleLabel}>
              <button
                type="button"
                data-slot="nav-toggle"
                aria-label={toggleLabel}
                aria-expanded={state === "expanded"}
                onClick={toggleSidebar}
              >
                <PanelLeft aria-hidden="true" />
              </button>
            </RailTooltip>
          </div>
          <RailTooltip label="Search">
            <button
              type="button"
              data-slot="nav-search"
              aria-keyshortcuts={isMac ? "Meta+K" : "Control+K"}
              onClick={onOpenSearch}
            >
              <Search aria-hidden="true" />
              <span data-slot="nav-row-label">Search</span>
              <span data-slot="nav-search-keys" aria-hidden="true">
                <Kbd>{modKey} K</Kbd>
              </span>
            </button>
          </RailTooltip>
        </SidebarHeader>

        <SidebarContent className="gap-0">
          <nav aria-label="Primary">
            <ul data-slot="nav-list">
              {pages.map((item) => (
                <NavLinkRow key={item.to} item={item} />
              ))}
            </ul>
          </nav>
        </SidebarContent>

        <SidebarFooter className="gap-3.5 p-0">
          <RunningTaskLink placement="sidebar" />
          <ul data-slot="nav-list">
            {secondaryNavItems.map((item) => (
              <NavLinkRow key={item.to} item={item} />
            ))}
            <SyncStatus />
            <UserMenu onSignInClick={() => setShowAuthDialog(true)} />
          </ul>
        </SidebarFooter>
      </Sidebar>

      <AuthDialog isOpen={showAuthDialog} onClose={() => setShowAuthDialog(false)} />
    </>
  );
};
