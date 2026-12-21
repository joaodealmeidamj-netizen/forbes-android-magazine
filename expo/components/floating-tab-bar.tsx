import { router } from "expo-router";
import type { BottomTabBarProps } from "expo-router/js-tabs";
import { SymbolView } from "expo-symbols";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { Platform, Pressable, Text, View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { tick } from "@/lib/haptics";
import { tempo } from "@/lib/motion";
import { useAppColorScheme, useThemeColors } from "@/lib/theme";
import { useToastClearance } from "@/lib/toast-clearance";

import type { TabAction } from "./tab-action-shared";

const BAR_HEIGHT = 72;
const BAR_GAP = 14;
const SIDE_GAP = 14;

const PILL_RADIUS = (BAR_HEIGHT - 12) / 2;

/** One tab: its icon and label come forward when selected and dip under the finger. */
function TabItem({
  focused,
  label,
  accessibilityLabel,
  onPress,
  children,
}: {
  focused: boolean;
  label: string;
  accessibilityLabel: string;
  onPress: () => void;
  children: ReactNode;
}) {
  const colors = useThemeColors();
  const selected = useSharedValue(focused ? 1 : 0);
  const pressed = useSharedValue(0);
  useEffect(() => {
    selected.value = withSpring(focused ? 1 : 0, { dampingRatio: 1, duration: tempo.card });
  }, [focused, selected]);
  const content = useAnimatedStyle(() => ({
    opacity: 0.55 + 0.45 * selected.value,
    transform: [{ scale: (1 + 0.08 * selected.value) * (1 - 0.06 * pressed.value) }],
  }));
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected: focused }}
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      onPressIn={() => {
        pressed.value = withSpring(1, { dampingRatio: 1, duration: tempo.press });
      }}
      onPressOut={() => {
        pressed.value = withSpring(0, { dampingRatio: 1, duration: tempo.press });
      }}
      style={{ flex: 1, paddingHorizontal: 2, borderRadius: PILL_RADIUS, alignItems: "center", justifyContent: "center" }}
    >
      <Animated.View style={[{ alignItems: "center", justifyContent: "center", gap: 4 }, content]}>
        {children}
        <Text numberOfLines={1} style={{ fontSize: 12, fontWeight: "700", color: colors.foreground }}>
          {label}
        </Text>
      </Animated.View>
    </Pressable>
  );
}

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

  const focusedIndex = routes.findIndex((r) => r.key === state.routes[state.index]?.key);
  const [itemWidth, setItemWidth] = useState(0);
  const pillX = useSharedValue(0);
  const placedAt = useRef(0);
  useEffect(() => {
    if (itemWidth <= 0 || focusedIndex < 0) return;
    const target = focusedIndex * itemWidth;
    // The first placement and a change of width (rotation) land at once; a tap slides.
    if (placedAt.current !== itemWidth) {
      placedAt.current = itemWidth;
      pillX.value = target;
      return;
    }
    pillX.value = withSpring(target, { dampingRatio: 1, duration: tempo.card });
  }, [focusedIndex, itemWidth, pillX]);
  const pill = useAnimatedStyle(() => ({ transform: [{ translateX: pillX.value }] }));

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
            <View
              style={{ flex: 1, flexDirection: "row" }}
              onLayout={(e) => setItemWidth(routes.length ? e.nativeEvent.layout.width / routes.length : 0)}
            >
              {/* One selection pill for the whole bar: it slides to the tab that was tapped. */}
              {itemWidth > 0 && focusedIndex >= 0 ? (
                <Animated.View
                  pointerEvents="none"
                  style={[
                    {
                      position: "absolute",
                      top: 0,
                      bottom: 0,
                      left: 0,
                      width: itemWidth,
                      borderRadius: PILL_RADIUS,
                      backgroundColor: dark ? "rgba(255,255,255,0.14)" : "rgba(0,0,0,0.09)",
                    },
                    pill,
                  ]}
                />
              ) : null}
              {routes.map((route) => {
                const { options } = descriptors[route.key];
                const focused = state.routes[state.index]?.key === route.key;
                const label =
                  typeof options.tabBarLabel === "string" ? options.tabBarLabel : (options.title ?? route.name);
                const badge = options.tabBarBadge;
                const onPress = () => {
                  const event = emitter.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
                  if (!focused && !event.defaultPrevented) {
                    tick();
                    navigateToTab(route.key);
                  }
                };
                return (
                  <TabItem
                    key={route.key}
                    focused={focused}
                    label={label}
                    accessibilityLabel={options.tabBarAccessibilityLabel ?? label}
                    onPress={onPress}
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
                  </TabItem>
                );
              })}
            </View>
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
