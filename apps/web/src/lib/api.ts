import { useAuthStore } from "../stores/authStore";

/**
 * Wrapper around `fetch` that automatically attaches the current JWT Bearer token
 * and logs out cleanly if the server responds with 401 Unauthorized.
 */
export async function apiFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const token = useAuthStore.getState().token;
  const headers = new Headers(init?.headers);
  if (token && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const response = await fetch(input, { ...init, headers });
  if (response.status === 401 && token) {
    useAuthStore.getState().logout();
  }
  return response;
}
