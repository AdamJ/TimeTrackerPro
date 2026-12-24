import { useEffect, type ReactNode } from "react";
import { usePageTitle } from "@/hooks/usePageTitle";

interface PageLayoutProps {
  /** Page title shown in the top header bar. */
  title?: ReactNode;
  /** Icon displayed to the left of the title. */
  icon?: ReactNode;
  /** Badge displayed to the right of the title in the header. */
  badge?: ReactNode;
  /** Action buttons displayed to the right of the title in the header. */
  actions?: ReactNode;
  /** Short line shown under the title in the header. */
  description?: ReactNode;
  children: ReactNode;
}

export const PageLayout = ({
  title,
  icon,
  badge,
  actions,
  description,
  children,
}: PageLayoutProps) => {
  const { setTitle, setBadge, setDescription, setActions } = usePageTitle();

  useEffect(() => {
    setTitle(title ?? null);
    setBadge(badge ?? null);
    setDescription(description ?? null);
    setActions(actions ?? null);
    return () => {
      setTitle(null);
      setBadge(null);
      setDescription(null);
      setActions(null);
    };
  }, [title, badge, description, actions, setTitle, setBadge, setDescription, setActions]);

  return (
    <div className="bg-background">
      {children}
    </div>
  );
};
