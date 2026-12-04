import { create } from "zustand";
import { useEventStore } from "./eventStore";

export interface AuthUser {
  id: string;
  email: string;
  name: string;
}

const STORAGE_KEY = "agent_office_auth";

interface StoredAuth {
  user: AuthUser;
  token: string;
}

function readStoredAuth(): StoredAuth | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as StoredAuth;
  } catch {
    return null;
  }
}

function writeStoredAuth(auth: StoredAuth | null): void {
  if (typeof window === "undefined") return;
  try {
    if (auth) {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(auth));
    } else {
      window.localStorage.removeItem(STORAGE_KEY);
    }
  } catch {
    // Ignore storage quota errors
  }
}

interface AuthStoreState {
  user: AuthUser | null;
  token: string | null;
  loading: boolean;
  error: string | null;
  login: (email: string, password: string) => Promise<boolean>;
  register: (email: string, password: string, name: string) => Promise<boolean>;
  logout: () => void;
  clearError: () => void;
}

const initial = readStoredAuth();

export const useAuthStore = create<AuthStoreState>((set) => ({
  user: initial?.user ?? null,
  token: initial?.token ?? null,
  loading: false,
  error: null,
  login: async (email, password) => {
    set({ loading: true, error: null });
    try {
      const response = await fetch("/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = (await response.json()) as { user?: AuthUser; token?: string; error?: string };
      if (!response.ok || !data.user || !data.token) {
        set({ loading: false, error: data.error ?? "Đăng nhập thất bại" });
        return false;
      }
      writeStoredAuth({ user: data.user, token: data.token });
      useEventStore.getState().clearEvents();
      set({ user: data.user, token: data.token, loading: false, error: null });
      return true;
    } catch {
      set({ loading: false, error: "Không thể kết nối tới máy chủ" });
      return false;
    }
  },
  register: async (email, password, name) => {
    set({ loading: true, error: null });
    try {
      const response = await fetch("/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, name }),
      });
      const data = (await response.json()) as { user?: AuthUser; token?: string; error?: string };
      if (!response.ok || !data.user || !data.token) {
        set({ loading: false, error: data.error ?? "Đăng ký thất bại" });
        return false;
      }
      writeStoredAuth({ user: data.user, token: data.token });
      useEventStore.getState().clearEvents();
      set({ user: data.user, token: data.token, loading: false, error: null });
      return true;
    } catch {
      set({ loading: false, error: "Không thể kết nối tới máy chủ" });
      return false;
    }
  },
  logout: () => {
    writeStoredAuth(null);
    useEventStore.getState().clearEvents();
    set({ user: null, token: null, error: null });
  },
  clearError: () => {
    set({ error: null });
  },
}));
