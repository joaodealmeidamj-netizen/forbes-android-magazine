import { useSyncExternalStore } from "react";

import { type Glyph, glyph } from "./folders";

export type Panel = {
  icon: Glyph;
  title: string;
  /** What the button does. */
  text: string;
  input?: { initial?: string; placeholder: string; label: string; onSubmit: (value: string) => void };
  choices?: { label: string; selected?: boolean; danger?: boolean; onPress: () => void }[];
};

let current: Panel | null = null;
const listeners = new Set<() => void>();

function publish(next: Panel | null) {
  current = next;
  listeners.forEach((l) => l());
}

export const showPanel = (panel: Panel) => publish(panel);
export const closePanel = () => publish(null);

export function usePanel() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => void listeners.delete(l);
    },
    () => current,
    () => current,
  );
}

// Buttons whose work is not built yet: each one says what it will do and what it still needs.
const info = {
  selecionar: { icon: glyph("checkmark.circle", "check_circle"), title: "Selecionar", text: "Marca vários ficheiros de uma vez para copiar, mover, partilhar ou eliminar. Fica disponível quando houver ficheiros." },
  ordenar: { icon: glyph("arrow.up.arrow.down", "swap_vert"), title: "Ordenar", text: "Organiza os ficheiros por nome, data ou tamanho. Fica disponível quando houver ficheiros." },
  copiar: { icon: glyph("doc.on.doc", "content_copy"), title: "Copiar", text: "Faz uma cópia noutra pasta e mantém o original. Precisa do acesso aos ficheiros do telefone, que ainda não está ligado." },
  mover: { icon: glyph("arrow.up.and.down.and.arrow.left.and.right", "open_with"), title: "Mover", text: "Leva o ficheiro ou a pasta para outro lugar. Precisa do acesso aos ficheiros do telefone, que ainda não está ligado." },
  partilhar: { icon: glyph("square.and.arrow.up", "share"), title: "Partilhar", text: "Envia o ficheiro ou a pasta a outra pessoa ou aplicação. Fica disponível quando houver ficheiros." },
  pastaDoSistema: { icon: glyph("lock", "lock"), title: "Pasta do sistema", text: "Esta é uma pasta principal do Starbook. Não se pode mudar o nome nem eliminar." },
  importar: { icon: glyph("square.and.arrow.down", "upload_file"), title: "Importar ficheiro", text: "Traz um ficheiro do telefone para o Starbook. Precisa do acesso aos ficheiros, que ainda não está ligado." },
  carregar: { icon: glyph("square.and.arrow.up", "upload"), title: "Carregar ficheiros", text: "Para guardar um ficheiro na nuvem, abre-o em Ficheiros, toca nos três pontinhos e escolhe Transferir para a nuvem." },
  transferencias: { icon: glyph("arrow.down.to.line", "download"), title: "Transferências", text: "Junta os ficheiros que recebes e descarregas. Precisa do acesso aos ficheiros do telefone, que ainda não está ligado." },
  semUnidade: { icon: glyph("sdcard", "sd_card"), title: "Nenhuma unidade ligada", text: "Para criar pastas ou importar ficheiros aqui, liga primeiro um cartão de memória ou outra unidade. A deteção ainda não está ativa." },
  definicoes: { icon: glyph("gearshape", "settings"), title: "Definições", text: "Reúne as preferências da aplicação, como o aspeto e o comportamento dos ficheiros. Ainda não há opções para alterar." },
  editarPerfil: { icon: glyph("person", "person"), title: "Editar perfil", text: "Muda o teu nome, fotografia e número de telefone. Precisa de uma conta Starbook, e as contas ainda não são guardadas." },
  notificacoes: { icon: glyph("bell", "notifications"), title: "Notificações", text: "Escolhe os avisos que queres receber, como cópias concluídas ou pouco espaço. O Starbook ainda não envia avisos." },
  idioma: { icon: glyph("globe", "language"), title: "Idioma e região", text: "Muda o idioma e o formato das datas. De momento, o Starbook está disponível apenas em português." },
  ajuda: { icon: glyph("questionmark.circle", "help"), title: "Ajuda e suporte", text: "Explica como usar o Starbook e como falar com a SUWISH. Os contactos de apoio serão adicionados na versão final." },
  terminarSessao: { icon: glyph("rectangle.portrait.and.arrow.right", "logout"), title: "Terminar sessão", text: "Sai da tua conta neste telefone. Neste momento não há nenhuma sessão iniciada." },
} as const;

export type InfoId = keyof typeof info;
export const showInfo = (id: InfoId) => publish(info[id]);
