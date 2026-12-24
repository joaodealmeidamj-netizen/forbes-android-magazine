import { withFx } from "./actionFx";
import { setAvatarFromFile } from "./avatar";
import { type CloudFolder } from "./cloud";
import { clock, fileExtension, refreshLibrary, shortDate, sizeText } from "./device";
import { glyph } from "./folders";
import { showPanel } from "./panel";
import { deleteEntries, friendly, mediaLibrary, renameEntry, shareWithApps } from "./storage";
import { sendToCloud } from "./transfer";
import { moveToTrash, TRASH_DAYS } from "./trash";

export type MenuFile = {
  name: string;
  path: string | null;
  mime?: string | null;
  size: number;
  /** When it was taken or added, in milliseconds. */
  at: number;
  width?: number;
  height?: number;
  /** Seconds. */
  duration?: number;
  artist?: string;
  album?: string;
};

const icons = {
  info: glyph("info.circle", "info"),
  edit: glyph("square.and.pencil", "edit_square"),
  trash: glyph("trash", "delete"),
  file: glyph("doc.fill", "insert_drive_file"),
  photo: glyph("person.crop.circle", "account_circle"),
};
const isImage = (file: MenuFile) => (file.mime ?? "").startsWith("image/") || /\.(jpe?g|png|webp|heic|gif|bmp)$/i.test(file.name);
const fail = (title: string, e: unknown) => showPanel({ icon: icons.info, title, text: friendly(e) });

function details(file: MenuFile) {
  const lines: string[] = [];
  const format = (file.mime ?? "").split("/")[1] || fileExtension(file.name);
  if (format) lines.push(`Formato: ${format.toUpperCase()}`);
  if (file.size) lines.push(`Tamanho: ${sizeText(file.size)}`);
  if (file.width && file.height) lines.push(`Medidas: ${file.width} × ${file.height} px`);
  if (file.duration) lines.push(`Duração: ${clock(file.duration)}`);
  if (file.artist) lines.push(`Artista: ${file.artist}`);
  if (file.album) lines.push(`Álbum: ${file.album}`);
  lines.push(`Data: ${shortDate(file.at)}`);
  if (file.path) lines.push(`Local: ${file.path}`);
  showPanel({ icon: icons.info, title: file.name, text: lines.join("\n") });
}

/** The options of one file of the phone. Only what really works: each one acts on the real file. */
export function showFileMenu(file: MenuFile, openLabel: string, open: () => void, cloudFolders: CloudFolder[]) {
  const real = Boolean(file.path && mediaLibrary);
  showPanel({
    icon: icons.file,
    title: file.name,
    text: [file.size ? sizeText(file.size) : "", shortDate(file.at)].filter(Boolean).join(" · "),
    choices: [
      { label: openLabel, onPress: open },
      ...(real
        ? [
            {
              label: "Partilhar",
              onPress: () => {
                try {
                  shareWithApps([file.path!], file.mime ?? null);
                } catch (e) {
                  fail("Não foi possível partilhar", e);
                }
              },
            },
          ]
        : []),
      ...(real && isImage(file)
        ? [
            {
              label: "Usar como foto de perfil",
              onPress: () =>
                setAvatarFromFile(file.path!, file.mime)
                  .then(() => showPanel({ icon: icons.photo, title: "Foto de perfil mudada", text: "Esta imagem é agora a tua foto de perfil." }))
                  .catch((e) => fail("Não foi possível mudar a foto de perfil", e instanceof Error && /JPEG/.test(e.message) ? e : "Tenta outra vez com outra imagem.")),
            },
          ]
        : []),
      ...(real ? [{ label: "Transferir para a nuvem", onPress: () => sendToCloud({ path: file.path, name: file.name, mime: file.mime }, cloudFolders) }] : []),
      ...(real
        ? [
            {
              label: "Mudar o nome",
              onPress: () =>
                showPanel({
                  icon: icons.edit,
                  title: "Mudar o nome",
                  text: "Escreve o novo nome do ficheiro, com a terminação.",
                  input: {
                    initial: file.name,
                    placeholder: "Nome",
                    label: "Guardar",
                    onSubmit: (name) =>
                      withFx("rename", name, 1, () => renameEntry(file.path!, name))
                        .then(() => refreshLibrary())
                        .catch((e) => fail("Não foi possível mudar o nome", e)),
                  },
                }),
            },
          ]
        : []),
      { label: "Detalhes", onPress: () => details(file) },
      ...(real
        ? [
            {
              label: "Eliminar",
              danger: true,
              onPress: () =>
                showPanel({
                  icon: icons.trash,
                  title: "Eliminar este ficheiro?",
                  text: `"${file.name}" vai para o caixote do lixo e fica lá ${TRASH_DAYS} dias antes de desaparecer.`,
                  choices: [
                    {
                      label: "Mover para o caixote",
                      onPress: () =>
                        withFx("delete", file.name, 1, () => moveToTrash([{ path: file.path!, name: file.name, isDirectory: false, size: file.size }]))
                          .then(() => refreshLibrary())
                          .catch((e) => fail("Não foi possível eliminar", e)),
                    },
                    {
                      label: "Eliminar para sempre",
                      danger: true,
                      onPress: () =>
                        withFx("delete", file.name, 1, () => deleteEntries([file.path!]))
                          .then(() => refreshLibrary())
                          .catch((e) => fail("Não foi possível eliminar", e)),
                    },
                  ],
                }),
            },
          ]
        : []),
    ],
  });
}
