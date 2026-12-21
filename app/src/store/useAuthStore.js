import { create } from 'zustand';
import * as SecureStore from 'expo-secure-store';
import { API_URL } from '../constants/config';

const TOKEN_KEY = 'nemo_jwt_token';

export const useAuthStore = create((set, get) => ({
  token: null,
  user: null,
  profile: null,
  ready: false,
  splashDone: false,
  themePreference: 'system',

  setThemePreference: (themePreference) => set({ themePreference }),
  completeSplash: () => set({ splashDone: true }),

  setAuth: async ({ token, user, profile }) => {
    await SecureStore.setItemAsync(TOKEN_KEY, token);
    set({ token, user, profile });
  },

  setProfile: (profile) =>
    set((state) => ({
      profile,
      user: profile
        ? { ...(state.user || {}), name: profile.name, email: profile.email }
        : state.user,
    })),

  logout: async () => {
    await SecureStore.deleteItemAsync(TOKEN_KEY).catch(() => {});
    set({ token: null, user: null, profile: null });
  },

  hydrate: async () => {
    try {
      const token = await SecureStore.getItemAsync(TOKEN_KEY);
      if (!token) {
        set({ ready: true });
        return;
      }
      const res = await fetch(`${API_URL}/auth/me`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        await SecureStore.deleteItemAsync(TOKEN_KEY).catch(() => {});
        set({ token: null, user: null, profile: null, ready: true });
        return;
      }
      const data = await res.json();
      set({
        token,
        user: data.user,
        profile: data.profile,
        ready: true,
      });
    } catch {
      // Keep token if offline so user can retry on screen
      const token = await SecureStore.getItemAsync(TOKEN_KEY).catch(() => null);
      set({ token, ready: true });
    }
  },
}));
