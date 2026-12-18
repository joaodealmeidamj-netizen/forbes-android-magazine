import { Image } from "expo-image";
import { Text, View } from "react-native";

import { ZoomLink } from "@/components/ui/ZoomLink";
import { type Story, timeAgo } from "@/lib/content";
import { serif } from "@/lib/fonts";
import { useLibrary } from "@/lib/library";
import { hairline, radius, useThemeColors } from "@/lib/theme";

/** The section name over a story: the magazine's red line, the same wherever a story appears. */
export function Kicker({ children }: { children: string }) {
  return (
    <Text className="text-[13px] font-semibold uppercase text-primary" style={{ letterSpacing: 1.2 }}>
      {children}
    </Text>
  );
}

/** One story in a list: section, headline and when it ran, with its photograph on the trailing edge. */
export function StoryRow({ story }: { story: Story }) {
  const c = useThemeColors();
  const read = useLibrary().read.includes(story.id);
  return (
    <ZoomLink
      href={{ pathname: "/materia/[id]", params: { id: story.id } }}
      accessibilityLabel={`${story.section}. ${story.title}. ${timeAgo(story.minutesAgo)}${read ? ". Lida" : ""}`}
    >
      <View className="min-h-[44px] flex-row items-start gap-inset px-margin py-inset">
        <View className="flex-1 gap-inline">
          <Kicker>{story.section}</Kicker>
          <Text
            className={read ? "text-muted-foreground" : "text-foreground"}
            style={{ fontFamily: serif, fontSize: 20, lineHeight: 25 }}
          >
            {story.title}
          </Text>
          <Text className="text-[13px] text-muted-foreground">{read ? `Lida · ${timeAgo(story.minutesAgo)}` : timeAgo(story.minutesAgo)}</Text>
        </View>
        <Image
          source={story.image}
          contentFit="cover"
          transition={200}
          accessibilityIgnoresInvertColors
          style={{ width: 104, height: 78, borderRadius: radius.card, borderWidth: hairline, borderColor: c.border }}
        />
      </View>
    </ZoomLink>
  );
}

/** The line between two touching rows, from the text edge to the trailing edge. */
export function RowSeparator() {
  return <View className="ml-margin h-hairline bg-border" />;
}
