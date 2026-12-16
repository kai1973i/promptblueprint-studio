export type BlockKey = 'role' | 'context' | 'task' | 'constraints' | 'outputFormat';

export type Blocks = Record<BlockKey, string>;

export interface VariableDef {
  defaultValue: string;
  description: string;
}

export interface BlueprintData {
  title: string;
  category: string;
  tags: string[];
  blocks: Blocks;
  variables: Record<string, VariableDef>;
}

export interface HistoryEntry {
  id: string;
  committedAt: string;
  authorName?: string;
  authorLogin?: string;
  avatarUrl?: string;
  isCurrent: boolean;
}

export interface Blueprint {
  id: string;
  data: BlueprintData;
  createdAt: string;
  updatedAt: string;
  revisionCount: number;
  ownerLogin?: string;
  htmlUrl?: string;
}

export interface RevisionContent {
  entry: HistoryEntry;
  data: BlueprintData;
}

export interface LoadResult {
  blueprints: Blueprint[];
  problems: string[];
}

export type StorageMode = 'demo' | 'gist';

export interface UserInfo {
  login: string;
  name: string | null;
  avatarUrl: string;
  htmlUrl: string;
}

export interface AppSettings {
  mode: StorageMode;
  token?: string;
  user?: UserInfo;
}

export interface SaveBlueprintInput {
  id?: string;
  data: BlueprintData;
}

export interface RestoreResult {
  blueprint: Blueprint;
  data: BlueprintData;
}

export interface PromptBackend {
  mode: StorageMode;
  list(): Promise<LoadResult>;
  save(input: SaveBlueprintInput): Promise<Blueprint>;
  remove(id: string): Promise<void>;
  listHistory(id: string): Promise<HistoryEntry[]>;
  getRevision(id: string, revisionId: string): Promise<RevisionContent>;
  restore(id: string, revisionId: string): Promise<RestoreResult>;
}

export type ToastKind = 'success' | 'error' | 'info';
