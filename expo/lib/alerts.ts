import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Notifications from "expo-notifications";
import { useSyncExternalStore } from "react";
import { Platform } from "react-native";

import { defineNotifications } from "./os/notifications";

// The notification center: what happened in the app (a copy finished, a transfer ended, new files on the phone),
// kept on this phone. The same alert is also sent as a phone notification when the person allowed them; also while the
// app is open, so it shows on the phone like the notifications of any other app.

export type AlertCategory = "Ficheiros" | "Nuvem" | "Sistema";
export type AlertKind = "copy" | "move" | "delete" | "upload" | "download" | "share" | "newFiles" | "import" | "info";

export type Alert = {
  id: string;
  title: string;
  text: string;
  category: AlertCategory;
  kind: AlertKind;
  at: number;
  read: boolean;
  /** Something that did not go as hoped, or that needs the person: shown under "Importantes". */
  important: boolean;
};

const KEY = "omnia.alerts";
const LIMIT = 100;

const channels = defineNotifications({
  Ficheiros: { label: "Ficheiros", whileOpen: "banner" },
  Nuvem: { label: "Nuvem", whileOpen: "banner" },
  Sistema: { label: "Sistema", whileOpen: "banner" },
});
void channels;

let state: Alert[] = [];
const listeners = new Set<() => void>();

function set(next: Alert[]) {
  state = next.slice(0, LIMIT);
  AsyncStorage.setItem(KEY, JSON.stringify(state)).catch(() => {});
  listeners.forEach((l) => l());
}

AsyncStorage.getItem(KEY)
  .then((raw) => {
    if (!raw) return;
    // Alerts made before this finished loading stay on top.
    state = [...state, ...(JSON.parse(raw) as Alert[])].slice(0, LIMIT);
    listeners.forEach((l) => l());
  })
  .catch(() => {});

export function useAlerts(): Alert[] {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => void listeners.delete(l);
    },
    () => state,
    () => state,
  );
}

export const useUnreadCount = () => useAlerts().filter((a) => !a.read).length;

async function sendToPhone(alert: Alert) {
  if (Platform.OS === "web") return;
  try {
    if (!(await Notifications.getPermissionsAsync()).granted) return;
    await Notifications.scheduleNotificationAsync({
      content: { title: alert.title, body: alert.text, data: { lov: { kind: alert.category, id: alert.id } } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: 1, channelId: Platform.OS === "android" ? alert.category : undefined },
    });
  } catch {
    // The alert is in the center either way.
  }
}

/** Adds an alert to the center, and to the phone's notifications if the person allowed them. */
export function notify(input: { title: string; text: string; category: AlertCategory; kind: AlertKind; important?: boolean }): void {
  const alert: Alert = { id: `${Date.now()}${Math.random().toString(36).slice(2, 6)}`, at: Date.now(), read: false, important: false, ...input };
  set([alert, ...state]);
  void sendToPhone(alert);
}

export const markRead = (id: string) => set(state.map((a) => (a.id === id ? { ...a, read: true } : a)));
export const markAllRead = () => set(state.map((a) => ({ ...a, read: true })));
export const removeAlert = (id: string) => set(state.filter((a) => a.id !== id));
export const clearAlerts = () => set([]);

/** "Agora mesmo", "Há 20 minutos", "Há 1 hora", "Ontem", or the date. */
export function timeAgo(time: number, now = Date.now()): string {
  const minutes = Math.floor((now - time) / 60_000);
  if (minutes < 1) return "Agora mesmo";
  if (minutes < 60) return `Há ${minutes} ${minutes === 1 ? "minuto" : "minutos"}`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `Há ${hours} ${hours === 1 ? "hora" : "horas"}`;
  const days = Math.floor(hours / 24);
  if (days === 1) return "Ontem";
  if (days < 7) return `Há ${days} dias`;
  const d = new Date(time);
  return `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`;
}

/** "1 ficheiro", "3 ficheiros". */
export const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
