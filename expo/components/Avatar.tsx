import { Image } from "expo-image";
import { SymbolView } from "expo-symbols";
import { Text, View } from "react-native";

import { glyph, useSurface } from "@/lib/folders";

const COLORS = ["#5b8def", "#e5484d", "#1a9e6e", "#f0a020", "#8275e0", "#d6409f", "#0ea5a5", "#e0702b"];
const PERSON = glyph("person.fill", "person");

/** A colour that stays the same for the same name. */
const colorOf = (name: string) => COLORS[[...name].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % COLORS.length] as string;

/**
 * The picture beside a name on a post or comment. It is only shown, never opened: the Starbook has no profile pages.
 * With a photo it shows the photo; without one, the first letter of the name; for an anonymous person, a plain grey person.
 */
export function Avatar({ name, url, anonymous = false, size = 38 }: { name: string; url?: string | null; anonymous?: boolean; size?: number }) {
  const c = useSurface();
  const frame = { width: size, height: size, borderRadius: size / 2, alignItems: "center", justifyContent: "center", overflow: "hidden" } as const;

  if (anonymous) {
    return (
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ ...frame, backgroundColor: c.search }}>
        <SymbolView name={PERSON} size={size * 0.55} tintColor={c.muted} />
      </View>
    );
  }
  if (url) {
    return (
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ ...frame, backgroundColor: c.search }}>
        <Image source={{ uri: url }} contentFit="cover" transition={150} style={{ width: size, height: size }} />
      </View>
    );
  }
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ ...frame, backgroundColor: colorOf(name) }}>
      <Text style={{ fontSize: size * 0.42, fontWeight: "700", color: "#ffffff" }}>{(name.trim()[0] ?? "?").toUpperCase()}</Text>
    </View>
  );
}
