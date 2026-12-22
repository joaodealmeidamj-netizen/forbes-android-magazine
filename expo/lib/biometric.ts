import { Platform } from "react-native";

// Fingerprint (or face) as a quicker way to give the cloud code. A build made before the native module was added does
// not have it, so it is loaded on its own: without it the code screen simply has no fingerprint button.
let auth: typeof import("expo-local-authentication") | null = null;
if (Platform.OS !== "web") {
  try {
    auth = require("expo-local-authentication");
  } catch {
    auth = null;
  }
}

/** Whether this phone can check a fingerprint or face now (the hardware exists and one is registered). */
export async function biometricAvailable(): Promise<boolean> {
  try {
    return Boolean(auth && (await auth.hasHardwareAsync()) && (await auth.isEnrolledAsync()));
  } catch {
    return false;
  }
}

/** Asks for the fingerprint. True only when the phone confirmed it was the owner; the code stays the way in otherwise. */
export async function confirmWithBiometric(reason: string): Promise<boolean> {
  try {
    const result = await auth?.authenticateAsync({
      promptMessage: reason,
      cancelLabel: "Usar o código",
      disableDeviceFallback: true,
    });
    return Boolean(result?.success);
  } catch {
    return false;
  }
}
