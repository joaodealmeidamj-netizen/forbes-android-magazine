import { View } from "react-native";

import { Feed } from "@/components/Feed";
import { ScreenTop } from "@/components/ScreenTop";
import { useSurface } from "@/lib/folders";

export default function SavedPostsScreen() {
  const c = useSurface();
  return (
    <View style={{ flex: 1, backgroundColor: c.page }}>
      <ScreenTop title="Guardados" />
      <Feed filter={{ savedOnly: true }} tabBar={false} empty="Ainda não guardaste nada. Toca no marcador de uma publicação para a guardares aqui." />
    </View>
  );
}
