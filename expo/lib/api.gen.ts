// lovable-skill: expo-backend-api@14. Generated from src/routes/api/public/ by `bun run gen:api`; do not edit.
import { api, setTokenProvider } from "./lovable-api";
import { getAccessToken } from "./api-auth";

export { ApiError } from "./lovable-api";

setTokenProvider(getAccessToken);

// An enum value in a response that this build was not generated with reaches screens as this literal.
export const UNKNOWN_ENUM_VALUE = "__unknown__";

interface EnumShape {
  enum?: unknown[];
  props?: Record<string, EnumShape>;
  items?: EnumShape;
  anyOf?: Record<string, EnumShape>;
}

function _knownEnums(value: unknown, shape: EnumShape): unknown {
  if (shape.enum) return shape.enum.includes(value) ? value : UNKNOWN_ENUM_VALUE;
  if (shape.anyOf) {
    const branch = shape.anyOf[value === null ? "null" : Array.isArray(value) ? "array" : typeof value];
    return branch ? _knownEnums(value, branch) : value;
  }
  if (Array.isArray(value)) {
    const items = shape.items;
    return items ? value.map((item) => _knownEnums(item, items)) : value;
  }
  if (value !== null && typeof value === "object" && shape.props) {
    const record = value as Record<string, unknown>;
    for (const [key, prop] of Object.entries(shape.props)) {
      if (Object.prototype.hasOwnProperty.call(record, key)) record[key] = _knownEnums(record[key], prop);
    }
  }
  return value;
}

export interface AddCommentInput {
  id: string;
  text: string;
  anonymous?: boolean;
}
export interface AddCommentOutput {
  id: string;
  postId: string;
  text: string;
  best: boolean;
  createdAt: string;
  author: {
    id: string;
    name: string;
    avatarUrl: string | null;
  };
  mine: boolean;
  anonymous: boolean;
}
/** Comments on a post (answers, when the post is a question). `anonymous` hides the name from everyone, on articles and questions only; the server still knows who commented. */
export function addComment(input: AddCommentInput): Promise<AddCommentOutput> {
  const { id, ...rest } = input;
  return api.post<AddCommentOutput>(`/api/public/rede/publicacoes/${encodeURIComponent(String(id))}/comentarios`, rest);
}

export interface BlockCommentAuthorInput {
  id: string;
}
export interface BlockCommentAuthorOutput {
  ok: boolean;
}
/** Blocks the person who wrote a comment, anonymous or not, without telling the phone who it is. Their posts and comments stop showing to the caller. */
export function blockCommentAuthor(input: BlockCommentAuthorInput): Promise<BlockCommentAuthorOutput> {
  const { id, ...rest } = input;
  return api.post<BlockCommentAuthorOutput>(`/api/public/rede/comentarios/${encodeURIComponent(String(id))}/bloquear`, rest);
}

export interface BlockPostAuthorInput {
  id: string;
}
export interface BlockPostAuthorOutput {
  ok: boolean;
}
/** Blocks the person who wrote a post, anonymous or not, without telling the phone who it is. Their posts and comments stop showing to the caller. */
export function blockPostAuthor(input: BlockPostAuthorInput): Promise<BlockPostAuthorOutput> {
  const { id, ...rest } = input;
  return api.post<BlockPostAuthorOutput>(`/api/public/rede/publicacoes/${encodeURIComponent(String(id))}/bloquear`, rest);
}

export interface CheckPhoneInput {
  phone: string;
}
export interface CheckPhoneOutput {
  exists: boolean;
}
/** Whether an Angolan phone number (9 digits starting with 9) already has an account. Open to anyone, with a limit per address; it only answers yes or no. */
export function checkPhone(input: CheckPhoneInput): Promise<CheckPhoneOutput> {
  return api.post<CheckPhoneOutput>(`/api/public/conta/telefone`, input);
}

export interface CreateAvatarUploadInput {
  mime: "image/jpeg" | "image/png" | "image/webp";
  size: number;
}
export interface CreateAvatarUploadOutput {
  path: string;
  url: string;
}
/** Answers where to send the bytes of a profile photo (JPEG, PNG or WebP, up to 5 MB) before choosing it with setMyAvatar. */
export function createAvatarUpload(input: CreateAvatarUploadInput): Promise<CreateAvatarUploadOutput> {
  return api.post<CreateAvatarUploadOutput>(`/api/public/perfil/avatar`, input);
}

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

export interface CreateCommunityInput {
  name: string;
  description?: string;
}
export interface CreateCommunityOutput {
  id: string;
  name: string;
  description: string;
  members: number;
  joined: boolean;
}
/** Creates a community; its creator joins it. */
export function createCommunity(input: CreateCommunityInput): Promise<CreateCommunityOutput> {
  return api.post<CreateCommunityOutput>(`/api/public/rede/comunidades`, input);
}

export interface CreatePostInput {
  type: "photo" | "article" | "question";
  title?: string;
  text?: string;
  imagePath?: string;
  communityId?: string;
  anonymous?: boolean;
}
export interface CreatePostOutput {
  id: string;
  type: "photo" | "article" | "question" | "__unknown__";
  title: string | null;
  text: string;
  imageUrl: string | null;
  community: {
    id: string;
    name: string;
  } | null;
  resolved: boolean;
  stars: number;
  comments: number;
  createdAt: string;
  author: {
    id: string;
    name: string;
    avatarUrl: string | null;
  };
  starred: boolean;
  saved: boolean;
  mine: boolean;
  anonymous: boolean;
}
/** Publishes a photo, an article or a question. A photo needs `imagePath` from createPostImage; articles and questions need a title. `anonymous` hides the name from everyone (articles and questions only); the server still knows who published. */
export function createPost(input: CreatePostInput): Promise<CreatePostOutput> {
  return api.post<CreatePostOutput>(`/api/public/rede/publicacoes`, input).then((data) => _knownEnums(data, {"props":{"type":{"enum":["photo","article","question"]}}}) as CreatePostOutput);
}

export interface CreatePostImageInput {
  mime: "image/jpeg" | "image/png" | "image/webp";
  size: number;
}
export interface CreatePostImageOutput {
  path: string;
  url: string;
}
/** Answers where to send a picture's bytes (JPEG, PNG or WebP, up to 5 MB) before publishing it. */
export function createPostImage(input: CreatePostImageInput): Promise<CreatePostImageOutput> {
  return api.post<CreatePostImageOutput>(`/api/public/rede/imagem`, input);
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

export interface DeleteCommentInput {
  id: string;
}
export interface DeleteCommentOutput {
  id: string;
}
/** Deletes one of the caller's comments. */
export function deleteComment(input: DeleteCommentInput): Promise<DeleteCommentOutput> {
  const { id, ...rest } = input;
  return api.delete<DeleteCommentOutput>(`/api/public/rede/comentarios/${encodeURIComponent(String(id))}` + "?input=" + encodeURIComponent(JSON.stringify(rest)));
}

export interface DeletePostInput {
  id: string;
}
export interface DeletePostOutput {
  id: string;
}
/** Deletes one of the caller's posts, its picture included. */
export function deletePost(input: DeletePostInput): Promise<DeletePostOutput> {
  const { id, ...rest } = input;
  return api.delete<DeletePostOutput>(`/api/public/rede/publicacoes/${encodeURIComponent(String(id))}` + "?input=" + encodeURIComponent(JSON.stringify(rest)));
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

export interface GetBlockedCountOutput {
  count: number;
}
/** How many people the caller blocked. Their names are not shown: the Starbook has no profiles, and some of them are anonymous. */
export function getBlockedCount(): Promise<GetBlockedCountOutput> {
  return api.get<GetBlockedCountOutput>(`/api/public/rede/bloqueios`);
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
/** The signed-in person's name, phone number and Starbook ID. */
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

export interface ListCommentsInput {
  id: string;
}
export interface ListCommentsOutput {
  comments: {
    id: string;
    postId: string;
    text: string;
    best: boolean;
    createdAt: string;
    author: {
      id: string;
      name: string;
      avatarUrl: string | null;
    };
    mine: boolean;
    anonymous: boolean;
  }[];
}
/** The comments of one post: the chosen best answer first, then oldest to newest. Comments by people the caller blocked are left out. */
export function listComments(input: ListCommentsInput): Promise<ListCommentsOutput> {
  const { id, ...rest } = input;
  return api.get<ListCommentsOutput>(`/api/public/rede/publicacoes/${encodeURIComponent(String(id))}/comentarios` + "?input=" + encodeURIComponent(JSON.stringify(rest)));
}

export interface ListCommunitiesOutput {
  communities: {
    id: string;
    name: string;
    description: string;
    members: number;
    joined: boolean;
  }[];
}
/** Every community, the biggest first, with whether the caller belongs to it. */
export function listCommunities(): Promise<ListCommunitiesOutput> {
  return api.get<ListCommunitiesOutput>(`/api/public/rede/comunidades`);
}

export interface ListPostsInput {
  questionsOnly?: boolean;
  communityId?: string;
  savedOnly?: boolean;
  mineOnly?: boolean;
  before?: string;
  ranked?: boolean;
  offset?: number;
}
export interface ListPostsOutput {
  posts: {
    id: string;
    type: "photo" | "article" | "question" | "__unknown__";
    title: string | null;
    text: string;
    imageUrl: string | null;
    community: {
      id: string;
      name: string;
    } | null;
    resolved: boolean;
    stars: number;
    comments: number;
    createdAt: string;
    author: {
      id: string;
      name: string;
      avatarUrl: string | null;
    };
    starred: boolean;
    saved: boolean;
    mine: boolean;
    anonymous: boolean;
  }[];
  next: string | null;
}
/** The feed, newest first. `questionsOnly` keeps only questions; `communityId`, `savedOnly` and `mineOnly` narrow it. `before` is the createdAt of the last post already shown. With `ranked` the posts come in order of stars (a community's best first) and `offset` is the `next` of the page before. Posts by people the caller blocked are left out. */
export function listPosts(input: ListPostsInput = {}): Promise<ListPostsOutput> {
  return api.get<ListPostsOutput>(`/api/public/rede/publicacoes` + "?input=" + encodeURIComponent(JSON.stringify(input))).then((data) => _knownEnums(data, {"props":{"posts":{"items":{"props":{"type":{"enum":["photo","article","question"]}}}}}}) as ListPostsOutput);
}

export interface MarkBestAnswerInput {
  id: string;
}
export interface MarkBestAnswerOutput {
  id: string;
}
/** The author of a question marks one comment as the right answer. */
export function markBestAnswer(input: MarkBestAnswerInput): Promise<MarkBestAnswerOutput> {
  const { id, ...rest } = input;
  return api.post<MarkBestAnswerOutput>(`/api/public/rede/comentarios/${encodeURIComponent(String(id))}`, rest);
}

export interface RemoveMyAvatarOutput {
  ok: boolean;
}
/** Takes the caller's profile photo off the server; posts show the first letter of the name again. */
export function removeMyAvatar(): Promise<RemoveMyAvatarOutput> {
  return api.delete<RemoveMyAvatarOutput>(`/api/public/perfil/avatar`);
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

export interface ReportCommentInput {
  id: string;
  reason?: string;
}
export interface ReportCommentOutput {
  ok: boolean;
}
/** Reports a comment. The server keeps who reported and who wrote it, to deal with abuse; nobody else sees either. */
export function reportComment(input: ReportCommentInput): Promise<ReportCommentOutput> {
  const { id, ...rest } = input;
  return api.post<ReportCommentOutput>(`/api/public/rede/comentarios/${encodeURIComponent(String(id))}/denuncia`, rest);
}

export interface ReportPostInput {
  id: string;
  reason?: string;
}
export interface ReportPostOutput {
  ok: boolean;
}
/** Reports a post. Nobody reads reports through the app. */
export function reportPost(input: ReportPostInput): Promise<ReportPostOutput> {
  const { id, ...rest } = input;
  return api.post<ReportPostOutput>(`/api/public/rede/publicacoes/${encodeURIComponent(String(id))}/denuncia`, rest);
}

export interface SetCommunityMembershipInput {
  id: string;
  joined: boolean;
}
export interface SetCommunityMembershipOutput {
  members: number;
  joined: boolean;
}
/** Joins or leaves a community, and answers its member count. */
export function setCommunityMembership(input: SetCommunityMembershipInput): Promise<SetCommunityMembershipOutput> {
  const { id, ...rest } = input;
  return api.put<SetCommunityMembershipOutput>(`/api/public/rede/comunidades/${encodeURIComponent(String(id))}`, rest);
}

export interface SetMyAvatarInput {
  path: string;
}
export interface SetMyAvatarOutput {
  ok: boolean;
}
/** Makes an uploaded picture the photo shown on the caller's posts and comments, and removes the one before. */
export function setMyAvatar(input: SetMyAvatarInput): Promise<SetMyAvatarOutput> {
  return api.put<SetMyAvatarOutput>(`/api/public/perfil/avatar`, input);
}

export interface SetMyNameInput {
  name: string;
}
export interface SetMyNameOutput {
  id: string;
  name: string;
  phone: string;
  omniaId: string;
  createdAt: string;
}
/** Changes the name shown on the caller's posts and comments. It is plain text: no phone numbers, which stay private. */
export function setMyName(input: SetMyNameInput): Promise<SetMyNameOutput> {
  return api.put<SetMyNameOutput>(`/api/public/perfil/nome`, input);
}

export interface SetPostSavedInput {
  id: string;
  on: boolean;
}
export interface SetPostSavedOutput {
  saved: boolean;
}
/** Saves a post to the caller's list, or takes it out. */
export function setPostSaved(input: SetPostSavedInput): Promise<SetPostSavedOutput> {
  const { id, ...rest } = input;
  return api.put<SetPostSavedOutput>(`/api/public/rede/publicacoes/${encodeURIComponent(String(id))}/guardar`, rest);
}

export interface SetPostStarInput {
  id: string;
  on: boolean;
}
export interface SetPostStarOutput {
  stars: number;
  starred: boolean;
}
/** Gives or takes back the caller's star on a post, and answers the post's star count. */
export function setPostStar(input: SetPostStarInput): Promise<SetPostStarOutput> {
  const { id, ...rest } = input;
  return api.put<SetPostStarOutput>(`/api/public/rede/publicacoes/${encodeURIComponent(String(id))}/estrela`, rest);
}

export interface UnblockAllOutput {
  count: number;
}
/** Unblocks everyone the caller blocked. */
export function unblockAll(): Promise<UnblockAllOutput> {
  return api.delete<UnblockAllOutput>(`/api/public/rede/bloqueios`);
}
