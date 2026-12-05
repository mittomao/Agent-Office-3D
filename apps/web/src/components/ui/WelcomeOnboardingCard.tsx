import { CheckCircle2, Plus, Sparkles, X } from "lucide-react";

interface WelcomeOnboardingCardProps {
  onStartFirstTask: () => void;
  onDismiss: () => void;
}

const STEPS = [
  {
    num: "1",
    title: "Giao việc bằng tiếng Việt",
    desc: "Nhập yêu cầu tạo trang web, tra cứu thông tin hoặc viết kế hoạch — không cần biết code.",
  },
  {
    num: "2",
    title: "Đội ngũ AI tự phối hợp",
    desc: "Các robot tự chia việc, tra cứu, thực hiện và kiểm duyệt trực tiếp trong văn phòng 3D.",
  },
  {
    num: "3",
    title: "Xem trước & tải kết quả",
    desc: "Mở xem trực tiếp trang web/báo cáo đẹp mắt hoặc tải trọn bộ (.zip) trong tab Workspace.",
  },
] as const;

export function WelcomeOnboardingCard({
  onStartFirstTask,
  onDismiss,
}: WelcomeOnboardingCardProps) {
  return (
    <div
      role="region"
      aria-label="Hướng dẫn bắt đầu nhanh"
      className="animate-scale-in absolute bottom-16 left-4 z-20 w-[min(92vw,360px)] rounded-2xl border border-[#4C8DF6]/45 bg-[#1A212C]/95 p-4 text-slate-100 shadow-2xl shadow-black/50 backdrop-blur-md"
    >
      <div className="mb-3 flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#4C8DF6]/15 text-[#4C8DF6]">
            <Sparkles className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-xs font-bold text-white">Chào mừng đến Agent Office 3D</h2>
            <p className="text-[11px] text-slate-400">Bắt đầu chỉ với 3 bước đơn giản</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Đóng hướng dẫn"
          className="rounded-lg p-1 text-slate-400 transition hover:bg-[#0F141B] hover:text-white"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      <ol className="space-y-2.5 text-xs">
        {STEPS.map((step) => (
          <li key={step.num} className="flex items-start gap-2.5">
            <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#4C8DF6]/20 font-mono text-[10px] font-bold text-[#4C8DF6]">
              {step.num}
            </span>
            <div className="min-w-0">
              <div className="font-semibold text-slate-100">{step.title}</div>
              <p className="text-[11px] leading-relaxed text-slate-400">{step.desc}</p>
            </div>
          </li>
        ))}
      </ol>

      <div className="mt-4 flex items-center gap-2">
        <button
          type="button"
          onClick={() => {
            onDismiss();
            onStartFirstTask();
          }}
          className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#4C8DF6] px-3 py-2 text-xs font-semibold text-slate-950 transition hover:bg-[#6aa1fa]"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Giao việc đầu tiên</span>
        </button>
        <button
          type="button"
          onClick={onDismiss}
          className="flex items-center gap-1 rounded-xl border border-slate-700 bg-[#0F141B] px-3 py-2 text-xs font-medium text-slate-300 transition hover:text-white"
        >
          <CheckCircle2 className="h-3.5 w-3.5 text-[#5BD68A]" aria-hidden="true" />
          <span>Đã hiểu</span>
        </button>
      </div>
    </div>
  );
}
