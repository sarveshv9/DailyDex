
export const STORAGE_KEYS = {
  ACTIVE_TIMER: "@zen_active_timer",

  ROUTINE: "@zen_routine",

  TASKS: "@zen_tasks",

  LEGACY_TASKS: "@todo_tasks",

  SETUP_COMPLETE: "@zen_setup_complete",

  USER_PROFILE: "@zen_user_profile",

  USER_SETTINGS: "@zen_user_settings_v2",

  STATS: "@zen_stats",

  THEME: "@zen_theme",

  AUTO_THEME: "@zen_auto_theme",

  DARK_MODE: "@zen_dark_mode",

  CUSTOM_THEMES: "@zen_custom_themes",

  LEGACY_CUSTOM_THEME: "@zen_custom_theme",

  PROFILE_SETUP_COMPLETE: "@zen_profile_setup_complete",
} as const;

export type StorageKey = typeof STORAGE_KEYS[keyof typeof STORAGE_KEYS];

export const TIMER_STORAGE_KEY = STORAGE_KEYS.ACTIVE_TIMER;
export const ROUTINE_STORAGE_KEY = STORAGE_KEYS.ROUTINE;
export const TASKS_STORAGE_KEY = STORAGE_KEYS.TASKS;
export const SETUP_STORAGE_KEY = STORAGE_KEYS.SETUP_COMPLETE;
export const USER_PROFILE_STORAGE_KEY = STORAGE_KEYS.USER_PROFILE;
export const SETTINGS_STORAGE_KEY = STORAGE_KEYS.USER_SETTINGS;
export const STATS_STORAGE_KEY = STORAGE_KEYS.STATS;
export const THEME_STORAGE_KEY = STORAGE_KEYS.THEME;
export const AUTO_THEME_STORAGE_KEY = STORAGE_KEYS.AUTO_THEME;
export const DARK_MODE_STORAGE_KEY = STORAGE_KEYS.DARK_MODE;
export const CUSTOM_THEMES_STORAGE_KEY = STORAGE_KEYS.CUSTOM_THEMES;
export const PROFILE_SETUP_STORAGE_KEY = STORAGE_KEYS.PROFILE_SETUP_COMPLETE;
