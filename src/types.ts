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

/* Prompt-Labor */

export type LabCriterionId = 'task' | 'rules' | 'clarity';

export type LabScores = Record<LabCriterionId, number>;

export type LabWinner = 'A' | 'B' | 'tie';

export interface LabTestCase {
  id: string;
  name: string;
  values: Record<string, string>;
  createdAt: string;
  updatedAt: string;
}

export interface LabCaseDraft {
  name: string;
  values: Record<string, string>;
}

export interface LabVariantB {
  data: BlueprintData;
  /** Describes where this draft started, for example a copy of A or an earlier version. */
  basisLabel: string;
  sourceRevisionId?: string;
  updatedAt: string;
}

export interface LabRunDraft {
  outputA: string;
  outputB: string;
  scoresA: LabScores;
  scoresB: LabScores;
  note: string;
}

export interface LabRun {
  id: string;
  blueprintId: string;
  testCaseId: string;
  testCaseName: string;
  testCaseValues: Record<string, string>;
  variantBLabel: string;
  promptA: string;
  promptB: string;
  outputA: string;
  outputB: string;
  scoresA: LabScores;
  scoresB: LabScores;
  note: string;
  totalA: number;
  totalB: number;
  winner: LabWinner;
  createdAt: string;
}

export interface LabBlueprintRecord {
  testCases: LabTestCase[];
  variantB?: LabVariantB;
  runs: LabRun[];
}

export type LabStore = Record<string, LabBlueprintRecord>;
