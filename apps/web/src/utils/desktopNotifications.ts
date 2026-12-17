export function isDesktopNotificationSupported(): boolean {
  return typeof window !== "undefined" && "Notification" in window;
}

export function getDesktopNotificationPermission(): NotificationPermission | "unsupported" {
  if (!isDesktopNotificationSupported()) return "unsupported";
  return Notification.permission;
}

export async function requestDesktopNotificationPermission(): Promise<
  NotificationPermission | "unsupported"
> {
  if (!isDesktopNotificationSupported()) return "unsupported";
  if (Notification.permission === "granted") return "granted";
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

export function sendDesktopNotification(
  title: string,
  body: string,
  enabled: boolean,
): void {
  if (!enabled || !isDesktopNotificationSupported()) return;
  if (Notification.permission !== "granted") return;
  // Only alert via OS notification when user is looking at another tab/window
  if (typeof document !== "undefined" && !document.hidden) return;

  try {
    const notification = new Notification(title, {
      body,
      tag: `agent-office-${title}`,
    });
    notification.onclick = () => {
      window.focus();
      notification.close();
    };
  } catch {
    // Ignore browser notification restrictions
  }
}
