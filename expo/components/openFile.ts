import { router } from "expo-router";
import * as Sharing from "expo-sharing";

import { removeDocument } from "@/lib/device";
import { friendly, mediaLibrary, openWithApp } from "@/lib/storage";
import { glyph } from "@/lib/folders";
import { tick } from "@/lib/haptics";
import { showPanel } from "@/lib/panel";

type Opened = { kind: "documentos" | "fotografias" | "videos" | "musica"; id: string; name: string; uri: string; path?: string | null; subtitle: string; mime?: string };

const readerOf = { fotografias: "foto", videos: "video", musica: "musica" } as const;

/** Opens a file in the reader for its kind. Documents open in whichever app the person picks. */
export function openFile(file: Opened): void {
  tick();
  if (file.kind !== "documentos") {
    router.push({ pathname: "/ver/[tipo]", params: { tipo: readerOf[file.kind], uri: file.uri, name: file.name, date: file.subtitle } });
    return;
  }
  // A real document of the phone opens straight in an app that shows it.
  if (mediaLibrary && file.path) {
    try {
      openWithApp(file.path, file.mime ?? null);
    } catch (e) {
      showPanel({ icon: glyph("doc.text.fill", "description"), title: "Não foi possível abrir", text: friendly(e) });
    }
    return;
  }
  showPanel({
    icon: glyph("doc.text.fill", "description"),
    title: file.name,
    text: file.subtitle,
    choices: [
      {
        label: "Abrir com…",
        onPress: () =>
          Sharing.shareAsync(file.uri, { mimeType: file.mime, dialogTitle: file.name }).catch(() =>
            showPanel({ icon: glyph("doc.text.fill", "description"), title: "Não foi possível abrir", text: "Não há nenhuma aplicação no telefone que abra este tipo de ficheiro." }),
          ),
      },
      { label: "Eliminar do Starbook", danger: true, onPress: () => removeDocument(file.id) },
    ],
  });
}
