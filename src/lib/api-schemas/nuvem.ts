import { z } from "zod/v4";

// What the phone app receives about the Starbook Cloud. Rows are mapped to these shapes in the routes,
// so a column change never reaches an installed app.

export const Profile = z.object({
  id: z.uuid(),
  name: z.string(),
  phone: z.string(),
  omniaId: z.string(),
  createdAt: z.iso.datetime({ offset: true }),
});

export const CloudFile = z.object({
  id: z.uuid(),
  name: z.string(),
  folder: z.string(),
  mime: z.string().nullable(),
  size: z.number(),
  path: z.string(),
  createdAt: z.iso.datetime({ offset: true }),
});

export const FILE_COLUMNS = "id, nome, pasta, tipo, tamanho, caminho_storage, criado_em";

export type FileRow = {
  id: string;
  nome: string;
  pasta: string;
  tipo: string | null;
  tamanho: number;
  caminho_storage: string;
  criado_em: string;
};

/** Postgres writes "2026-01-01T10:00:00.123456+00:00"; the phone gets a plain ISO date. */
const iso = (value: string) => new Date(value).toISOString();

export const toCloudFile = (row: FileRow) => ({
  id: row.id,
  name: row.nome,
  folder: row.pasta,
  mime: row.tipo,
  size: Number(row.tamanho),
  path: row.caminho_storage,
  createdAt: iso(row.criado_em),
});

export const toProfile = (row: { id: string; nome: string; telefone: string; omnia_id: string; criado_em: string }) => ({
  id: row.id,
  name: row.nome,
  phone: row.telefone,
  omniaId: row.omnia_id,
  createdAt: iso(row.criado_em),
});

export const FolderName = z.string().trim().max(80);
