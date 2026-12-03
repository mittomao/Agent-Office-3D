import { beforeEach, describe, expect, it } from "vitest";
import { useAuthStore } from "../stores/authStore";

describe("useAuthStore", () => {
  beforeEach(() => {
    useAuthStore.getState().logout();
  });

  it("initializes signed out and clears errors", () => {
    const state = useAuthStore.getState();
    expect(state.user).toBeNull();
    expect(state.token).toBeNull();
    expect(state.loading).toBe(false);
    state.clearError();
    expect(useAuthStore.getState().error).toBeNull();
  });
});
