import { Bell, BellOff, Palette, Volume2, VolumeX, X } from "lucide-react";
import { useState } from "react";
import {
  useOfficeThemeStore,
  type FloorStyle,
  type LightingPreset,
  type QualityPreset,
} from "../../stores/officeThemeStore";
import {
  isDesktopNotificationSupported,
  requestDesktopNotificationPermission,
} from "../../utils/desktopNotifications";
import { playUiClick } from "../../utils/soundEffects";

const LIGHTING_OPTIONS: readonly { id: LightingPreset; label: string }[] = [
  { id: "sunset", label: "Hoàng hôn" },
  { id: "night", label: "Ban đêm" },
  { id: "day", label: "Ban ngày" },
];

const FLOOR_OPTIONS: readonly { id: FloorStyle; label: string }[] = [
  { id: "walnut", label: "Gỗ óc chó" },
  { id: "oak", label: "Gỗ sồi sáng" },
  { id: "slate", label: "Đá xám" },
];

const QUALITY_OPTIONS: readonly { id: QualityPreset; label: string }[] = [
  { id: "low", label: "Thấp" },
  { id: "medium", label: "Trung bình" },
  { id: "high", label: "Cao" },
];

export function OfficeCustomizer() {
  const [open, setOpen] = useState(false);
  const lightingPreset = useOfficeThemeStore((s) => s.lightingPreset);
  const floorStyle = useOfficeThemeStore((s) => s.floorStyle);
  const qualityPreset = useOfficeThemeStore((s) => s.qualityPreset);
  const showNeonRugs = useOfficeThemeStore((s) => s.showNeonRugs);
  const soundEnabled = useOfficeThemeStore((s) => s.soundEnabled);
  const notificationsEnabled = useOfficeThemeStore((s) => s.notificationsEnabled);
  const setLightingPreset = useOfficeThemeStore((s) => s.setLightingPreset);
  const setFloorStyle = useOfficeThemeStore((s) => s.setFloorStyle);
  const setQualityPreset = useOfficeThemeStore((s) => s.setQualityPreset);
  const toggleNeonRugs = useOfficeThemeStore((s) => s.toggleNeonRugs);
  const toggleSound = useOfficeThemeStore((s) => s.toggleSound);
  const setNotificationsEnabled = useOfficeThemeStore((s) => s.setNotificationsEnabled);

  const handleToggleNotifications = async () => {
    if (notificationsEnabled) {
      setNotificationsEnabled(false);
      return;
    }
    const perm = await requestDesktopNotificationPermission();
    setNotificationsEnabled(perm === "granted");
  };

  return (
    <div className="absolute left-4 top-3 z-20 flex items-start gap-2">
      <button
        type="button"
        onClick={() => {
          setOpen((v) => !v);
          playUiClick();
        }}
        aria-expanded={open}
        aria-label="Tùy biến văn phòng"
        className="flex items-center gap-1.5 rounded-xl border border-slate-700/80 bg-[#1A212C]/90 px-3 py-1.5 text-xs font-medium text-slate-200 shadow-lg backdrop-blur hover:border-[#4C8DF6]"
      >
        <Palette className="h-3.5 w-3.5 text-[#4C8DF6]" aria-hidden="true" />
        <span>Tùy biến</span>
      </button>

      <button
        type="button"
        onClick={() => {
          toggleSound();
        }}
        aria-label={soundEnabled ? "Tắt âm thanh thông báo" : "Bật âm thanh thông báo"}
        className="flex items-center gap-1.5 rounded-xl border border-slate-700/80 bg-[#1A212C]/90 px-2.5 py-1.5 text-xs font-medium text-slate-200 shadow-lg backdrop-blur hover:border-[#4C8DF6]"
      >
        {soundEnabled ? (
          <Volume2 className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
        ) : (
          <VolumeX className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
        )}
        <span>{soundEnabled ? "Âm thanh: Bật" : "Âm thanh: Tắt"}</span>
      </button>

      {isDesktopNotificationSupported() && (
        <button
          type="button"
          onClick={() => {
            void handleToggleNotifications();
          }}
          title="Nhận thông báo trình duyệt khi tác vụ hoàn thành hoặc cần duyệt lúc bạn đang ở tab khác"
          aria-label={notificationsEnabled ? "Tắt thông báo trình duyệt" : "Bật thông báo trình duyệt"}
          className="flex items-center gap-1.5 rounded-xl border border-slate-700/80 bg-[#1A212C]/90 px-2.5 py-1.5 text-xs font-medium text-slate-200 shadow-lg backdrop-blur hover:border-[#4C8DF6]"
        >
          {notificationsEnabled ? (
            <Bell className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
          ) : (
            <BellOff className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
          )}
          <span>{notificationsEnabled ? "Thông báo: Bật" : "Thông báo: Tắt"}</span>
        </button>
      )}

      {open && (
        <div
          role="dialog"
          aria-label="Bảng tùy biến không gian 3D"
          className="w-64 rounded-2xl border border-slate-700 bg-[#1A212C]/95 p-3.5 text-xs text-slate-100 shadow-2xl backdrop-blur"
        >
          <div className="mb-3 flex items-center justify-between border-b border-slate-800 pb-2">
            <span className="font-bold">Tùy biến văn phòng</span>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
              }}
              aria-label="Đóng bảng tùy biến"
              className="rounded p-1 text-slate-400 hover:text-white"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="mb-3">
            <div className="mb-1.5 text-[11px] font-semibold text-slate-400">Ánh sáng & Khung giờ</div>
            <div className="grid grid-cols-3 gap-1.5">
              {LIGHTING_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setLightingPreset(opt.id);
                    playUiClick();
                  }}
                  className={`rounded-lg border px-2 py-1.5 text-[11px] font-medium transition ${
                    lightingPreset === opt.id
                      ? "border-[#4C8DF6] bg-[#4C8DF6]/20 text-[#4C8DF6]"
                      : "border-slate-700 bg-[#0F141B] text-slate-300 hover:border-slate-500"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="mb-3">
            <div className="mb-1.5 text-[11px] font-semibold text-slate-400">Chất liệu sàn</div>
            <div className="grid grid-cols-3 gap-1.5">
              {FLOOR_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setFloorStyle(opt.id);
                    playUiClick();
                  }}
                  className={`rounded-lg border px-2 py-1.5 text-[11px] font-medium transition ${
                    floorStyle === opt.id
                      ? "border-[#5BD68A] bg-[#5BD68A]/20 text-[#5BD68A]"
                      : "border-slate-700 bg-[#0F141B] text-slate-300 hover:border-slate-500"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="mb-3">
            <div className="mb-1.5 text-[11px] font-semibold text-slate-400">Chất lượng đồ họa 3D</div>
            <div className="grid grid-cols-3 gap-1.5">
              {QUALITY_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setQualityPreset(opt.id);
                    playUiClick();
                  }}
                  className={`rounded-lg border px-2 py-1.5 text-[11px] font-medium transition ${
                    qualityPreset === opt.id
                      ? "border-[#F59E0B] bg-[#F59E0B]/20 text-[#F59E0B]"
                      : "border-slate-700 bg-[#0F141B] text-slate-300 hover:border-slate-500"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <label className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-800 bg-[#0F141B] px-3 py-2">
            <span className="text-[11px] text-slate-200">Viền thảm phát sáng Neon</span>
            <input
              type="checkbox"
              checked={showNeonRugs}
              onChange={() => {
                toggleNeonRugs();
                playUiClick();
              }}
              className="h-3.5 w-3.5 accent-[#4C8DF6]"
            />
          </label>
        </div>
      )}
    </div>
  );
}
