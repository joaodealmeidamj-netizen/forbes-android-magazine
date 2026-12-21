import { router } from "expo-router";
import { useState } from "react";

/**
 * True when this screen is the first one shown, with nothing behind it (a reload or a restored address).
 * Screens that only make sense when reached from another one send the reader to the app's normal opening instead.
 */
export function useOpenedDirectly(): boolean {
  const [openedDirectly] = useState(() => !router.canGoBack());
  return openedDirectly;
}
