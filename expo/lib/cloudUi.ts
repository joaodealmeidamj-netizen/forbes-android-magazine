import { createCloudFolder, deleteCloudFolder, renameCloudFolder, type CloudFolder } from "./cloud";
import { glyph } from "./folders";
import { showPanel } from "./panel";

/** The panels for creating and changing cloud folders, shared by the Nuvem page and the transferred files. */
export const newCloudFolder = () =>
  showPanel({
    icon: glyph("folder.badge.plus", "create_new_folder"),
    title: "Nova pasta na nuvem",
    text: "Esta pasta fica só na nuvem. Não aparece na página Ficheiros do telefone.",
    input: { placeholder: "Nome da pasta", label: "Criar pasta", onSubmit: (name) => void createCloudFolder(name) },
  });

export const cloudFolderOptions = (folder: CloudFolder) =>
  showPanel({
    icon: glyph("folder", "folder"),
    title: folder.name,
    text: "O que queres fazer com esta pasta?",
    choices: [
      {
        label: "Mudar o nome",
        onPress: () =>
          showPanel({
            icon: glyph("square.and.pencil", "edit_square"),
            title: "Mudar o nome",
            text: "Escreve o novo nome da pasta.",
            input: { initial: folder.name, placeholder: "Nome da pasta", label: "Guardar", onSubmit: (name) => renameCloudFolder(folder.id, name) },
          }),
      },
      {
        label: "Eliminar",
        danger: true,
        onPress: () =>
          showPanel({
            icon: glyph("trash", "delete"),
            title: `Eliminar "${folder.name}"?`,
            text: "A pasta e os ficheiros que tiver dentro são apagados da nuvem. Isto não se pode desfazer.",
            choices: [{ label: "Eliminar de vez", danger: true, onPress: () => deleteCloudFolder(folder.id) }],
          }),
      },
    ],
  });
