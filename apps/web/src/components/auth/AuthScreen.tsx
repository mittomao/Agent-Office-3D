import { Eye, EyeOff, LogIn, Sparkles, UserPlus } from "lucide-react";
import { useState } from "react";
import { useAuthStore } from "../../stores/authStore";

export function AuthScreen() {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("demo@agentoffice.vn");
  const [password, setPassword] = useState("123456");
  const [showPassword, setShowPassword] = useState(false);
  const [name, setName] = useState("");

  const login = useAuthStore((s) => s.login);
  const register = useAuthStore((s) => s.register);
  const loading = useAuthStore((s) => s.loading);
  const error = useAuthStore((s) => s.error);
  const clearError = useAuthStore((s) => s.clearError);

  const handleSubmit = async (event: React.FormEvent): Promise<void> => {
    event.preventDefault();
    if (mode === "login") {
      await login(email, password);
    } else {
      await register(email, password, name);
    }
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#0F141B] px-4 text-slate-100">
      {/* Ambient radial glow + subtle dot pattern */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-35"
        style={{
          backgroundImage: "radial-gradient(rgba(148, 163, 184, 0.22) 1px, transparent 1px)",
          backgroundSize: "24px 24px",
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 left-1/2 h-96 w-96 -translate-x-1/2 rounded-full bg-[#4C8DF6]/20 blur-[120px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 right-1/4 h-80 w-80 rounded-full bg-[#5BD68A]/15 blur-[120px]"
      />

      <div className="animate-scale-in relative z-10 w-full max-w-md rounded-2xl border border-slate-700/70 bg-[#1A212C]/90 p-6 shadow-2xl shadow-black/50 backdrop-blur-xl">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#5BD68A]/30 bg-gradient-to-br from-[#5BD68A]/20 to-[#4C8DF6]/20 text-[#5BD68A] shadow-inner">
            <Sparkles className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight">
              Agent <span className="text-[#4C8DF6]">Office</span> 3D
            </h1>
            <p className="text-xs text-slate-400">Văn phòng 3D nơi các AI agent làm việc cùng bạn.</p>
          </div>
        </div>

        <div className="mb-5 grid grid-cols-2 gap-1 rounded-xl border border-slate-800/80 bg-[#0F141B] p-1">
          <button
            type="button"
            onClick={() => {
              setMode("login");
              clearError();
            }}
            className={`rounded-lg py-2 text-xs font-semibold transition focus:outline-none focus:ring-2 focus:ring-[#4C8DF6] ${
              mode === "login"
                ? "bg-[#1A212C] text-white shadow-sm"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            Đăng nhập
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("register");
              clearError();
            }}
            className={`rounded-lg py-2 text-xs font-semibold transition focus:outline-none focus:ring-2 focus:ring-[#4C8DF6] ${
              mode === "register"
                ? "bg-[#1A212C] text-white shadow-sm"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            Đăng ký
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="mb-4 rounded-xl border border-rose-500/40 bg-rose-950/50 px-3 py-2 text-xs text-rose-200"
          >
            {error}
          </div>
        )}

        <form
          onSubmit={(e) => {
            void handleSubmit(e);
          }}
          className="space-y-4"
        >
          {mode === "register" && (
            <div>
              <label htmlFor="auth-name" className="mb-1.5 block text-xs font-medium text-slate-300">
                Họ và tên
              </label>
              <input
                id="auth-name"
                type="text"
                required
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                }}
                placeholder="Nguyễn Văn A"
                className="w-full rounded-xl border border-slate-700 bg-[#0F141B] px-3 py-2.5 text-sm text-slate-100 outline-none transition focus:border-[#4C8DF6] focus:ring-1 focus:ring-[#4C8DF6]"
              />
            </div>
          )}

          <div>
            <label htmlFor="auth-email" className="mb-1.5 block text-xs font-medium text-slate-300">
              Email
            </label>
            <input
              id="auth-email"
              type="email"
              required
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
              }}
              placeholder="you@example.com"
              className="w-full rounded-xl border border-slate-700 bg-[#0F141B] px-3 py-2.5 text-sm text-slate-100 outline-none transition focus:border-[#4C8DF6] focus:ring-1 focus:ring-[#4C8DF6]"
            />
          </div>

          <div>
            <label
              htmlFor="auth-password"
              className="mb-1.5 block text-xs font-medium text-slate-300"
            >
              Mật khẩu
            </label>
            <div className="relative">
              <input
                id="auth-password"
                type={showPassword ? "text" : "password"}
                required
                minLength={6}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                }}
                placeholder="Ít nhất 6 ký tự"
                className="w-full rounded-xl border border-slate-700 bg-[#0F141B] py-2.5 pl-3 pr-10 text-sm text-slate-100 outline-none transition focus:border-[#4C8DF6] focus:ring-1 focus:ring-[#4C8DF6]"
              />
              <button
                type="button"
                onClick={() => {
                  setShowPassword((v) => !v);
                }}
                aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 transition hover:text-slate-200 focus:outline-none focus:ring-2 focus:ring-[#4C8DF6]"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#4C8DF6] px-4 py-2.5 text-sm font-semibold text-slate-950 shadow-md shadow-[#4C8DF6]/20 transition hover:bg-[#6aa1fa] focus:outline-none focus:ring-2 focus:ring-[#4C8DF6] focus:ring-offset-2 focus:ring-offset-[#1A212C] disabled:opacity-60"
          >
            {mode === "login" ? (
              <LogIn className="h-4 w-4" aria-hidden="true" />
            ) : (
              <UserPlus className="h-4 w-4" aria-hidden="true" />
            )}
            <span>
              {loading
                ? "Đang xử lý..."
                : mode === "login"
                  ? "Vào văn phòng 3D"
                  : "Tạo tài khoản"}
            </span>
          </button>
        </form>

        {mode === "login" && (
          <button
            type="button"
            disabled={loading}
            onClick={() => {
              void login("demo@agentoffice.vn", "123456");
            }}
            className="mt-3 w-full rounded-xl border border-slate-700 bg-[#0F141B]/80 px-4 py-2 text-xs font-medium text-slate-300 transition hover:border-[#5BD68A] hover:text-[#5BD68A] focus:outline-none focus:ring-2 focus:ring-[#5BD68A]"
          >
            Đăng nhập nhanh bằng tài khoản Demo
          </button>
        )}
      </div>
    </div>
  );
}
