import { Tabs } from "expo-router/js-tabs";
import { SymbolView } from "expo-symbols";

import { FloatingTabBar } from "@/components/floating-tab-bar";
import { tabs } from "@/lib/tabs";

/** Android: Starbook's own floating tab bar (white capsule, icon above label, selected tab on a grey pill). */
export default function TabsLayout() {
  return (
    <Tabs screenOptions={{ headerShown: false }} tabBar={(props) => <FloatingTabBar {...props} />}>
      {tabs.map((tab) => (
        <Tabs.Screen
          key={tab.name}
          name={tab.name}
          options={{
            title: tab.title,
            tabBarIcon: ({ color, size }) => <SymbolView name={{ android: tab.md }} tintColor={color} size={size} />,
          }}
        />
      ))}
      {/* Kept in the project, but no longer in the tab bar. */}
      <Tabs.Screen name="listas" options={{ href: null }} />
      <Tabs.Screen name="salvos" options={{ href: null }} />
      <Tabs.Screen name="buscar" options={{ href: null }} />
      <Tabs.Screen name="nuvem" options={{ href: null }} />
    </Tabs>
  );
}
