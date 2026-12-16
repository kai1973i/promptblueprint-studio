import type { BlockKey, Blocks, BlueprintData, VariableDef } from '../types';

export const BLOCK_KEYS: BlockKey[] = ['role', 'context', 'task', 'constraints', 'outputFormat'];

export const BLOCK_META: Record<
  BlockKey,
  { label: string; heading: string; hint: string; placeholder: string; minRows: number }
> = {
  role: {
    label: 'Rolle',
    heading: 'Rolle',
    hint: 'Wer soll die KI sein? Fachwissen, Erfahrung und Haltung.',
    placeholder: 'Du bist ein Senior … mit Erfahrung in …',
    minRows: 3,
  },
  context: {
    label: 'Kontext',
    heading: 'Kontext',
    hint: 'Hintergrund, Zielgruppe, Rahmenbedingungen und known inputs.',
    placeholder: 'Ich arbeite an … Die Zielgruppe ist … Der aktuelle Stand ist …',
    minRows: 4,
  },
  task: {
    label: 'Aufgabe',
    heading: 'Aufgabe',
    hint: 'Die konkrete Hauptaufgabe. Variablen schreibst du als {{variable}}.',
    placeholder: 'Erstelle … Prüfe … Entwickle …',
    minRows: 6,
  },
  constraints: {
    label: 'Regeln & Verbote',
    heading: 'Regeln & Einschränkungen',
    hint: 'Was muss gelten? Was darf nicht passieren?',
    placeholder: '- Maximal … Wörter\n- Keine erfundenen Fakten\n- Wenn Kontext fehlt, stelle Rückfragen',
    minRows: 4,
  },
  outputFormat: {
    label: 'Ausgabeformat',
    heading: 'Ausgabeformat',
    hint: 'Struktur, Länge und Format der Antwort.',
    placeholder: 'Markdown mit …\n1. Kurzfazit\n2. Analyse\n3. Nächste Schritte',
    minRows: 4,
  },
};

export const VARIABLE_REGEX = /\{\{\s*([\p{L}_][\p{L}\p{N}_.-]*)\s*\}\}/gu;
const VARIABLE_NAME_REGEX = /^[\p{L}_][\p{L}\p{N}_.-]*$/u;

export function emptyBlocks(): Blocks {
  return { role: '', context: '', task: '', constraints: '', outputFormat: '' };
}

export function emptyBlueprint(): BlueprintData {
  return { title: '', category: '', tags: [], blocks: emptyBlocks(), variables: {} };
}

export function cloneBlueprintData(data: BlueprintData): BlueprintData {
  return {
    title: data.title,
    category: data.category,
    tags: [...data.tags],
    blocks: { ...data.blocks },
    variables: Object.fromEntries(
      Object.entries(data.variables).map(([key, value]) => [key, { ...value }]),
    ),
  };
}

export function isVariableName(value: string): boolean {
  return VARIABLE_NAME_REGEX.test(value.trim());
}

export function normalizeVariableName(value: string): string {
  return value
    .trim()
    .replace(/^\{\{\s*/, '')
    .replace(/\s*\}\}$/, '')
    .replace(/\s+/g, '_')
    .replace(/[^\p{L}\p{N}_.-]/gu, '')
    .replace(/^[^\p{L}_]+/u, '');
}

/** Returns unique variables in order of first appearance inside one text. */
export function extractVariablesFromText(text: string): string[] {
  const found: string[] = [];
  const regex = new RegExp(VARIABLE_REGEX.source, 'gu');
  let match: RegExpExecArray | null;
  while ((match = regex.exec(text)) !== null) {
    const name = match[1];
    if (!found.includes(name)) found.push(name);
  }
  return found;
}

/** Returns all variables in order of first appearance across the five blocks. */
export function extractVariables(blocks: Blocks): string[] {
  const found: string[] = [];
  for (const key of BLOCK_KEYS) {
    for (const name of extractVariablesFromText(blocks[key] ?? '')) {
      if (!found.includes(name)) found.push(name);
    }
  }
  return found;
}

/**
 * Validates untrusted data (for example from a Gist) and returns a clean blueprint.
 * Returns null if the basic structure is unusable.
 */
export function sanitizeBlueprint(input: unknown, fallbackTitle = ''): BlueprintData | null {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return null;
  const raw = input as Record<string, unknown>;
  if (!raw.blocks || typeof raw.blocks !== 'object' || Array.isArray(raw.blocks)) return null;
  const rawBlocks = raw.blocks as Record<string, unknown>;
  const blocks = emptyBlocks();
  for (const key of BLOCK_KEYS) {
    const value = rawBlocks[key];
    blocks[key] = typeof value === 'string' ? value : '';
  }

  const title =
    (typeof raw.title === 'string' && raw.title.trim()) ||
    fallbackTitle.trim() ||
    'Ohne Titel';
  const category =
    (typeof raw.category === 'string' && raw.category.trim()) || 'Allgemein';
  const tags = Array.isArray(raw.tags)
    ? Array.from(
        new Set(
          raw.tags
            .filter((tag): tag is string => typeof tag === 'string')
            .map((tag) => tag.trim())
            .filter(Boolean),
        ),
      )
    : [];

  const rawVariables =
    raw.variables && typeof raw.variables === 'object' && !Array.isArray(raw.variables)
      ? (raw.variables as Record<string, unknown>)
      : {};
  const variables: Record<string, VariableDef> = {};
  for (const name of extractVariables(blocks)) {
    const def = rawVariables[name];
    const source = def && typeof def === 'object' ? (def as Record<string, unknown>) : {};
    variables[name] = {
      defaultValue: typeof source.defaultValue === 'string' ? source.defaultValue : '',
      description: typeof source.description === 'string' ? source.description : '',
    };
  }

  return { title, category, tags, blocks, variables };
}

/** Rebuilds the variables map for the variables that are actually used. */
export function syncVariables(
  blocks: Blocks,
  current: Record<string, VariableDef>,
): Record<string, VariableDef> {
  const variables: Record<string, VariableDef> = {};
  for (const name of extractVariables(blocks)) {
    variables[name] = current[name]
      ? { ...current[name] }
      : { defaultValue: '', description: '' };
  }
  return variables;
}

/** Replaces filled variables and keeps empty ones visible as {{name}}. */
export function fillBlocks(blocks: Blocks, values: Record<string, string>): Blocks {
  const result = emptyBlocks();
  for (const key of BLOCK_KEYS) {
    result[key] = (blocks[key] ?? '').replace(
      VARIABLE_REGEX,
      (token, name: string) => {
        const value = values[name];
        return value !== undefined && value.trim() !== '' ? value : token;
      },
    );
  }
  return result;
}

export function compilePrompt(data: BlueprintData, values: Record<string, string> = {}): string {
  const filled = fillBlocks(data.blocks, values);
  const parts: string[] = [];
  for (const key of BLOCK_KEYS) {
    const content = filled[key].trim();
    if (!content) continue;
    parts.push(`## ${BLOCK_META[key].heading}\n\n${content}`);
  }
  return parts.join('\n\n');
}

export interface PromptToken {
  type: 'text' | 'variable';
  value: string;
  name?: string;
}

/** Splits a text into plain text and {{variable}} tokens, for highlighted previews. */
export function tokenizeTemplate(text: string): PromptToken[] {
  const tokens: PromptToken[] = [];
  const regex = new RegExp(VARIABLE_REGEX.source, 'gu');
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      tokens.push({ type: 'text', value: text.slice(lastIndex, match.index) });
    }
    tokens.push({ type: 'variable', value: match[0], name: match[1] });
    lastIndex = match.index + match[0].length;
  }
  if (lastIndex < text.length) {
    tokens.push({ type: 'text', value: text.slice(lastIndex) });
  }
  return tokens;
}

export interface QualityCheck {
  id: string;
  label: string;
  passed: boolean;
  hint: string;
}

export function getQualityChecks(data: BlueprintData): {
  checks: QualityCheck[];
  score: number;
} {
  const used = extractVariables(data.blocks);
  const described =
    used.length === 0 || used.every((name) => (data.variables[name]?.description ?? '').trim() !== '');
  const checks: QualityCheck[] = [
    {
      id: 'title',
      label: 'Aussagekräftiger Titel',
      passed: data.title.trim().length >= 3,
      hint: 'Gib deinem Blueprint einen klaren Namen.',
    },
    {
      id: 'role',
      label: 'Rolle definiert',
      passed: data.blocks.role.trim().length > 0,
      hint: 'Die Rolle lenkt Fachwissen und Ton.',
    },
    {
      id: 'task',
      label: 'Aufgabe beschrieben',
      passed: data.blocks.task.trim().length > 0,
      hint: 'Beschreibe genau, was die KI tun soll.',
    },
    {
      id: 'output',
      label: 'Ausgabeformat festgelegt',
      passed: data.blocks.outputFormat.trim().length > 0,
      hint: 'Ein Format macht Ergebnisse direkt nutzbar.',
    },
    {
      id: 'variables',
      label:
        used.length === 0
          ? 'Variablen dokumentiert'
          : `Alle ${used.length} Variablen erklärt`,
      passed: described,
      hint: 'Ein kurzer Hilfetext erleichtert das spätere Ausfüllen.',
    },
  ];
  const passed = checks.filter((check) => check.passed).length;
  return { checks, score: Math.round((passed / checks.length) * 100) };
}

export function tagsEqual(a: string[], b: string[]): boolean {
  return a.length === b.length && a.every((value, index) => value === b[index]);
}

export function blueprintDataEqual(a: BlueprintData, b: BlueprintData): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}
