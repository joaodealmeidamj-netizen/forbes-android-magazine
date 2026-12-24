import { router, useLocalSearchParams } from "expo-router";
import { Pressable, Text, View } from "react-native";

import { Feed } from "@/components/Feed";
import { ScreenTop } from "@/components/ScreenTop";
import { useSurface } from "@/lib/folders";
import { needsAccount } from "@/lib/social";
import { space } from "@/lib/theme";

export default function CommunityScreen() {
  const c = useSurface();
  const { id, name, description } = useLocalSearchParams<{ id: string; name?: string; description?: string }>();
  return (
    <View style={{ flex: 1, backgroundColor: c.page }}>
      <ScreenTop
        title={`/${name ?? "comunidade"}`}
        right={
          <Pressable accessibilityRole="button" onPress={() => needsAccount("publicar") && router.push({ pathname: "/nova-publicacao", params: { community: id, communityName: name } })} style={{ backgroundColor: "#4b5be0", borderRadius: 18, minHeight: 40, paddingHorizontal: space.inset, alignItems: "center", justifyContent: "center" }}>
            <Text style={{ fontSize: 14, fontWeight: "700", color: "#ffffff" }}>Publicar</Text>
          </Pressable>
        }
      />
      {description ? <Text style={{ fontSize: 14, color: c.muted, paddingHorizontal: space.margin, paddingBottom: space.stack }}>{description}</Text> : null}
      <Feed filter={{ communityId: id, ranked: true }} tabBar={false} empty="Ainda não há publicações nesta comunidade. Para publicares aqui, entra primeiro nela no Fórum." />
    </View>
  );
}
