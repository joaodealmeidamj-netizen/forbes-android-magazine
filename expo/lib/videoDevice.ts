import { Platform } from "react-native";

// Rotation, brightness and keeping the screen on each need a native module. A build made before they were added does
// not have them, so each is loaded on its own and the player still opens (and just skips that feature) without it.
function optional<T>(load: () => T): T | null {
  if (Platform.OS === "web") return null;
  try {
    return load();
  } catch {
    return null;
  }
}

const orientation = optional(() => require("expo-screen-orientation") as typeof import("expo-screen-orientation"));
const brightness = optional(() => require("expo-brightness") as typeof import("expo-brightness"));
const navigationBar = optional(() => require("expo-navigation-bar") as typeof import("expo-navigation-bar"));
const awake = optional(() => require("expo-keep-awake") as typeof import("expo-keep-awake"));

export type Layout = "landscape" | "portrait";

/** Turns the screen to the given layout and keeps it there. Landscape follows either side of the phone. */
export async function lockLayout(layout: Layout) {
  if (!orientation) return;
  try {
    await orientation.lockAsync(layout === "landscape" ? orientation.OrientationLock.LANDSCAPE : orientation.OrientationLock.PORTRAIT_UP);
  } catch {
    // The phone refused: stay as it is.
  }
}

/** The app is a portrait app: leaving the player puts it back. */
export const restorePortrait = () => lockLayout("portrait");

/** False when this build cannot change the screen's brightness: the player then dims the picture instead. */
export const brightnessAvailable = brightness !== null;

export async function readBrightness(): Promise<number> {
  try {
    let value = await brightness?.getBrightnessAsync();
    // -1 means the screen follows the phone's own setting: start from that, so the first swipe does not jump.
    if (typeof value !== "number" || value < 0) value = await brightness?.getSystemBrightnessAsync();
    return typeof value === "number" && value >= 0 ? Math.min(1, value) : 0.5;
  } catch {
    return 0.5;
  }
}

export async function writeBrightness(value: number) {
  try {
    await brightness?.setBrightnessAsync(Math.min(1, Math.max(0.02, value)));
  } catch {
    // Keep the brightness it has.
  }
}

/** Gives the phone's own brightness setting back. */
export async function resetBrightness() {
  try {
    await brightness?.restoreSystemBrightnessAsync();
  } catch {
    // Nothing to give back.
  }
}

const TAG = "omnia-video";

/** The screen stays on while a video plays. */
export function keepAwake(on: boolean) {
  try {
    if (on) void awake?.activateKeepAwakeAsync(TAG).catch(() => {});
    else void awake?.deactivateKeepAwake(TAG)?.catch(() => {});
  } catch {
    // Not available in this build.
  }
}

/**
 * Full screen: hides the phone's back, home and menu buttons. A swipe from the edge brings them back for a moment and
 * they leave again by themselves. `false` gives them back.
 */
export function immersive(on: boolean) {
  try {
    navigationBar?.NavigationBar.setHidden(on);
  } catch {
    // Not available in this build: the buttons stay.
  }
}
