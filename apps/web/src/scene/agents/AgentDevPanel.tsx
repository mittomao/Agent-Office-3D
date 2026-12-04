import { useEffect, useState } from "react";
import type { AnchorId } from "../layout";
import {
  AGENT_PROFILES,
  moveTo,
  say,
  setState,
  sit,
  stand,
} from "./agentStore";

export function AgentDevPanel() {
  const [open, setOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<string>(AGENT_PROFILES[0]?.id ?? "planner");
  const [speechDraft, setSpeechDraft] = useState("Đã hoàn thành bước hiện tại!");

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        event.target instanceof HTMLInputElement ||
        event.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      if (event.key === "d" || event.key === "D") {
        setOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => {
          setOpen(true);
        }}
        className="fixed bottom-14 right-4 z-30 rounded-xl border border-slate-700 bg-[#1A212C]/90 px-3.5 py-2 text-xs font-medium text-slate-200 shadow-lg backdrop-blur transition hover:border-[#4C8DF6] hover:text-[#4C8DF6]"
      >
        Bảng điều khiển (D)
      </button>
    );
  }

  const sendTo = (anchor: AnchorId) => {
    moveTo(selectedId, anchor);
  };

  return (
    <aside className="fixed bottom-14 right-4 z-30 w-80 rounded-xl border border-slate-700/90 bg-[#1A212C]/95 p-4 text-xs text-slate-100 shadow-2xl backdrop-blur">
      <div className="mb-3 flex items-center justify-between">
        <span className="font-semibold text-[#4C8DF6]">Điều khiển Robot (Phím D)</span>
        <button
          type="button"
          onClick={() => {
            setOpen(false);
          }}
          className="rounded border border-slate-700 px-2 py-0.5 text-[11px] text-slate-400 hover:text-slate-100"
        >
          Đóng
        </button>
      </div>

      {/* Agent selector */}
      <div className="mb-3 grid grid-cols-2 gap-1.5">
        {AGENT_PROFILES.map((agent) => {
          const active = agent.id === selectedId;
          return (
            <button
              key={agent.id}
              type="button"
              onClick={() => {
                setSelectedId(agent.id);
              }}
              className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-left transition ${
                active
                  ? "border-[#4C8DF6] bg-[#4C8DF6]/15 text-white"
                  : "border-slate-700 bg-[#0F141B] text-slate-300 hover:border-slate-500"
              }`}
            >
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: agent.color }} />
              <span>{agent.name}</span>
            </button>
          );
        })}
      </div>

      {/* Navigation targets */}
      <div className="mb-3">
        <div className="mb-1.5 text-[11px] text-slate-400">Di chuyển tới vị trí</div>
        <div className="grid grid-cols-3 gap-1.5">
          <button
            type="button"
            onClick={() => {
              const profile = AGENT_PROFILES.find((p) => p.id === selectedId);
              sendTo((profile?.deskId as AnchorId | undefined) ?? "desk-1");
              sit(selectedId);
            }}
            className="rounded border border-slate-700 bg-[#0F141B] px-2 py-1.5 hover:border-[#5BD68A]"
          >
            Bàn riêng
          </button>
          <button
            type="button"
            onClick={() => {
              sendTo("meeting-2");
              sit(selectedId);
            }}
            className="rounded border border-slate-700 bg-[#0F141B] px-2 py-1.5 hover:border-[#8B5CF6]"
          >
            Phòng họp
          </button>
          <button
            type="button"
            onClick={() => {
              sendTo("lounge-1");
              sit(selectedId);
            }}
            className="rounded border border-slate-700 bg-[#0F141B] px-2 py-1.5 hover:border-[#F08A5D]"
          >
            Khu nghỉ
          </button>
        </div>
      </div>

      {/* Actions & States */}
      <div className="mb-3">
        <div className="mb-1.5 text-[11px] text-slate-400">Trạng thái & hành động</div>
        <div className="grid grid-cols-3 gap-1.5">
          <button
            type="button"
            onClick={() => {
              sit(selectedId);
            }}
            className="rounded border border-slate-700 bg-[#0F141B] px-2 py-1.5 hover:border-[#4C8DF6]"
          >
            Ngồi
          </button>
          <button
            type="button"
            onClick={() => {
              stand(selectedId);
            }}
            className="rounded border border-slate-700 bg-[#0F141B] px-2 py-1.5 hover:border-[#4C8DF6]"
          >
            Đứng
          </button>
          <button
            type="button"
            onClick={() => {
              setState(selectedId, "working");
            }}
            className="rounded border border-slate-700 bg-[#0F141B] px-2 py-1.5 hover:border-[#5BD68A]"
          >
            Gõ phím
          </button>
          <button
            type="button"
            onClick={() => {
              setState(selectedId, "thinking");
            }}
            className="rounded border border-slate-700 bg-[#0F141B] px-2 py-1.5 hover:border-[#8B5CF6]"
          >
            Suy nghĩ
          </button>
          <button
            type="button"
            onClick={() => {
              setState(selectedId, "idle");
            }}
            className="rounded border border-slate-700 bg-[#0F141B] px-2 py-1.5 hover:border-slate-400"
          >
            Nghỉ
          </button>
        </div>
      </div>

      {/* Speech input */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (speechDraft.trim().length > 0) {
            say(selectedId, speechDraft.trim());
          }
        }}
        className="flex gap-1.5"
      >
        <input
          type="text"
          value={speechDraft}
          onChange={(e) => {
            setSpeechDraft(e.target.value);
          }}
          placeholder="Nhập lời thoại..."
          className="min-w-0 flex-1 rounded border border-slate-700 bg-[#0F141B] px-2 py-1.5 text-xs text-slate-100 outline-none focus:border-[#4C8DF6]"
        />
        <button
          type="submit"
          className="rounded bg-[#4C8DF6] px-3 py-1.5 font-medium text-slate-950 hover:bg-[#6aa1fa]"
        >
          Nói
        </button>
      </form>
    </aside>
  );
}
