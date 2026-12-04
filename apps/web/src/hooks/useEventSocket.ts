import { safeParseEventEnvelope } from "@agent-office/protocol";
import { useEffect } from "react";
import { mapEventToAgentActions } from "../scene/agents/eventMapper";
import { useEventStore } from "../stores/eventStore";
import { useReplayStore } from "../stores/replayStore";
import { playAgentPop, playApprovalAlert, playTaskDoneChime } from "../utils/soundEffects";

const BASE_RETRY_MS = 1000;
const MAX_RETRY_MS = 10_000;

function resolveWsUrl(lastSeq: number): string {
  const configured = import.meta.env.VITE_WS_URL;
  const baseUrl =
    typeof configured === "string" && configured.trim().length > 0
      ? configured
      : `${window.location.protocol === "https:" ? "wss:" : "ws:"}//${window.location.host}/ws`;

  if (lastSeq <= 0) {
    return baseUrl;
  }
  const separator = baseUrl.includes("?") ? "&" : "?";
  return `${baseUrl}${separator}lastSeq=${String(lastSeq)}`;
}

export function useEventSocket(): void {
  const setStatus = useEventStore((s) => s.setStatus);
  const addEvent = useEventStore((s) => s.addEvent);
  const incrementInvalid = useEventStore((s) => s.incrementInvalid);

  useEffect(() => {
    let active = true;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let socket: WebSocket | null = null;
    let retryDelayMs = BASE_RETRY_MS;

    const connect = (): void => {
      if (!active) return;
      setStatus("connecting");
      const currentLastSeq = useEventStore.getState().lastSeq;
      socket = new WebSocket(resolveWsUrl(currentLastSeq));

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
              if (parsed.data.event.type === "task.update" && parsed.data.event.status === "done") {
                playTaskDoneChime();
              } else if (
                parsed.data.event.type === "approval.request" &&
                parsed.data.event.status === "pending"
              ) {
                playApprovalAlert();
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
  }, [addEvent, incrementInvalid, setStatus]);
}
