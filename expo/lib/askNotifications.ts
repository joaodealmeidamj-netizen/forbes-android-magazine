import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect } from "react";

import { askNotificationPermission, useNotificationPermission } from "./os/notifications";

const ASKED = "omnia.notifications.asked.v1";

/** Asks once, the first time the app opens, to show its notices on the phone. Later, Notificações has the button. */
export function useAskNotificationsOnce() {
  const { state } = useNotificationPermission();
  useEffect(() => {
    if (state !== "undetermined") return;
    let live = true;
    AsyncStorage.getItem(ASKED)
      .then(async (seen) => {
        if (!live || seen) return;
        await AsyncStorage.setItem(ASKED, "1");
        await askNotificationPermission();
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [state]);
}
