import { router } from "expo-router";
import { useSyncExternalStore } from "react";

import * as api from "./api.gen";
import { isSignedIn } from "./account";
import { glyph } from "./folders";
import { BackendUnavailableError } from "./lovable-api";
import { showPanel } from "./panel";

// The Starbook social feed: posts and questions that people with an account publish. Everything shown comes from the
// server; this file keeps the posts the phone has already loaded, so a post opened from the feed shows at once and
// a star given on one page is seen on the others.

export type Post = api.ListPostsOutput["posts"][number];
export type PostComment = api.ListCommentsOutput["comments"][number];
export type Community = api.ListCommunitiesOutput["communities"][number];

let posts = new Map<string, Post>();
const listeners = new Set<() => void>();
const publish = (next: Map<string, Post>) => {
  posts = next;
  listeners.forEach((l) => l());
};

export function rememberPosts(list: Post[]) {
  const next = new Map(posts);
  for (const post of list) next.set(post.id, post);
  publish(next);
}

export function patchPost(id: string, change: Partial<Post>) {
  const post = posts.get(id);
  if (!post) return;
  publish(new Map(posts).set(id, { ...post, ...change }));
}

export function forgetPost(id: string) {
  const next = new Map(posts);
  next.delete(id);
  publish(next);
}

/** One post as the phone last knew it, updated as stars, comments and saves change. */
export function usePost(id: string): Post | undefined {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => void listeners.delete(l);
    },
    () => posts.get(id),
    () => posts.get(id),
  );
}

export function errorText(error: unknown): string {
  if (error instanceof BackendUnavailableError) return "O servidor não está disponível nesta pré-visualização.";
  if (error instanceof api.ApiError) {
    if (error.status === 401) return "Entra na tua conta Starbook para continuares.";
    if (error.status === 403) return "Não tens permissão para fazer isto.";
    if (error.status === 404) return "Isto já não existe.";
    if (error.status === 409) return "Já existe. Escolhe outro nome.";
    const body = error.body as { error?: unknown } | null;
    if ((error.status === 400 || error.status === 413) && typeof body?.error === "string") return body.error;
  }
  return "Não foi possível ligar ao servidor. Verifica a internet e tenta de novo.";
}

/** Reading and publishing belong to an account: without one signed in, this says so and offers the way in. True when signed in. */
export function needsAccount(action: string): boolean {
  if (isSignedIn()) return true;
  showPanel({
    icon: glyph("person.crop.circle.badge.plus", "person_add"),
    title: "Cria uma conta Starbook",
    text: `Para ${action}, precisas de uma conta Starbook. É grátis e só leva um minuto. Se já tens conta, entra.`,
    choices: [
      { label: "Criar conta", onPress: () => router.push("/criar-conta") },
      { label: "Já tenho conta. Entrar", onPress: () => router.push("/entrar") },
    ],
  });
  return false;
}

export const fail = (title: string, error: unknown) =>
  showPanel({ icon: glyph("exclamationmark.triangle", "warning"), title, text: errorText(error) });

/** Gives or takes back the star at once and corrects it if the server says otherwise. */
export async function toggleStar(post: Post) {
  if (!needsAccount("dar estrelas")) return;
  const on = !post.starred;
  patchPost(post.id, { starred: on, stars: Math.max(0, post.stars + (on ? 1 : -1)) });
  try {
    const result = await api.setPostStar({ id: post.id, on });
    patchPost(post.id, { starred: result.starred, stars: result.stars });
  } catch (e) {
    patchPost(post.id, { starred: post.starred, stars: post.stars });
    fail("Não foi possível dar a estrela", e);
  }
}

export async function toggleSave(post: Post) {
  if (!needsAccount("guardar publicações")) return;
  const on = !post.saved;
  patchPost(post.id, { saved: on });
  try {
    await api.setPostSaved({ id: post.id, on });
  } catch (e) {
    patchPost(post.id, { saved: post.saved });
    fail("Não foi possível guardar", e);
  }
}

export function confirmDelete(post: Post, done?: () => void) {
  showPanel({
    icon: glyph("trash", "delete"),
    title: "Eliminar esta publicação?",
    text: "A publicação, os comentários e a imagem são apagados de vez.",
    choices: [
      {
        label: "Eliminar",
        danger: true,
        onPress: () =>
          void api
            .deletePost({ id: post.id })
            .then(() => {
              forgetPost(post.id);
              done?.();
            })
            .catch((e) => fail("Não foi possível eliminar", e)),
      },
    ],
  });
}

export function report(post: Post) {
  if (!needsAccount("denunciar")) return;
  showPanel({
    icon: glyph("flag", "flag"),
    title: "Denunciar publicação",
    text: "Diz-nos o que está errado. Ninguém vê quem denunciou.",
    input: {
      placeholder: "Motivo (opcional)",
      label: "Denunciar",
      onSubmit: (reason) =>
        void api
          .reportPost({ id: post.id, reason })
          .then(() => showPanel({ icon: glyph("checkmark.circle", "check_circle"), title: "Obrigado", text: "Recebemos a tua denúncia." }))
          .catch((e) => fail("Não foi possível denunciar", e)),
    },
  });
}

const blockedListeners = new Set<() => void>();
/** Called when the person blocks someone, so the lists that are open can read again without that person. */
export function onBlocked(listener: () => void) {
  blockedListeners.add(listener);
  return () => void blockedListeners.delete(listener);
}

function confirmBlock(run: () => Promise<unknown>, done?: () => void) {
  if (!needsAccount("bloquear")) return;
  showPanel({
    icon: glyph("hand.raised", "block"),
    title: "Bloquear esta pessoa?",
    text: "Deixas de ver o que esta pessoa publica e comenta, mesmo que seja anónima. Ela não é avisada. Podes desbloquear em Perfil, Pessoas bloqueadas.",
    choices: [
      {
        label: "Bloquear",
        danger: true,
        onPress: () =>
          void run()
            .then(() => {
              blockedListeners.forEach((l) => l());
              done?.();
              showPanel({ icon: glyph("checkmark.circle", "check_circle"), title: "Pessoa bloqueada", text: "Já não vês o que ela escreve." });
            })
            .catch((e) => fail("Não foi possível bloquear", e)),
      },
    ],
  });
}

/** Blocks whoever wrote the post; the phone never learns who that is. */
export function blockPostAuthor(post: Post, done?: () => void) {
  confirmBlock(() => api.blockPostAuthor({ id: post.id }), () => {
    forgetPost(post.id);
    done?.();
  });
}

export function blockCommentAuthor(comment: PostComment, done?: () => void) {
  confirmBlock(() => api.blockCommentAuthor({ id: comment.id }), done);
}

export function reportComment(comment: PostComment) {
  if (!needsAccount("denunciar")) return;
  showPanel({
    icon: glyph("flag", "flag"),
    title: "Denunciar comentário",
    text: "Diz-nos o que está errado. Ninguém vê quem denunciou.",
    input: {
      placeholder: "Motivo (opcional)",
      label: "Denunciar",
      onSubmit: (reason) =>
        void api
          .reportComment({ id: comment.id, reason })
          .then(() => showPanel({ icon: glyph("checkmark.circle", "check_circle"), title: "Obrigado", text: "Recebemos a tua denúncia." }))
          .catch((e) => fail("Não foi possível denunciar", e)),
    },
  });
}

/** The three-dots menu of a post. */
export function postMenu(post: Post, done?: () => void) {
  showPanel({
    icon: glyph("ellipsis", "more_horiz"),
    title: post.title ?? "Publicação",
    text: post.author.name,
    choices: post.mine
      ? [{ label: "Eliminar", danger: true, onPress: () => confirmDelete(post, done) }]
      : [
          { label: "Denunciar", danger: true, onPress: () => report(post) },
          { label: "Bloquear esta pessoa", danger: true, onPress: () => blockPostAuthor(post, done) },
        ],
  });
}
