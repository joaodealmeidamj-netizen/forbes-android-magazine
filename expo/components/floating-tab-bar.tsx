import { router } from "expo-router";
import type { BottomTabBarProps } from "expo-router/js-tabs";
import { SymbolView } from "expo-symbols";
import { Platform, Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useAppColorScheme, useThemeColors } from "@/lib/theme";
import { useToastClearance } from "@/lib/toast-clearance";

import type { TabAction } from "./tab-action-shared";

const BAR_HEIGHT = 72;
const BAR_GAP = 14;
const SIDE_GAP = 14;

/** Bottom space a tab screen's scroll content needs to clear the floating tab bar. */
export function useTabBarClearance(): number {
  return BAR_HEIGHT + BAR_GAP * 2 + useSafeAreaInsets().bottom;
}

/**
 * Omnia's tab bar: a white capsule floating over the content, full width, with icon above label.
 * The selected tab sits on a soft grey pill. Used on Android and in Quick view (web).
 */
export function FloatingTabBar({
  state,
  descriptors,
  emitter,
  navigateToTab,
  action,
}: BottomTabBarProps & { action?: TabAction }) {
  const colors = useThemeColors();
  const dark = useAppColorScheme() === "dark";
  const insets = useSafeAreaInsets();
  useToastClearance(BAR_HEIGHT + BAR_GAP);

  const capsule = {
    backgroundColor: dark ? "#242426" : "#ffffff",
    borderWidth: 0.5,
    borderColor: dark ? "rgba(255,255,255,0.10)" : "rgba(0,0,0,0.05)",
    shadowColor: "#000000",
    shadowOpacity: dark ? 0.5 : 0.16,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 6 },
    elevation: 12,
    ...(Platform.OS === "web"
      ? ({ boxShadow: dark ? "0 8px 28px rgba(0,0,0,0.5)" : "0 8px 28px rgba(0,0,0,0.14)" } as object)
      : null),
  };

  const routes = state.routes.filter((r) => {
    const o = descriptors[r.key].options as {
      href?: string | null;
      tabBarItemStyle?: { display?: string };
    };
    return o.href !== null && o.tabBarItemStyle?.display !== "none";
  });

  return (
    <>
      {Platform.OS === "web" ? (
        <View
          pointerEvents="none"
          style={
            {
              position: "absolute",
              left: 0,
              right: 0,
              bottom: 0,
              height: BAR_HEIGHT + BAR_GAP * 2 + insets.bottom + 28,
              backgroundImage: `linear-gradient(to bottom, transparent, ${colors.background} 62%)`,
            } as object
          }
        />
      ) : null}
      <View
        pointerEvents="box-none"
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: BAR_GAP + insets.bottom,
          alignItems: "center",
          paddingHorizontal: SIDE_GAP,
        }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12, width: "100%" }}>
          <View
            accessibilityRole="tablist"
            style={[
              capsule,
              {
                flex: 1,
                flexDirection: "row",
                height: BAR_HEIGHT,
                padding: 6,
                borderRadius: BAR_HEIGHT / 2,
              },
            ]}
          >
            {routes.map((route) => {
              const { options } = descriptors[route.key];
              const focused = state.routes[state.index]?.key === route.key;
              const label =
                typeof options.tabBarLabel === "string" ? options.tabBarLabel : (options.title ?? route.name);
              const badge = options.tabBarBadge;
              const onPress = () => {
                const event = emitter.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
                if (!focused && !event.defaultPrevented) navigateToTab(route.key);
              };
              return (
                <Pressable
                  key={route.key}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: focused }}
                  accessibilityLabel={options.tabBarAccessibilityLabel ?? label}
                  onPress={onPress}
                  style={{
                    flex: 1,
                    paddingHorizontal: 2,
                    borderRadius: (BAR_HEIGHT - 12) / 2,
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 4,
                    backgroundColor: focused ? (dark ? "rgba(255,255,255,0.14)" : "rgba(0,0,0,0.09)") : "transparent",
                  }}
                >
                  <View>
                    {options.tabBarIcon?.({ focused, color: colors.foreground, size: 26 })}
                    {badge != null ? (
                      <View
                        style={{
                          position: "absolute",
                          top: -4,
                          right: -10,
                          minWidth: 18,
                          height: 18,
                          borderRadius: 9,
                          paddingHorizontal: 5,
                          backgroundColor: colors.destructive,
                          alignItems: "center",
                          justifyContent: "center",
                        }}
                      >
                        <Text style={{ color: "#fff", fontSize: 11, fontWeight: "600" }}>{String(badge)}</Text>
                      </View>
                    ) : null}
                  </View>
                  <Text numberOfLines={1} style={{ fontSize: 12, fontWeight: "700", color: colors.foreground }}>
                    {label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          {action ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={action.title}
              onPress={() => router.push(action.href)}
              style={[
                capsule,
                {
                  width: BAR_HEIGHT,
                  height: BAR_HEIGHT,
                  borderRadius: BAR_HEIGHT / 2,
                  alignItems: "center",
                  justifyContent: "center",
                },
              ]}
            >
              <SymbolView name={{ web: action.web } as never} tintColor={colors.foreground} size={26} />
            </Pressable>
          ) : null}
        </View>
      </View>
    </>
  );
}
