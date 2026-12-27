import { Image } from "expo-image";
import { router } from "expo-router";
import type { BottomTabBarProps } from "expo-router/js-tabs";
import { SymbolView } from "expo-symbols";
import { Fragment, type ReactNode, useEffect, useRef, useState } from "react";
import { Platform, Pressable, Text, View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from "react-native-reanimated";
import Svg, { Circle, Path } from "react-native-svg";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { openSwitcher, useAbas } from "@/lib/abas";
import { useAvatar } from "@/lib/avatar";
import { tick } from "@/lib/haptics";
import { tempo } from "@/lib/motion";
import { useAppColorScheme, useThemeColors } from "@/lib/theme";
import { useToastClearance } from "@/lib/toast-clearance";

import type { TabAction } from "./tab-action-shared";

const BAR_HEIGHT = 64;
const BAR_GAP = 14;
const SIDE_GAP = 14;

const PILL_RADIUS = (BAR_HEIGHT - 12) / 2;

// Drawn here so each icon has two looks, as in Instagram: an outline, and solid when its tab is the open one.
const ICONS: Record<string, string> = {
  index: "M3 10.6 12 3l9 7.6V20a1 1 0 0 1-1 1h-4.5v-6.2h-7V21H4a1 1 0 0 1-1-1z",
  ficheiros: "M3 6.5A2.5 2.5 0 0 1 5.5 4H9l2.2 2.4H18.5A2.5 2.5 0 0 1 21 8.9v9.6a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 18.5z",
  nuvem: "M7.2 18.5h9.6a4.1 4.1 0 0 0 .7-8.1A6.1 6.1 0 0 0 5.9 9.7 4.4 4.4 0 0 0 7.2 18.5z",
};

/** The icon of a tab. The last one, the profile, is the person's own photo in a circle, ringed when open. */
function TabGlyph({ name, focused, color }: { name: string; focused: boolean; color: string }) {
  const photo = useAvatar();
  if (name === "perfil") {
    return (
      <View style={{ width: 34, height: 34, borderRadius: 17, borderWidth: 2, borderColor: focused ? color : "transparent", alignItems: "center", justifyContent: "center" }}>
        {photo ? (
          <Image source={{ uri: photo }} contentFit="cover" style={{ width: 26, height: 26, borderRadius: 13 }} />
        ) : (
          <Svg width={26} height={26} viewBox="0 0 24 24">
            {focused ? <Circle cx={12} cy={12} r={12} fill={color} opacity={0.18} /> : null}
            <Circle cx={12} cy={9} r={3.6} fill={focused ? color : "none"} stroke={color} strokeWidth={1.8} />
            <Path d="M5 20c1.2-3.6 4-5.2 7-5.2s5.8 1.6 7 5.2" fill={focused ? color : "none"} stroke={color} strokeWidth={1.8} strokeLinecap="round" />
          </Svg>
        )}
      </View>
    );
  }
  return (
    <Svg width={28} height={28} viewBox="0 0 24 24">
      <Path d={ICONS[name] ?? ICONS["index"]} fill={focused ? color : "none"} stroke={color} strokeWidth={1.9} strokeLinejoin="round" />
    </Svg>
  );
}

/** One tab: its icon (no text) comes forward when selected and dips under the finger. */
function TabItem({
  focused,
  accessibilityLabel,
  onPress,
  children,
}: {
  focused: boolean;
  accessibilityLabel: string;
  onPress: () => void;
  children: ReactNode;
}) {
  const selected = useSharedValue(focused ? 1 : 0);
  const pressed = useSharedValue(0);
  useEffect(() => {
    selected.value = withSpring(focused ? 1 : 0, { dampingRatio: 1, duration: tempo.card });
  }, [focused, selected]);
  const content = useAnimatedStyle(() => ({
    opacity: 0.7 + 0.3 * selected.value,
    transform: [{ scale: (1 + 0.1 * selected.value) * (1 - 0.08 * pressed.value) }],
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
      <Animated.View style={[{ alignItems: "center", justifyContent: "center" }, content]}>{children}</Animated.View>
    </Pressable>
  );
}

/** Bottom space a tab screen's scroll content needs to clear the floating tab bar. */
export function useTabBarClearance(): number {
  return BAR_HEIGHT + BAR_GAP * 2 + useSafeAreaInsets().bottom;
}

/**
 * Starbook's tab bar, in the way of Instagram's: a white capsule floating over the content, full width, with icons
 * only. The open tab's icon turns solid and sits on a soft grey pill; the last tab is the person's own photo. Used on Android and in Quick view (web).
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
  const { tabs, activeId } = useAbas();
  const inAnonymous = Boolean(tabs.find((t) => t.id === activeId)?.anonymous);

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

  // Abas sits in the same capsule, just before the last tab (Perfil): one slot more than there are routes.
  const abasAt = Math.max(0, routes.length - 1);
  const slots = routes.length + 1;
  const routeIndex = routes.findIndex((r) => r.key === state.routes[state.index]?.key);
  const focusedIndex = routeIndex < 0 ? -1 : routeIndex >= abasAt ? routeIndex + 1 : routeIndex;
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
              onLayout={(e) => setItemWidth(e.nativeEvent.layout.width / slots)}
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
              {routes.map((route, routeAt) => {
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
                const abasItem =
                  routeAt === abasAt ? (
                    <TabItem
                      key="abas"
                      focused={false}
                      accessibilityLabel={`Abas: ${tabs.length} ${tabs.length === 1 ? "aberta" : "abertas"}`}
                      onPress={() => {
                        tick();
                        void openSwitcher();
                      }}
                    >
                      <View style={{ width: 26, height: 26, borderRadius: 8, borderWidth: 2.2, borderColor: inAnonymous ? "#7a78dc" : colors.foreground, alignItems: "center", justifyContent: "center" }}>
                        <Text style={{ fontSize: 12, fontWeight: "800", color: inAnonymous ? "#7a78dc" : colors.foreground }}>{tabs.length > 99 ? "99+" : tabs.length}</Text>
                      </View>
                    </TabItem>
                  ) : null;
                return (
                  <Fragment key={route.key}>
                    {abasItem}
                  <TabItem
                    focused={focused}
                    accessibilityLabel={options.tabBarAccessibilityLabel ?? label}
                    onPress={onPress}
                  >
                    <View>
                      <TabGlyph name={route.name} focused={focused} color={colors.foreground} />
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
                  </Fragment>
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
