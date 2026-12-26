import { memo, useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { motion, useReducedMotion } from "motion/react";
import { Ellipsis, Search } from "lucide-react";
import { AuthDialog } from "@/components/AuthDialog";
import { SyncStatus } from "@/components/SyncStatus";
import { UserMenu } from "@/components/UserMenu";
import { mainNavItems, reportNavItem, secondaryNavItems } from "@/components/navigation/navItems";
import { NavButton, NavLinkRow } from "@/components/navigation/NavRow";
import { RunningTaskLink } from "@/components/navigation/RunningTaskLink";
import { Popover, PopoverAnchor, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useAuth } from "@/hooks/useAuth";
import { RULE_WIDTH, wavyRulePath } from "@/utils/trailMap";

interface MobileNavProps {
  onOpenSearch: () => void;
}

/** The phone tab bar. Everything that doesn't fit is under More. Styled in `src/styles/navigation.css`. */
export const MobileNav = memo(function MobileNav({ onOpenSearch }: MobileNavProps) {
  const { pathname } = useLocation();
  const { isAuthenticated } = useAuth();
  const reduceMotion = useReducedMotion();
  const [moreOpen, setMoreOpen] = useState(false);
  const [showAuthDialog, setShowAuthDialog] = useState(false);

  const moreButton = useRef<HTMLButtonElement>(null);
  const afterClose = useRef<(() => void) | null>(null);

  useEffect(() => {
    setMoreOpen(false);
  }, [pathname]);

  // A dialog returns focus to whatever had it when it opened, so let focus get
  // back to the More button first. The row that was pressed is gone by then.
  const closeMoreThen = (action: () => void) => {
    afterClose.current = action;
    setMoreOpen(false);
  };
  const handleMoreClosed = (event: Event) => {
    const action = afterClose.current;
    if (!action) return;
    afterClose.current = null;
    event.preventDefault();
    moreButton.current?.focus();
    action();
  };

  const currentIsUnderMore = [reportNavItem, ...secondaryNavItems].some((item) => item.to === pathname);

  const blaze = (
    <motion.span
      layoutId="mobile-nav-blaze"
      data-slot="tab-blaze"
      aria-hidden="true"
      transition={{ duration: reduceMotion ? 0 : 0.2, ease: "easeOut" }}
    />
  );

  return (
    <>
      <Popover open={moreOpen} onOpenChange={setMoreOpen}>
        {moreOpen && <div data-slot="more-overlay" aria-hidden="true" />}
        <div data-slot="mobile-nav" data-more-open={moreOpen || undefined} className="md:hidden print:hidden">
          <RunningTaskLink placement="bar" />
          <PopoverAnchor asChild>
            <nav aria-label="Primary" data-slot="tab-bar">
              {mainNavItems.map(({ to, title, icon: Icon }) => (
                <Link
                  key={to}
                  to={to}
                  data-slot="tab"
                  className="touch-manipulation"
                  aria-current={pathname === to ? "page" : undefined}
                >
                  {pathname === to && blaze}
                  <Icon aria-hidden="true" />
                  {title}
                </Link>
              ))}
              <PopoverTrigger
                ref={moreButton}
                data-slot="tab"
                data-current={currentIsUnderMore || undefined}
                className="touch-manipulation"
              >
                {currentIsUnderMore && blaze}
                <Ellipsis aria-hidden="true" />
                More
              </PopoverTrigger>
            </nav>
          </PopoverAnchor>
        </div>
        <PopoverContent
          aria-label="More"
          side="top"
          sideOffset={0}
          avoidCollisions={false}
          onCloseAutoFocus={handleMoreClosed}
          className="z-[60] block max-h-(--radix-popover-content-available-height) w-(--radix-popover-trigger-width) overflow-y-auto rounded-t-[20px] rounded-b-none border-t-2 bg-background py-3 pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)] text-foreground shadow-none ring-0 motion-reduce:animate-none md:hidden"
        >
          <ul data-slot="nav-list">
            {isAuthenticated && <NavLinkRow item={reportNavItem} />}
            <li>
              <NavButton
                icon={<Search aria-hidden="true" />}
                label="Search"
                onClick={() => closeMoreThen(onOpenSearch)}
              />
            </li>
            {secondaryNavItems.map((item) => (
              <NavLinkRow key={item.to} item={item} />
            ))}
          </ul>
          <svg data-slot="nav-rule" aria-hidden="true" viewBox={`0 0 ${RULE_WIDTH} 10`} preserveAspectRatio="none">
            <path d={wavyRulePath(3)} />
          </svg>
          <ul data-slot="nav-list">
            <SyncStatus />
            <UserMenu
              onSignInClick={() => closeMoreThen(() => setShowAuthDialog(true))}
            />
          </ul>
        </PopoverContent>
      </Popover>
      <AuthDialog isOpen={showAuthDialog} onClose={() => setShowAuthDialog(false)} />
    </>
  );
});
