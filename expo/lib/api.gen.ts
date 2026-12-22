// lovable-skill: expo-backend-api@14. Generated from src/routes/api/public/ by `bun run gen:api`; do not edit.
import { api, setTokenProvider } from "./lovable-api";
import { getAccessToken } from "./api-auth";

export { ApiError } from "./lovable-api";

setTokenProvider(getAccessToken);

export interface CreateCloudUploadInput {
  name: string;
  size: number;
}
export interface CreateCloudUploadOutput {
  path: string;
  url: string;
}
/** Checks the file fits in the account and answers where to send its bytes. */
export function createCloudUpload(input: CreateCloudUploadInput): Promise<CreateCloudUploadOutput> {
  return api.post<CreateCloudUploadOutput>(`/api/public/nuvem/ficheiros`, input);
}

export interface DeleteCloudFileInput {
  id: string;
}
export interface DeleteCloudFileOutput {
  id: string;
}
/** Deletes one of the account's files, bytes included. */
export function deleteCloudFile(input: DeleteCloudFileInput): Promise<DeleteCloudFileOutput> {
  const { id, ...rest } = input;
  return api.delete<DeleteCloudFileOutput>(`/api/public/nuvem/ficheiros/${encodeURIComponent(String(id))}` + "?input=" + encodeURIComponent(JSON.stringify(rest)));
}

export interface DeleteCloudFolderInput {
  name: string;
}
export interface DeleteCloudFolderOutput {
  count: number;
}
/** Deletes every file of one folder of the account, bytes included. */
export function deleteCloudFolder(input: DeleteCloudFolderInput): Promise<DeleteCloudFolderOutput> {
  return api.delete<DeleteCloudFolderOutput>(`/api/public/nuvem/pastas` + "?input=" + encodeURIComponent(JSON.stringify(input)));
}

export interface FinishCloudUploadInput {
  path: string;
  name: string;
  folder: string;
  mime?: string | null;
}
export interface FinishCloudUploadOutput {
  id: string;
  name: string;
  folder: string;
  mime: string | null;
  size: number;
  path: string;
  createdAt: string;
}
/** Records an uploaded file in the account, with the size the storage really holds. */
export function finishCloudUpload(input: FinishCloudUploadInput): Promise<FinishCloudUploadOutput> {
  return api.post<FinishCloudUploadOutput>(`/api/public/nuvem/ficheiros/concluir`, input);
}

export interface GetCloudFileUrlInput {
  id: string;
}
export interface GetCloudFileUrlOutput {
  url: string;
  expiresInSeconds: number;
}
/** A link, good for one hour, to open or download one of the account's files. */
export function getCloudFileUrl(input: GetCloudFileUrlInput): Promise<GetCloudFileUrlOutput> {
  const { id, ...rest } = input;
  return api.get<GetCloudFileUrlOutput>(`/api/public/nuvem/ficheiros/${encodeURIComponent(String(id))}` + "?input=" + encodeURIComponent(JSON.stringify(rest)));
}

export interface GetMyProfileOutput {
  id: string;
  name: string;
  phone: string;
  omniaId: string;
  createdAt: string;
}
/** The signed-in person's name, phone number and Omnia ID. */
export function getMyProfile(): Promise<GetMyProfileOutput> {
  return api.get<GetMyProfileOutput>(`/api/public/perfil`);
}

export interface ListCloudFilesOutput {
  files: {
    id: string;
    name: string;
    folder: string;
    mime: string | null;
    size: number;
    path: string;
    createdAt: string;
  }[];
  usedBytes: number;
  limitBytes: number;
}
/** Every file of the signed-in account, newest first, with the space used and the 500 MB limit. */
export function listCloudFiles(): Promise<ListCloudFilesOutput> {
  return api.get<ListCloudFilesOutput>(`/api/public/nuvem/ficheiros`);
}

export interface RenameCloudFolderInput {
  from: string;
  to: string;
}
export interface RenameCloudFolderOutput {
  count: number;
}
/** Moves every file of one folder of the account to another folder name. */
export function renameCloudFolder(input: RenameCloudFolderInput): Promise<RenameCloudFolderOutput> {
  return api.patch<RenameCloudFolderOutput>(`/api/public/nuvem/pastas`, input);
}
