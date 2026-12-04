import { Ionicons } from "@expo/vector-icons";
import { create } from "zustand";

export type DialogButtonStyle = "default" | "cancel" | "destructive" | "primary";
export type DialogTone = "info" | "warning" | "danger" | "success";

export interface DialogButton {
  text: string;
  style?: DialogButtonStyle;
  onPress?: () => void | Promise<void>;
}

export interface DialogOptions {
  title: string;
  message?: string;
  buttons?: DialogButton[];
  tone?: DialogTone;
  icon?: keyof typeof Ionicons.glyphMap;
  cancelable?: boolean;
}

interface DialogState {
  visible: boolean;
  options: DialogOptions | null;
  hostStack: string[];
  showDialog: (options: DialogOptions) => void;
  hideDialog: () => void;
  registerHost: (id: string) => void;
  unregisterHost: (id: string) => void;
}

export const useDialogStore = create<DialogState>((set) => ({
  visible: false,
  options: null,
  hostStack: [],

  showDialog: (options) =>
    set({
      visible: true,
      options: {
        ...options,
        cancelable: options.cancelable ?? true,
        buttons:
          options.buttons && options.buttons.length > 0
            ? options.buttons
            : [{ text: "OK", style: "primary" }],
      },
    }),

  hideDialog: () => set({ visible: false }),

  registerHost: (id) =>
    set((state) => ({
      hostStack: state.hostStack.includes(id)
        ? state.hostStack
        : [...state.hostStack, id],
    })),

  unregisterHost: (id) =>
    set((state) => ({
      hostStack: state.hostStack.filter((hostId) => hostId !== id),
    })),
}));

/**
 * Imperative helper to present the custom Zen DecisionModal from anywhere
 * (components, hooks, stores, or async handlers) without native alerts.
 */
export function showDialog(options: DialogOptions): void {
  useDialogStore.getState().showDialog(options);
}

export function hideDialog(): void {
  useDialogStore.getState().hideDialog();
}
