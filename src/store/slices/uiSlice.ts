import { createSlice, PayloadAction, createAction } from "@reduxjs/toolkit";
import { readActiveUserId, readLanguagePreference, saveLanguagePreference } from "@/lib/i18n/languagePreference";
import { readSavedTheme, saveTheme } from "@/lib/theme";
import { readTranslationLanguage, saveTranslationLanguage, TranslationLanguage } from "@/lib/translation";

// ─── Types ────────────────────────────────────────────────────────────────────

export interface RetryStatus {
  label: string;
  attempt: number;
  maxAttempts: number;
  nextRetryAt: number;
}

export interface LocalePreferences {
  date: string;
  time: string;
  number: string;
}

export interface ThemeState {
  mode: "light" | "dark";
  language: "en" | "ar" | "es" | "fr";
  /** Language messages are translated into (#83); null follows `language`. */
  translationLanguage: TranslationLanguage | null;
  /** Account locale preferences for date, time, and number formatting. */
  localePreferences: LocalePreferences;
  retryStatus: RetryStatus | null;
  sidebarOpen: boolean;
  notifications: NotificationItem[];
  notificationHistoryOpen: boolean;
  modals: Record<string, boolean>;
}

const initialState: ThemeState = {
  mode: "dark", // Default to dark mode
  // Stored preference, applied before render (#291)
  language: typeof window !== "undefined" ? readLanguagePreference(readActiveUserId()) : "en",
  translationLanguage: typeof window !== "undefined" ? readTranslationLanguage() : null,
  localePreferences: typeof window !== "undefined" ? readLocalePreference(readActiveUserId()) : {
    date: "en-US",
    time: "en-US",
    number: "en-US",
  },
  retryStatus: null,
  sidebarOpen: false,
  notifications: typeof window !== "undefined" ? loadPersistedNotifications() : [],
  notificationHistoryOpen: false,
  modals: {},
};

// Create action for initialization
export const initializeUI = createAction("ui/initialize", () => {
  // Get theme and language from localStorage or use defaults
  // Validated: only "light"/"dark" are used (#297)
  const savedTheme = typeof window !== "undefined" ? readSavedTheme() : null;

  // Validated per-user / device language preference (#291)
  const savedLanguage =
    typeof window !== "undefined" ? readLanguagePreference(readActiveUserId()) : null;

  return {
    payload: {
      theme: savedTheme || "dark",
      language: savedLanguage || "en",
    },
  };
});

// ─── Slice ────────────────────────────────────────────────────────────────────

export const uiSlice = createSlice({
  name: "ui",
  initialState,
  reducers: {
    toggleTheme: (state) => {
      state.mode = state.mode === "light" ? "dark" : "light";
      // An explicit user choice is persisted (#296)
      if (typeof window !== "undefined") saveTheme(state.mode);
    },
    setTheme: (state, action: PayloadAction<"light" | "dark">) => {
      state.mode = action.payload;
      // An explicit user choice is persisted (#296)
      if (typeof window !== "undefined") saveTheme(state.mode);
    },
    /** Apply a theme derived from the system preference without persisting it (#296). */
    applyTheme: (state, action: PayloadAction<"light" | "dark">) => {
      state.mode = action.payload;
    },
    /** Set the "translate messages into" preference; null follows the app language (#83). */
    setTranslationLanguage: (state, action: PayloadAction<TranslationLanguage | null>) => {
      state.translationLanguage = action.payload;
      if (typeof window !== "undefined") saveTranslationLanguage(action.payload);
    },
    setLanguage: (state, action: PayloadAction<"en" | "ar" | "es" | "fr">) => {
      state.language = action.payload;
      // Saved for the signed-in user, or as the device preference when signed out (#291)
      if (typeof window !== "undefined") saveLanguagePreference(action.payload, readActiveUserId());
    },
    /** Switch language without saving it (e.g. restoring a user's choice at sign-in) (#291). */
    applyLanguage: (state, action: PayloadAction<"en" | "ar" | "es" | "fr">) => {
      state.language = action.payload;
    },
    /**
     * Set account locale preferences for date, time, and number formatting.
     * Persists to localStorage for the signed-in user / device.
     */
    setLocalePreferences: (state, action: PayloadAction<Partial<LocalePreferences>>) => {
      state.localePreferences = { ...state.localePreferences, ...action.payload };
      if (typeof window !== "undefined") saveLocalePreference(action.payload, readActiveUserId());
    },
    /**
     * Called by the retry interceptor before each retry attempt.
     * Overwrites any previous status with the latest attempt info.
     * Defaults maxAttempts to RETRY_POLICY.maxAttempts when omitted.
     */
    setRetryStatus: (
      state,
      action: PayloadAction<Omit<RetryStatus, "maxAttempts"> & { maxAttempts?: number }>
    ) => {
      state.retryStatus = {
        ...action.payload,
        maxAttempts: action.payload.maxAttempts ?? RETRY_POLICY.maxAttempts,
      };
    },
    /**
     * Called by the retry interceptor when the request finally succeeds,
     * permanently fails, or is not eligible for retry.
     */
    clearRetryStatus: (state) => {
      state.retryStatus = null;
    },

    // ── Notification History Reducers (#318) ──

    addNotification: (
      state,
      action: PayloadAction<{
        id?: string;
        type?: "success" | "error" | "warning" | "info";
        category?: NotificationCategory;
        title: string;
        message: string;
        timestamp?: string;
        read?: boolean;
        link?: string;
        metadata?: {
          status?: "pending" | "confirmed" | "failed" | "info";
          transactionHash?: string;
          conversationId?: string;
        };
      }>
    ) => {
      const id = action.payload.id || `notif-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const item: NotificationItem = {
        id,
        type: action.payload.type || "info",
        category: action.payload.category || "system",
        title: action.payload.title,
        message: action.payload.message,
        timestamp: action.payload.timestamp || new Date().toISOString(),
        read: action.payload.read ?? false,
        link: action.payload.link,
        metadata: action.payload.metadata,
      };

      const existingIndex = state.notifications.findIndex((n) => n.id === id);
      if (existingIndex >= 0) {
        state.notifications[existingIndex] = item;
      } else {
        state.notifications.unshift(item);
      }

      if (state.notifications.length > MAX_NOTIFICATION_HISTORY) {
        state.notifications = state.notifications.slice(0, MAX_NOTIFICATION_HISTORY);
      }

      savePersistedNotifications(state.notifications);
    },
    markNotificationAsRead: (state, action: PayloadAction<string>) => {
      const item = state.notifications.find((n) => n.id === action.payload);
      if (item) {
        item.read = true;
        savePersistedNotifications(state.notifications);
      }
    },
    markAllNotificationsAsRead: (state) => {
      state.notifications.forEach((n) => {
        n.read = true;
      });
      savePersistedNotifications(state.notifications);
    },
    clearNotification: (state, action: PayloadAction<string>) => {
      state.notifications = state.notifications.filter((n) => n.id !== action.payload);
      savePersistedNotifications(state.notifications);
    },
    clearAllNotifications: (state) => {
      state.notifications = [];
      clearPersistedNotifications();
    },
    setNotificationHistoryOpen: (state, action: PayloadAction<boolean>) => {
      state.notificationHistoryOpen = action.payload;
    },
    toggleNotificationHistory: (state) => {
      state.notificationHistoryOpen = !state.notificationHistoryOpen;
    },
  },
  extraReducers: (builder) => {
    builder.addCase(initializeUI, (state, action) => {
      state.mode = action.payload.theme;
      state.language = action.payload.language;
      if (typeof window !== "undefined") {
        state.notifications = loadPersistedNotifications();
      }
    });

    // Clear notifications on logout / auth clear (#318)
    builder.addCase("auth/clearAuth", (state) => {
      state.notifications = [];
      state.notificationHistoryOpen = false;
      clearPersistedNotifications();
    });
    builder.addCase("auth/logout/fulfilled", (state) => {
      state.notifications = [];
      state.notificationHistoryOpen = false;
      clearPersistedNotifications();
    });
  },
});

export const {
  toggleTheme,
  setTheme,
  applyTheme,
  setLanguage,
  applyLanguage,
  setTranslationLanguage,
  setLocalePreferences,
  setRetryStatus,
  clearRetryStatus,
  addNotification,
  markNotificationAsRead,
  markAllNotificationsAsRead,
  clearNotification,
  clearAllNotifications,
  setNotificationHistoryOpen,
  toggleNotificationHistory,
} = uiSlice.actions;

export default uiSlice.reducer;
