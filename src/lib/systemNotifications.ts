import { isIOS } from "@/lib/platform";

// Phones only allow notifications from a service worker (`new Notification()`
// throws there), and iOS suspends the app before one would be due.
const isPhoneSystem = isIOS || (typeof navigator !== "undefined" && /Android/.test(navigator.userAgent));

export const canUseSystemNotifications = (): boolean =>
  !isPhoneSystem && typeof window !== "undefined" && Boolean(window.Notification);

/** Asks only when it hasn't been answered yet. */
export const askForSystemNotifications = async (): Promise<void> => {
  if (!canUseSystemNotifications() || Notification.permission !== "default") return;
  try {
    await Notification.requestPermission();
  } catch {
    // Notices still show in the app.
  }
};

export const areSystemNotificationsBlocked = (): boolean =>
  canUseSystemNotifications() && Notification.permission === "denied";

export const showSystemNotification = (title: string, body: string, tag: string): void => {
  if (!canUseSystemNotifications() || Notification.permission !== "granted") return;
  try {
    new Notification(title, { body, tag });
  } catch {
    // Notices still show in the app.
  }
};
