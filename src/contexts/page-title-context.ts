import { createContext, type ReactNode } from "react";

export interface PageTitleContextValue {
  title: ReactNode;
  badge: ReactNode;
  description: ReactNode;
  actions: ReactNode;
  setTitle: (title: ReactNode) => void;
  setBadge: (badge: ReactNode) => void;
  setDescription: (description: ReactNode) => void;
  setActions: (actions: ReactNode) => void;
}

export const pageTitleContext = createContext<PageTitleContextValue>({
  title: null,
  badge: null,
  description: null,
  actions: null,
  setTitle: () => {},
  setBadge: () => {},
  setDescription: () => {},
  setActions: () => {},
});
