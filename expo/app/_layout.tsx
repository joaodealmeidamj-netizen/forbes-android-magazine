// Gesture handler must load before navigation modules (Expo Router requirement).
import { GestureHandlerRootView } from "react-native-gesture-handler";
import "../global.css";
import { Gloock_400Regular } from "@expo-google-fonts/gloock";
import Constants from "expo-constants";
import { useFonts } from "expo-font";
import { Stack, ThemeProvider } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { colorScheme } from "nativewind";
import { useEffect, useLayoutEffect } from "react";
import { Platform, View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { LaunchScreen } from "../components/LaunchScreen";
import { LovableApiGate } from "../components/lovable-api-gate";
import { storageAvailable } from "../lib/storage";
import { purgeExpired } from "../lib/trash";
import { LovablePreviewErrorReporter } from "../components/lovable-preview-error-reporter";
import { isEmbeddedWeb, LovablePreviewSafeArea } from "../components/lovable-preview-safe-area";
import { LovablePreviewTextSelection } from "../components/lovable-preview-text-selection";
import { LovableSimulatorGuard } from "../components/lovable-simulator-guard";
import { platformStackOptions } from "../components/native/stackOptions";
import { OSBridge } from "../components/os/OSBridge";
import { ExpandHost } from "../components/ui/ExpandCard";
import { useAskNotificationsOnce } from "../lib/askNotifications";
import { ReduceMotionSync, useEntranceReady } from "../lib/motion";
import { useOnboarding } from "../lib/onboarding";
import { captureRoot } from "../lib/abas";
import { navigationThemes, useAppColorScheme } from "../lib/theme";
import { AbasHost } from "../components/AbasHost";
import { PanelHost } from "../components/PanelHost";
import { LockScreen } from "../components/LockScreen";
import { PasscodeHost } from "../components/PasscodeHost";
import { ActionFxHost } from "../components/ActionFxHost";
import { TransferHost } from "../components/TransferHost";
import { ToastHost } from "../components/ui/Toast";

// Only Quick view has a document; the phone's type check has no DOM types.
declare const document: {
  documentElement: { classList: { toggle(token: string, force?: boolean): void } };
};

const userInterfaceStyle = Constants.expoConfig?.userInterfaceStyle ?? "light";

// A screen opened directly by a reload gets the home screen under it, so back works.
// Resolved from existing routes: an anchor naming a missing route throws on launch.
const homeRoutes =
  __DEV__ && isEmbeddedWeb
    ? require.context("./", true, /^\.\/(?:(?:\([^/]+\)\/)?index|\([^/]+\)\/_layout)\.[jt]sx?$/)
    : null;

/** Returns the route name of the app's home screen, or undefined when there is no single one. */
function findHomeRoute(routeFiles: string[]): string | undefined {
  const groups = routeFiles
    .filter((file) => /\/index\.[jt]sx?$/.test(file))
    .map((file) => /^\.\/(\([^/]+\))\//.exec(file)?.[1]);
  if (groups.includes(undefined)) return "index";
  if (groups.length !== 1) return undefined;
  // A group without its own _layout names its home route "(group)/index".
  const group = groups[0];
  // Expo Router splits an array group such as "(home,search)" into routes named per member.
  if (group?.includes(",")) return undefined;
  return routeFiles.some((file) => file.startsWith(`./${group}/_layout.`))
    ? group
    : `${group}/index`;
}

export const unstable_settings = {
  get anchor() {
    return homeRoutes ? findHomeRoute(homeRoutes.keys()) : undefined;
  },
};

export default function RootLayout() {
  useAskNotificationsOnce();
  const scheme = useAppColorScheme();
  const entranceReady = useEntranceReady();
  const onboarding = useOnboarding();
  // The headline face arrives on its own time: the app does not wait for it to open.
  useFonts({ Gloock_400Regular });

  // What has been in the trash for more than 30 days disappears when the app opens.
  useEffect(() => {
    if (storageAvailable) purgeExpired().catch(() => {});
  }, []);

  useLayoutEffect(() => {
    // Native applies app.json's userInterfaceStyle itself; on web nothing reads it, so seed NativeWind's store.
    if (Platform.OS !== "web") return;
    colorScheme.set(userInterfaceStyle === "automatic" ? "system" : userInterfaceStyle);
  }, []);

  useLayoutEffect(() => {
    // NativeWind's web store follows the OS while unpinned but only toggles <html>'s `dark` class from set().
    if (Platform.OS !== "web") return;
    document.documentElement.classList.toggle("dark", scheme === "dark");
  }, [scheme]);

  // A few milliseconds on Android and web, while storage answers which screens have had their entrance.
  const ready = entranceReady && onboarding.loaded;

  return (
    <View style={{ flex: 1 }}>
      {ready ? <App scheme={scheme} onboarded={onboarding.done} /> : null}
      {/* Never a blank screen: Omnia's symbol holds the opening, then clears to the first page. */}
      <LaunchScreen ready={ready} />
    </View>
  );
}

function App({ scheme, onboarded }: { scheme: "light" | "dark"; onboarded: boolean }) {
  return (
    // Native gesture components need this root, and Expo Router does not provide it.
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <LovablePreviewErrorReporter>
          <LovablePreviewSafeArea>
            <LovableSimulatorGuard>
              <ThemeProvider value={navigationThemes[scheme]}>
                <LovablePreviewTextSelection />
                <ReduceMotionSync />
                <OSBridge />
                <StatusBar style="auto" />
                {/* The view a picture is taken of for the cards of the abas. */}
                <View ref={captureRoot} collapsable={false} style={{ flex: 1 }}>
                <ExpandHost>
                  <LovableApiGate>
                  <Stack
                    screenOptions={{
                      headerShown: false,
                      ...platformStackOptions,
                    }}
                  >
                    {/* First opening: the welcome steps. Without redirectTo a blocked route lands on the first open screen (the policy page). */}
                    <Stack.Protected guard={!onboarded} redirectTo={{ name: "(tabs)" }}>
                      <Stack.Screen name="boas-vindas" />
                      <Stack.Screen name="permissao" />
                      <Stack.Screen name="utilizar" />
                    </Stack.Protected>
                    <Stack.Protected guard={onboarded} redirectTo={{ name: "boas-vindas" }}>
                      <Stack.Screen name="(tabs)" />
                      <Stack.Screen name="materia/[id]" />
                      <Stack.Screen name="pesquisa" />
                      <Stack.Screen name="explorar" />
                      <Stack.Screen name="lixo" />
                      <Stack.Screen name="limpeza" />
                      <Stack.Screen name="transferidos" />
                      <Stack.Screen name="notificacoes" />
                      <Stack.Screen name="bloqueio" />
                      <Stack.Screen name="gmail" />
                      <Stack.Screen name="amigos" />
                      <Stack.Screen name="unidades" />
                      <Stack.Screen name="nova-publicacao" options={{ animation: Platform.OS === "android" ? "slide_from_bottom" : "default" }} />
                      <Stack.Screen name="criar" options={{ animation: Platform.OS === "android" ? "slide_from_bottom" : "default" }} />
                      <Stack.Screen name="guardados" options={{ animation: Platform.OS === "android" ? "slide_from_right" : "default" }} />
                      <Stack.Screen name="publicacao/[id]" options={{ animation: Platform.OS === "android" ? "slide_from_right" : "default" }} />
                      <Stack.Screen name="comunidade/[id]" options={{ animation: Platform.OS === "android" ? "slide_from_right" : "default" }} />
                      {/* Readers rise from the bottom over a black screen, so opening a photo, video or song is smooth, not abrupt. */}
                      <Stack.Screen
                        name="ver/[tipo]"
                        options={{
                          animation: Platform.OS === "android" ? "fade_from_bottom" : "default",
                          contentStyle: { backgroundColor: "#000000" },
                        }}
                      />
                      <Stack.Screen
                        name="partilhado"
                        options={{
                          animation: Platform.OS === "android" ? "slide_from_right" : "default",
                        }}
                      />
                      {/* A folder slides in over the home page like the next page of the same app (Android's default looks like another app opening). */}
                      <Stack.Screen
                        name="pasta/[id]"
                        options={{
                          animation: Platform.OS === "android" ? "slide_from_right" : "default",
                        }}
                      />
                    </Stack.Protected>
                    {/* Reached from the welcome steps and from Perfil, so neither guard applies. */}
                    <Stack.Screen name="criar-conta" />
                    <Stack.Screen name="entrar" />
                  </Stack>
                  </LovableApiGate>
                </ExpandHost>
                </View>
                <AbasHost />
                <PanelHost />
                <PasscodeHost />
                <LockScreen />
                <TransferHost />
                <ActionFxHost />
                <ToastHost />
              </ThemeProvider>
            </LovableSimulatorGuard>
          </LovablePreviewSafeArea>
        </LovablePreviewErrorReporter>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
