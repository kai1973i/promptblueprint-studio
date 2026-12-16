import type {
  Blocks,
  BlueprintData,
  LabBlueprintRecord,
  LabCaseDraft,
  LabCriterionId,
  LabRun,
  LabRunDraft,
  LabScores,
  LabStore,
  LabTestCase,
  LabVariantB,
  LabWinner,
  VariableDef,
} from '../types';
import {
  cloneBlueprintData,
  compilePrompt,
  extractVariablesFromText,
  sanitizeBlueprint,
  syncVariables,
} from './prompt';
import { formatDateTime, plural, uid } from './utils';

export const LAB_STORAGE_KEY = 'pbs:lab:v1';
export const LAB_CASE_NAME_MAX = 80;
export const LAB_SCORE_MAX = 5;
export const LAB_SCORE_TOTAL = LAB_SCORE_MAX * 3;

export const LAB_CRITERIA: ReadonlyArray<{
  id: LabCriterionId;
  label: string;
  hint: string;
}> = [
  {
    id: 'task',
    label: 'Aufgabe erfüllt',
    hint: 'Das Ergebnis ist korrekt und vollständig.',
  },
  {
    id: 'rules',
    label: 'Vorgaben eingehalten',
    hint: 'Regeln und Ausgabeformat wurden beachtet.',
  },
  {
    id: 'clarity',
    label: 'Klar und nutzbar',
    hint: 'Die Antwort ist verständlich und direkt verwendbar.',
  },
];

export type CaseVariableList = Array<[string, VariableDef]>;

/* ------------------------------------------------------------------ */
/* Bewertung                                                           */
/* ------------------------------------------------------------------ */

export function emptyScores(): LabScores {
  return { task: 0, rules: 0, clarity: 0 };
}

export function isCriterionScore(value: unknown): value is number {
  return (
    typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= 1 &&
    value <= LAB_SCORE_MAX
  );
}

export function isScoresComplete(scores: LabScores): boolean {
  return LAB_CRITERIA.every((criterion) => isCriterionScore(scores[criterion.id]));
}

export function scoreTotal(scores: LabScores): number {
  return LAB_CRITERIA.reduce(
    (sum, criterion) => sum + (isCriterionScore(scores[criterion.id]) ? scores[criterion.id] : 0),
    0,
  );
}

export function getWinner(scoresA: LabScores, scoresB: LabScores): LabWinner | null {
  if (!isScoresComplete(scoresA) || !isScoresComplete(scoresB)) return null;
  const totalA = scoreTotal(scoresA);
  const totalB = scoreTotal(scoresB);
  if (totalA === totalB) return 'tie';
  return totalA > totalB ? 'A' : 'B';
}

export function winnerTitle(winner: LabWinner): string {
  if (winner === 'A') return 'Variante A gewinnt';
  if (winner === 'B') return 'Variante B gewinnt';
  return 'Unentschieden';
}

export function emptyLabRunDraft(): LabRunDraft {
  return {
    outputA: '',
    outputB: '',
    scoresA: emptyScores(),
    scoresB: emptyScores(),
    note: '',
  };
}

/** Lists everything that still blocks saving a run. Empty array means ready. */
export function missingRunParts(draft: LabRunDraft): string[] {
  const missing: string[] = [];
  if (!draft.outputA.trim()) missing.push('Antwort für A');
  if (!isScoresComplete(draft.scoresA)) missing.push('Bewertung für A');
  if (!draft.outputB.trim()) missing.push('Antwort für B');
  if (!isScoresComplete(draft.scoresB)) missing.push('Bewertung für B');
  return missing;
}

export function isRunReady(draft: LabRunDraft): boolean {
  return missingRunParts(draft).length === 0;
}

/* ------------------------------------------------------------------ */
/* Testfälle und Variante B                                            */
/* ------------------------------------------------------------------ */

export function normalizeCaseName(name: string): string {
  const clean = name.trim().replace(/\s+/g, ' ').slice(0, LAB_CASE_NAME_MAX);
  return clean || 'Unbenannter Testfall';
}

/** Variables of A first, then variables that only exist in the current variant B. */
export function collectCaseVariables(
  primary: BlueprintData,
  secondary?: BlueprintData,
): CaseVariableList {
  const seen = new Set<string>();
  const result: CaseVariableList = [];
  for (const source of [primary, secondary]) {
    if (!source) continue;
    for (const [name, definition] of Object.entries(source.variables)) {
      if (seen.has(name)) continue;
      seen.add(name);
      result.push([name, { ...definition }]);
    }
  }
  return result;
}

/** Resolves values for all listed variables. Missing keys fall back to the default value. */
export function valuesForVariables(
  variables: CaseVariableList,
  source?: Record<string, string>,
): Record<string, string> {
  const values: Record<string, string> = {};
  for (const [name, definition] of variables) {
    const hasOwn = source !== undefined && Object.prototype.hasOwnProperty.call(source, name);
    values[name] = hasOwn && typeof source?.[name] === 'string' ? source[name] : definition.defaultValue;
  }
  return values;
}

export function createLabCase(
  name: string,
  variables: CaseVariableList,
  values?: Record<string, string>,
  now = new Date().toISOString(),
): LabTestCase {
  return {
    id: uid('case'),
    name: normalizeCaseName(name),
    values: valuesForVariables(variables, values),
    createdAt: now,
    updatedAt: now,
  };
}

/**
 * Compiles a prompt for a test case. Values of A win over defaults; variables that
 * only exist in a loaded earlier version fall back to that version's default.
 */
export function compileLabPrompt(
  data: BlueprintData,
  testCase: LabTestCase | null,
  extraVariables?: BlueprintData,
): string {
  if (!testCase) return '';
  const values = valuesForVariables(collectCaseVariables(data, extraVariables), testCase.values);
  return compilePrompt(data, values);
}

export function unfilledPlaceholders(prompt: string): string[] {
  return extractVariablesFromText(prompt);
}

export function createVariantB(
  data: BlueprintData,
  options: { basisLabel?: string; sourceRevisionId?: string; now?: string } = {},
): LabVariantB {
  return {
    data: cloneBlueprintData(data),
    basisLabel: options.basisLabel?.trim() || 'Kopie des aktuellen Blueprints',
    ...(options.sourceRevisionId
      ? { sourceRevisionId: options.sourceRevisionId }
      : {}),
    updatedAt: options.now ?? new Date().toISOString(),
  };
}

export function updateVariantBBlock(
  variant: LabVariantB,
  key: keyof Blocks,
  value: string,
  now = new Date().toISOString(),
): LabVariantB {
  const blocks = { ...variant.data.blocks, [key]: value };
  return {
    ...variant,
    data: {
      ...variant.data,
      blocks,
      variables: syncVariables(blocks, variant.data.variables),
    },
    updatedAt: now,
  };
}

/** True when Variante B still differs from the current blueprint A. */
export function isVariantBModified(variant: LabVariantB, dataA: BlueprintData): boolean {
  return (Object.keys(dataA.blocks) as Array<keyof Blocks>).some(
    (key) => variant.data.blocks[key] !== dataA.blocks[key],
  );
}

/* ------------------------------------------------------------------ */
/* Läufe                                                               */
/* ------------------------------------------------------------------ */

export interface LabRunInput extends LabRunDraft {
  blueprintId: string;
  testCase: { id: string; name: string; values: Record<string, string> };
  variantBLabel: string;
  promptA: string;
  promptB: string;
}

export function createLabRun(input: LabRunInput, now = new Date().toISOString()): LabRun {
  if (!input.promptA.trim() || !input.promptB.trim()) {
    throw new Error('Beide Varianten brauchen einen Prompt.');
  }
  if (missingRunParts(input).length > 0) {
    throw new Error('Ein Lauf braucht beide Antworten und alle Bewertungen.');
  }
  const scoresA: LabScores = { ...input.scoresA };
  const scoresB: LabScores = { ...input.scoresB };
  const winner = getWinner(scoresA, scoresB);
  if (!winner) {
    throw new Error('Die Bewertung ist unvollständig.');
  }
  return {
    id: uid('run'),
    blueprintId: input.blueprintId,
    testCaseId: input.testCase.id,
    testCaseName: normalizeCaseName(input.testCase.name),
    testCaseValues: { ...input.testCase.values },
    variantBLabel: input.variantBLabel.trim() || 'Eigener Entwurf',
    promptA: input.promptA,
    promptB: input.promptB,
    outputA: input.outputA.trim(),
    outputB: input.outputB.trim(),
    scoresA,
    scoresB,
    note: input.note.trim(),
    totalA: scoreTotal(scoresA),
    totalB: scoreTotal(scoresB),
    winner,
    createdAt: now,
  };
}

export interface LabAggregate {
  total: number;
  winsA: number;
  winsB: number;
  ties: number;
  averageA: number;
  averageB: number;
  leader: LabWinner | null;
  leaderText: string;
}

export function aggregateRuns(runs: LabRun[]): LabAggregate {
  const total = runs.length;
  let winsA = 0;
  let winsB = 0;
  let ties = 0;
  let sumA = 0;
  let sumB = 0;
  for (const run of runs) {
    if (run.winner === 'A') winsA += 1;
    else if (run.winner === 'B') winsB += 1;
    else ties += 1;
    sumA += run.totalA;
    sumB += run.totalB;
  }
  let leader: LabWinner | null = null;
  if (total > 0) {
    if (winsA > winsB) leader = 'A';
    else if (winsB > winsA) leader = 'B';
    else leader = 'tie';
  }

  let leaderText: string;
  if (total === 0) {
    leaderText = 'Noch keine Läufe gespeichert.';
  } else if (leader === 'A') {
    leaderText = `A liegt vorn: ${winsA} von ${total} ${total === 1 ? 'Lauf' : 'Läufen'} gewonnen.`;
  } else if (leader === 'B') {
    leaderText = `B liegt vorn: ${winsB} von ${total} ${total === 1 ? 'Lauf' : 'Läufen'} gewonnen.`;
  } else if (ties === total) {
    leaderText =
      total === 1 ? 'Der einzige Lauf endete unentschieden.' : `Alle ${total} Läufe endeten unentschieden.`;
  } else {
    leaderText = `A und B gleichauf: je ${plural(winsA, 'Sieg', 'Siege')}${
      ties > 0 ? `, ${ties}× unentschieden` : ''
    }.`;
  }

  return {
    total,
    winsA,
    winsB,
    ties,
    averageA: total > 0 ? Math.round((sumA / total) * 10) / 10 : 0,
    averageB: total > 0 ? Math.round((sumB / total) * 10) / 10 : 0,
    leader,
    leaderText,
  };
}

export function buildRunMarkdown(run: LabRun, blueprintTitle: string): string {
  const lines: string[] = [];
  lines.push(`# Prompt-Labor: ${run.testCaseName}`);
  lines.push('');
  lines.push(`- **Blueprint:** ${blueprintTitle}`);
  lines.push(`- **Datum:** ${formatDateTime(run.createdAt)}`);
  lines.push(`- **Variante B:** ${run.variantBLabel}`);
  lines.push(
    `- **Ergebnis:** ${winnerTitle(run.winner)} (${run.totalA}:${run.totalB} Punkte)`,
  );
  lines.push('');
  lines.push('## Bewertung');
  lines.push('');
  lines.push('| Kriterium | A | B |');
  lines.push('| --- | --- | --- |');
  for (const criterion of LAB_CRITERIA) {
    lines.push(
      `| ${criterion.label} | ${run.scoresA[criterion.id]}/5 | ${run.scoresB[criterion.id]}/5 |`,
    );
  }
  lines.push(`| **Gesamt** | **${run.totalA}/15** | **${run.totalB}/15** |`);
  lines.push('');
  lines.push('## Eingaben');
  lines.push('');
  const inputs = Object.entries(run.testCaseValues);
  if (inputs.length === 0) {
    lines.push('Dieser Testfall nutzt keine Variablen.');
  } else {
    for (const [name, value] of inputs) {
      const clean = value.replace(/\s+/g, ' ').trim();
      lines.push(`- **${name}:** ${clean || '—'}`);
    }
  }
  lines.push('');
  lines.push('## Prompt A');
  lines.push('');
  lines.push(fencedBlock(run.promptA));
  lines.push('');
  lines.push('## Antwort A');
  lines.push('');
  lines.push(fencedBlock(run.outputA));
  lines.push('');
  lines.push('## Prompt B');
  lines.push('');
  lines.push(fencedBlock(run.promptB));
  lines.push('');
  lines.push('## Antwort B');
  lines.push('');
  lines.push(fencedBlock(run.outputB));
  lines.push('');
  lines.push('## Notiz');
  lines.push('');
  lines.push(run.note.trim() || 'Keine Notiz.');
  lines.push('');
  return lines.join('\n');
}

function fencedBlock(text: string): string {
  const longestRun = (text.match(/`+/g) ?? []).reduce(
    (longest, run) => Math.max(longest, run.length),
    0,
  );
  const fence = '`'.repeat(Math.max(3, longestRun + 1));
  return `${fence}text\n${text.replace(/\s+$/, '')}\n${fence}`;
}

/* ------------------------------------------------------------------ */
/* Lokaler Speicher                                                    */
/* ------------------------------------------------------------------ */

export function emptyLabRecord(): LabBlueprintRecord {
  return { testCases: [], runs: [] };
}

function isRecordObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function stringValue(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback;
}

function sanitizeValues(input: unknown): Record<string, string> {
  const values: Record<string, string> = {};
  if (!isRecordObject(input)) return values;
  for (const [name, value] of Object.entries(input)) {
    if (typeof value === 'string') values[name] = value;
  }
  return values;
}

function sanitizeScores(input: unknown): LabScores {
  const raw = isRecordObject(input) ? input : {};
  const read = (value: unknown) => (isCriterionScore(value) ? value : 0);
  return { task: read(raw.task), rules: read(raw.rules), clarity: read(raw.clarity) };
}

function sanitizeCase(input: unknown): LabTestCase | null {
  if (!isRecordObject(input)) return null;
  const id = stringValue(input.id).trim();
  if (!id) return null;
  const now = new Date().toISOString();
  return {
    id,
    name: normalizeCaseName(stringValue(input.name)),
    values: sanitizeValues(input.values),
    createdAt: stringValue(input.createdAt, now) || now,
    updatedAt: stringValue(input.updatedAt, now) || now,
  };
}

function sanitizeVariantB(input: unknown): LabVariantB | null {
  if (!isRecordObject(input)) return null;
  const data = sanitizeBlueprint(input.data);
  if (!data) return null;
  const sourceRevisionId = stringValue(input.sourceRevisionId).trim();
  return {
    data,
    basisLabel:
      stringValue(input.basisLabel).trim() || 'Kopie des aktuellen Blueprints',
    ...(sourceRevisionId ? { sourceRevisionId } : {}),
    updatedAt: stringValue(input.updatedAt, new Date().toISOString()),
  };
}

function sanitizeRun(input: unknown): LabRun | null {
  if (!isRecordObject(input)) return null;
  const id = stringValue(input.id).trim();
  const blueprintId = stringValue(input.blueprintId).trim();
  if (!id || !blueprintId) return null;
  const scoresA = sanitizeScores(input.scoresA);
  const scoresB = sanitizeScores(input.scoresB);
  const winner = getWinner(scoresA, scoresB);
  if (!winner) return null;
  const promptA = stringValue(input.promptA);
  const promptB = stringValue(input.promptB);
  const outputA = stringValue(input.outputA).trim();
  const outputB = stringValue(input.outputB).trim();
  if (!promptA.trim() || !promptB.trim() || !outputA || !outputB) return null;
  return {
    id,
    blueprintId,
    testCaseId: stringValue(input.testCaseId),
    testCaseName: normalizeCaseName(stringValue(input.testCaseName)),
    testCaseValues: sanitizeValues(input.testCaseValues),
    variantBLabel: stringValue(input.variantBLabel).trim() || 'Eigener Entwurf',
    promptA,
    promptB,
    outputA,
    outputB,
    scoresA,
    scoresB,
    note: stringValue(input.note).trim(),
    totalA: scoreTotal(scoresA),
    totalB: scoreTotal(scoresB),
    winner,
    createdAt: stringValue(input.createdAt, new Date().toISOString()),
  };
}

function sanitizeLabRecord(input: unknown): LabBlueprintRecord | null {
  if (!isRecordObject(input)) return null;
  const testCases = Array.isArray(input.testCases)
    ? input.testCases
        .map(sanitizeCase)
        .filter((item): item is LabTestCase => item !== null)
    : [];
  const runs = Array.isArray(input.runs)
    ? input.runs.map(sanitizeRun).filter((item): item is LabRun => item !== null)
    : [];
  const variantB = sanitizeVariantB(input.variantB) ?? undefined;
  return { testCases, ...(variantB ? { variantB } : {}), runs };
}

export function readLabStore(): LabStore {
  try {
    const raw = localStorage.getItem(LAB_STORAGE_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!isRecordObject(parsed)) return {};
    const store: LabStore = {};
    for (const [blueprintId, record] of Object.entries(parsed)) {
      if (!blueprintId.trim()) continue;
      const clean = sanitizeLabRecord(record);
      if (clean) store[blueprintId] = clean;
    }
    return store;
  } catch {
    return {};
  }
}

function writeLabStore(store: LabStore): void {
  try {
    localStorage.setItem(LAB_STORAGE_KEY, JSON.stringify(store));
  } catch {
    throw new Error(
      'Der lokale Speicher ist voll oder nicht verfügbar. Lösche alte Läufe oder erlaube die Speicherung für diese Seite.',
    );
  }
}

export function loadLabRecord(blueprintId: string): LabBlueprintRecord {
  return readLabStore()[blueprintId] ?? emptyLabRecord();
}

export function saveLabRecord(blueprintId: string, record: LabBlueprintRecord): void {
  const store = readLabStore();
  store[blueprintId] = record;
  writeLabStore(store);
}

export function deleteLabRecord(blueprintId: string): void {
  const store = readLabStore();
  if (!(blueprintId in store)) return;
  delete store[blueprintId];
  try {
    writeLabStore(store);
  } catch {
    // Deleting lab data is best-effort and must never block deleting a blueprint.
  }
}

/** Adjusts case values after a case was renamed or edited in the dialog. */
export function applyCaseDraft(
  existing: LabTestCase | undefined,
  draft: LabCaseDraft,
  variables: CaseVariableList,
  now = new Date().toISOString(),
): LabTestCase {
  const values = valuesForVariables(variables, draft.values);
  if (existing) {
    return {
      ...existing,
      name: normalizeCaseName(draft.name),
      values,
      updatedAt: now,
    };
  }
  return {
    id: uid('case'),
    name: normalizeCaseName(draft.name),
    values,
    createdAt: now,
    updatedAt: now,
  };
}
