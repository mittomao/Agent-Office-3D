import { safeParseEventEnvelope } from "@agent-office/protocol";
import { useEffect } from "react";
import { mapEventToAgentActions } from "../scene/agents/eventMapper";
import { useAuthStore } from "../stores/authStore";
import { useEventStore } from "../stores/eventStore";
import { useOfficeThemeStore } from "../stores/officeThemeStore";
import { useReplayStore } from "../stores/replayStore";
import { sendDesktopNotification } from "../utils/desktopNotifications";
import { playAgentPop, playApprovalAlert, playTaskDoneChime } from "../utils/soundEffects";

const BASE_RETRY_MS = 1000;
const MAX_RETRY_MS = 10_000;

function resolveWsUrl(lastSeq: number, token: string | null): string {
  const configured = import.meta.env.VITE_WS_URL;
  const baseUrl =
    typeof configured === "string" && configured.trim().length > 0
      ? configured
      : `${window.location.protocol === "https:" ? "wss:" : "ws:"}//${window.location.host}/ws`;

  const params = new URLSearchParams();
  if (lastSeq > 0) {
    params.set("lastSeq", String(lastSeq));
  }
  if (token) {
    params.set("token", token);
  }
  const qs = params.toString();
  if (!qs) return baseUrl;
  const separator = baseUrl.includes("?") ? "&" : "?";
  return `${baseUrl}${separator}${qs}`;
}

export function useEventSocket(): void {
  const token = useAuthStore((s) => s.token);
  const setStatus = useEventStore((s) => s.setStatus);
  const addEvent = useEventStore((s) => s.addEvent);
  const incrementInvalid = useEventStore((s) => s.incrementInvalid);

  useEffect(() => {
    if (!token) return;
    let active = true;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let socket: WebSocket | null = null;
    let retryDelayMs = BASE_RETRY_MS;

    const connect = (): void => {
      if (!active) return;
      setStatus("connecting");
      const currentLastSeq = useEventStore.getState().lastSeq;
      socket = new WebSocket(resolveWsUrl(currentLastSeq, token));

      socket.addEventListener("open", () => {
        if (!active) return;
        retryDelayMs = BASE_RETRY_MS;
        setStatus("connected");
      });

      socket.addEventListener("message", (messageEvent) => {
        if (!active || typeof messageEvent.data !== "string") return;
        try {
          const raw: unknown = JSON.parse(messageEvent.data);
          const parsed = safeParseEventEnvelope(raw);
          if (parsed.success) {
            const alreadySeen = useEventStore
              .getState()
              .events.some((existing) => existing.id === parsed.data.id);
            addEvent(parsed.data);
            if (!alreadySeen && !useReplayStore.getState().isReplaying) {
              mapEventToAgentActions(parsed.data.event);
              const notifyEnabled = useOfficeThemeStore.getState().notificationsEnabled;
              if (parsed.data.event.type === "task.update" && parsed.data.event.status === "done") {
                playTaskDoneChime();
                sendDesktopNotification(
                  "Tác vụ hoàn thành",
                  parsed.data.event.title,
                  notifyEnabled,
                );
              } else if (
                parsed.data.event.type === "task.update" &&
                parsed.data.event.status === "failed"
              ) {
                sendDesktopNotification(
                  "Tác vụ gặp lỗi",
                  parsed.data.event.title,
                  notifyEnabled,
                );
              } else if (
                parsed.data.event.type === "approval.request" &&
                parsed.data.event.status === "pending"
              ) {
                playApprovalAlert();
                sendDesktopNotification(
                  "Cần bạn phê duyệt",
                  parsed.data.event.summary,
                  notifyEnabled,
                );
              } else if (parsed.data.event.type === "agent.say") {
                playAgentPop();
              }
            }
          } else {
            incrementInvalid();
          }
        } catch {
          incrementInvalid();
        }
      });

      socket.addEventListener("error", () => {
        if (active) setStatus("error");
      });

      socket.addEventListener("close", () => {
        if (!active) return;
        setStatus("disconnected");
        const delay = retryDelayMs;
        retryDelayMs = Math.min(MAX_RETRY_MS, retryDelayMs * 2);
        reconnectTimer = setTimeout(connect, delay);
      });
    };

    connect();

    return () => {
      active = false;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      socket?.close();
    };
  }, [addEvent, incrementInvalid, setStatus, token]);
}
