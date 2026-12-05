import { Keyboard, X } from "lucide-react";
import { useEffect } from "react";

interface ShortcutsModalProps {
  open: boolean;
  onClose: () => void;
}

const SHORTCUTS: readonly { keys: readonly string[]; label: string }[] = [
  { keys: ["⌘ / Ctrl", "K"], label: "Mở hộp thoại Giao việc mới" },
  { keys: ["⌘ / Ctrl", "Enter"], label: "Gửi nhanh trong hộp thoại Giao việc / Thử lại" },
  { keys: ["B", "hoặc", "["], label: "Thu gọn / Mở rộng thanh điều hướng bên trái" },
  { keys: ["1"], label: "Chuyển sang tab Văn phòng 3D" },
  { keys: ["2"], label: "Chuyển sang tab Bảng công việc" },
  { keys: ["3"], label: "Chuyển sang tab Chi phí" },
  { keys: ["4"], label: "Chuyển sang tab Nhật ký sự kiện" },
  { keys: ["5"], label: "Chuyển sang tab Workspace" },
  { keys: ["D"], label: "Bật / Tắt bảng điều khiển Robot (trên Văn phòng 3D)" },
  { keys: ["Space"], label: "Tạm dừng / Tiếp tục khi đang Phát lại trên 3D" },
  { keys: ["?"], label: "Mở bảng tra cứu phím tắt này" },
  { keys: ["Esc"], label: "Đóng hộp thoại đang mở" },
];

export function ShortcutsModal({ open, onClose }: ShortcutsModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="shortcuts-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="animate-fade-in fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
    >
      <div className="animate-scale-in w-full max-w-md rounded-2xl border border-slate-800 bg-[#1A212C] p-5 text-slate-100 shadow-2xl">
        <div className="mb-4 flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <Keyboard className="h-4 w-4 text-[#4C8DF6]" aria-hidden="true" />
            <h2 id="shortcuts-modal-title" className="text-sm font-bold">
              Phím tắt nhanh
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng bảng phím tắt"
            className="rounded-lg border border-slate-700 bg-[#0F141B] p-1 text-slate-400 hover:text-slate-100"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <ul className="space-y-2 text-xs">
          {SHORTCUTS.map((item) => (
            <li
              key={item.label}
              className="flex items-center justify-between gap-3 rounded-xl border border-slate-800/80 bg-[#0F141B]/70 px-3 py-2"
            >
              <span className="text-slate-300">{item.label}</span>
              <span className="flex shrink-0 items-center gap-1">
                {item.keys.map((k, idx) =>
                  k === "hoặc" ? (
                    <span key={`${k}-${String(idx)}`} className="text-[10px] text-slate-500">
                      /
                    </span>
                  ) : (
                    <kbd
                      key={`${k}-${String(idx)}`}
                      className="rounded-md border border-slate-700 bg-[#1A212C] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-200"
                    >
                      {k}
                    </kbd>
                  ),
                )}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
