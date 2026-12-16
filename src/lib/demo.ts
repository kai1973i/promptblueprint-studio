import type {
  Blueprint,
  BlueprintData,
  HistoryEntry,
  PromptBackend,
  RestoreResult,
  RevisionContent,
  SaveBlueprintInput,
  VariableDef,
} from '../types';
import { BackendError } from './errors';
import { cloneBlueprintData, sanitizeBlueprint } from './prompt';
import { daysAgo, uid } from './utils';

const DEMO_KEY = 'pbs:demo:v1';

interface DemoVersion {
  id: string;
  createdAt: string;
  data: BlueprintData;
}

interface DemoRecord {
  id: string;
  createdAt: string;
  updatedAt: string;
  data: BlueprintData;
  versions: DemoVersion[];
}

function vars(defs: Record<string, [defaultValue: string, description: string]>): Record<string, VariableDef> {
  return Object.fromEntries(
    Object.entries(defs).map(([name, [defaultValue, description]]) => [
      name,
      { defaultValue, description },
    ]),
  );
}

function createDemoSeed(): DemoRecord[] {
  const reviewLanguage: VariableDef = {
    defaultValue: 'TypeScript',
    description: 'Primäre Sprache des Projekts',
  };
  const reviewCode: VariableDef = {
    defaultValue: '// Code hier einfügen',
    description: 'Der zu prüfende Codeausschnitt',
  };

  const reviewV1: BlueprintData = {
    title: 'Code-Review',
    category: 'Coding',
    tags: ['Code-Review', 'Qualität'],
    blocks: {
      role: 'Du bist ein erfahrener Softwareentwickler und prüfst Code gründlich.',
      context: 'Ich arbeite an einem {{language}}-Projekt. Der folgende Ausschnitt ist Teil eines Pull Requests.',
      task: 'Prüfe den Codeausschnitt:\n\n```{{language}}\n{{code}}\n```\n\nFinde die wichtigsten Probleme und schlage Verbesserungen vor.',
      constraints:
        '- Bewerte zuerst Korrektheit, dann Wartbarkeit.\n- Nenne maximal fünf Befunde.\n- Bleibe konkret und vermeide Geschmacksfragen.',
      outputFormat: 'Liste die Befunde als Aufzählung mit Schweregrad und Empfehlung.',
    },
    variables: vars({
      language: [reviewLanguage.defaultValue, reviewLanguage.description],
      code: [reviewCode.defaultValue, reviewCode.description],
    }),
  };

  const reviewV2: BlueprintData = {
    title: 'Code-Review mit Architekturblick',
    category: 'Coding',
    tags: ['Code-Review', 'Architektur', 'Qualität'],
    blocks: {
      role: 'Du bist ein Senior Software Architect mit 15 Jahren Erfahrung in verteilten Systemen und einem ausgeprägten Gespür für wartbaren Code.',
      context:
        'Ich arbeite an einem {{language}}-Projekt vom Typ {{project_type}}. Der folgende Ausschnitt ist Teil eines Pull Requests und wird von einem Team aus {{team_size}} Entwicklern weiterentwickelt.',
      task: 'Prüfe den Codeausschnitt gründlich:\n\n```{{language}}\n{{code}}\n```\n\nIdentifiziere die drei wichtigsten Risiken und liefere konkrete Verbesserungsvorschläge.',
      constraints:
        '- Bewerte zuerst Korrektheit, dann Sicherheit, dann Wartbarkeit.\n- Nenne keine Stilfragen, die ein Formatter lösen kann.\n- Begründe jede Empfehlung mit Auswirkung und Aufwand (S/M/L).\n- Wenn Kontext fehlt, stelle maximal zwei Rückfragen.',
      outputFormat: 'Liefere das Ergebnis als Markdown mit Kurzfazit, Befundtabelle und refaktoriertem Code.',
    },
    variables: vars({
      language: [reviewLanguage.defaultValue, reviewLanguage.description],
      project_type: ['SaaS-Backend', 'Kurze Beschreibung der Anwendung'],
      team_size: ['5', 'Anzahl der Entwickler im Team'],
      code: [reviewCode.defaultValue, reviewCode.description],
    }),
  };

  const reviewCurrent: BlueprintData = {
    title: 'Code-Review mit Architekturblick',
    category: 'Coding',
    tags: ['Code-Review', 'Architektur', 'Qualität'],
    blocks: {
      role: 'Du bist ein Senior Software Architect mit 15 Jahren Erfahrung in verteilten Systemen und einem ausgeprägten Gespür für wartbaren Code.',
      context:
        'Ich arbeite an einem {{language}}-Projekt vom Typ {{project_type}}. Der folgende Ausschnitt ist Teil eines Pull Requests und wird von einem Team aus {{team_size}} Entwicklern weiterentwickelt.',
      task: 'Prüfe den Codeausschnitt gründlich:\n\n```{{language}}\n{{code}}\n```\n\nIdentifiziere die drei wichtigsten Risiken und liefere konkrete Verbesserungsvorschläge.',
      constraints:
        '- Bewerte zuerst Korrektheit, dann Sicherheit, dann Wartbarkeit.\n- Nenne keine Stilfragen, die ein Formatter lösen kann.\n- Begründe jede Empfehlung mit Auswirkung und Aufwand (S/M/L).\n- Wenn Kontext fehlt, stelle maximal zwei Rückfragen.\n- Erfinde keine APIs oder Bibliotheksfunktionen.',
      outputFormat:
        'Liefere das Ergebnis als Markdown:\n1. **Kurzfazit** (max. 3 Sätze)\n2. **Befunde** als Tabelle mit Schweregrad, Ort, Problem, Empfehlung\n3. **Refaktorierter Code** für den kritischsten Befund',
    },
    variables: vars({
      language: [reviewLanguage.defaultValue, reviewLanguage.description],
      project_type: ['SaaS-Backend', 'Kurze Beschreibung der Anwendung'],
      team_size: ['5', 'Anzahl der Entwickler im Team'],
      code: [reviewCode.defaultValue, reviewCode.description],
    }),
  };

  const launchCurrent: BlueprintData = {
    title: 'Launch-Story für Produktankündigung',
    category: 'Marketing',
    tags: ['Launch', 'Storytelling', 'Social Media'],
    blocks: {
      role: 'Du bist eine preisgekrönte Copywriterin für Tech-Marken. Du schreibst klar, konkret und ohne Marketingfloskeln.',
      context:
        'Am {{launch_date}} startet {{product}}. Die Zielgruppe sind {{audience}}. Der wichtigste Unterschied zum Wettbewerb: {{advantage}}.',
      task: 'Schreibe eine Launch-Story für {{channel}}. Sie soll mit einer überraschenden Beobachtung beginnen, das Problem der Zielgruppe zuspitzen und {{product}} als natürliche Lösung einführen.',
      constraints:
        '- Maximal {{max_words}} Wörter.\n- Keine Superlative wie „revolutionär“ oder „game-changing“.\n- Keine erfundenen Zahlen oder Kundenstimmen.\n- Ein einziger klarer Call-to-Action am Ende.\n- Ton: {{tone}}.',
      outputFormat:
        'Gib genau drei Varianten aus:\n1. **Headline** (max. 60 Zeichen)\n2. **Story** als zusammenhängender Text\n3. **CTA** (max. 8 Wörter)\nTrenne die Varianten mit einer Leerzeile.',
    },
    variables: vars({
      launch_date: ['14. Mai', 'Datum des Launches'],
      product: ['Nordlicht', 'Name des Produkts'],
      audience: ['selbstständige Designer:innen', 'Wer soll angesprochen werden?'],
      advantage: ['ein aufgeräumter Arbeitsbereich statt zehn offener Tabs', 'Der wichtigste Unterschied zum Wettbewerb'],
      channel: ['LinkedIn', 'Kanal, auf dem der Post erscheint'],
      max_words: ['140', 'Maximale Länge der Story'],
      tone: ['selbstbewusst, warm, konkret', 'Gewünschte Tonalität'],
    }),
  };

  const launchOld: BlueprintData = {
    title: 'Launch-Post für Social Media',
    category: 'Marketing',
    tags: ['Launch', 'Social Media'],
    blocks: {
      role: 'Du bist eine erfahrene Social-Media-Texterin für Tech-Marken.',
      context: 'Am {{launch_date}} startet {{product}}. Die Zielgruppe sind {{audience}}.',
      task: 'Schreibe einen Launch-Post für {{channel}}, der Neugier weckt und {{product}} vorstellt.',
      constraints: '- Maximal {{max_words}} Wörter.\n- Keine Superlative.\n- Ein klarer Call-to-Action am Ende.',
      outputFormat: 'Gib eine Headline und einen Fließtext aus.',
    },
    variables: vars({
      launch_date: ['14. Mai', 'Datum des Launches'],
      product: ['Nordlicht', 'Name des Produkts'],
      audience: ['selbstständige Designer:innen', 'Wer soll angesprochen werden?'],
      channel: ['Instagram', 'Kanal, auf dem der Post erscheint'],
      max_words: ['180', 'Maximale Länge des Posts'],
    }),
  };

  const analysisCurrent: BlueprintData = {
    title: 'Wettbewerbsanalyse in 30 Minuten',
    category: 'Analyse',
    tags: ['Marktanalyse', 'Strategie', 'Entscheidung'],
    blocks: {
      role: 'Du bist Strategieberater für digitale Produkte und denkst in Optionen statt in Prognosen.',
      context:
        'Wir prüfen folgende Entscheidung: {{decision}}. Der relevante Markt ist {{market}}. Bekannte Wettbewerber: {{competitors}}. Unser Planungshorizont: {{time_horizon}}.',
      task: 'Erstelle eine kompakte Wettbewerbsanalyse. Vergleiche die genannten Anbieter nach Positionierung, Zielgruppe, Preislogik und erkennbaren Stärken. Leite danach drei strategische Optionen für unsere Entscheidung ab.',
      constraints:
        '- Nutze nur Informationen, die du sicher weißt. Markiere Annahmen ausdrücklich als [Annahme].\n- Keine erfundenen Marktzahlen.\n- Bewerte jede Option nach Aufwand (S/M/L) und erwartetem Effekt.\n- Empfehle eine Option und nenne das wichtigste Gegenargument.',
      outputFormat:
        'Markdown mit drei Teilen:\n1. **Vergleichstabelle** (Anbieter × Kriterien)\n2. **Drei Optionen** (je max. 4 Sätze)\n3. **Empfehlung** inkl. Gegenargument und nächstem Prüfschritt',
    },
    variables: vars({
      market: ['B2B-Zeiterfassung für Handwerksbetriebe', 'Markt oder Segment, das du betrachtest'],
      competitors: ['Clockify, Toggl Track, Timeular', 'Wettbewerber, die du bereits kennst'],
      decision: ['ob wir eine einfache Zeiterfassung als Modul anbieten', 'Welche Entscheidung soll die Analyse stützen?'],
      time_horizon: ['12 Monate', 'Zeitraum, den du planst'],
    }),
  };

  const analysisOld: BlueprintData = {
    title: 'Wettbewerbsanalyse in 30 Minuten',
    category: 'Analyse',
    tags: ['Marktanalyse', 'Strategie'],
    blocks: {
      role: 'Du bist Strategieberater für digitale Produkte.',
      context:
        'Wir prüfen folgende Entscheidung: {{decision}}. Der relevante Markt ist {{market}}. Bekannte Wettbewerber: {{competitors}}.',
      task: 'Erstelle eine kompakte Wettbewerbsanalyse. Vergleiche die genannten Anbieter nach Positionierung, Zielgruppe und Stärken. Leite zwei strategische Optionen ab.',
      constraints:
        '- Keine erfundenen Marktzahlen.\n- Bewerte jede Option nach Aufwand (S/M/L) und erwartetem Effekt.\n- Nenne eine Empfehlung.',
      outputFormat: 'Markdown mit Vergleichstabelle, zwei Optionen und einer Empfehlung.',
    },
    variables: vars({
      market: ['B2B-Zeiterfassung für Handwerksbetriebe', 'Markt oder Segment, das du betrachtest'],
      competitors: ['Clockify, Toggl Track, Timeular', 'Wettbewerber, die du bereits kennst'],
      decision: ['ob wir eine einfache Zeiterfassung als Modul anbieten', 'Welche Entscheidung soll die Analyse stützen?'],
    }),
  };

  return [
    {
      id: 'demo-code-review',
      createdAt: daysAgo(12),
      updatedAt: daysAgo(1, 3),
      data: cloneBlueprintData(reviewCurrent),
      versions: [
        { id: 'demo-rev-review-1', createdAt: daysAgo(12), data: cloneBlueprintData(reviewV1) },
        { id: 'demo-rev-review-2', createdAt: daysAgo(5, 2), data: cloneBlueprintData(reviewV2) },
        { id: 'demo-rev-review-3', createdAt: daysAgo(1, 3), data: cloneBlueprintData(reviewCurrent) },
      ],
    },
    {
      id: 'demo-launch-story',
      createdAt: daysAgo(8),
      updatedAt: daysAgo(3, 5),
      data: cloneBlueprintData(launchCurrent),
      versions: [
        { id: 'demo-rev-launch-1', createdAt: daysAgo(8), data: cloneBlueprintData(launchOld) },
        { id: 'demo-rev-launch-2', createdAt: daysAgo(3, 5), data: cloneBlueprintData(launchCurrent) },
      ],
    },
    {
      id: 'demo-market-analysis',
      createdAt: daysAgo(10),
      updatedAt: daysAgo(4, 1),
      data: cloneBlueprintData(analysisCurrent),
      versions: [
        { id: 'demo-rev-analysis-1', createdAt: daysAgo(10), data: cloneBlueprintData(analysisOld) },
        { id: 'demo-rev-analysis-2', createdAt: daysAgo(4, 1), data: cloneBlueprintData(analysisCurrent) },
      ],
    },
  ];
}

function writeRecords(records: DemoRecord[]): void {
  try {
    localStorage.setItem(DEMO_KEY, JSON.stringify(records));
  } catch {
    throw new BackendError(
      'Der lokale Browser-Speicher ist nicht verfügbar oder voll. Prüfe die Website-Einstellungen deines Browsers.',
    );
  }
}

function normalizeRecord(input: unknown): DemoRecord | null {
  if (!input || typeof input !== 'object') return null;
  const raw = input as Record<string, unknown>;
  if (typeof raw.id !== 'string') return null;
  const data = sanitizeBlueprint(raw.data);
  if (!data) return null;
  const createdAt = typeof raw.createdAt === 'string' ? raw.createdAt : new Date().toISOString();
  const updatedAt = typeof raw.updatedAt === 'string' ? raw.updatedAt : createdAt;
  const versions: DemoVersion[] = [];
  if (Array.isArray(raw.versions)) {
    for (const item of raw.versions) {
      if (!item || typeof item !== 'object') continue;
      const version = item as Record<string, unknown>;
      const versionData = sanitizeBlueprint(version.data);
      if (!versionData) continue;
      versions.push({
        id: typeof version.id === 'string' ? version.id : uid('v'),
        createdAt: typeof version.createdAt === 'string' ? version.createdAt : createdAt,
        data: versionData,
      });
    }
  }
  if (versions.length === 0) {
    versions.push({ id: uid('v'), createdAt: updatedAt, data });
  }
  const latest = versions[versions.length - 1].data;
  if (JSON.stringify(latest) !== JSON.stringify(data)) {
    versions.push({ id: uid('v'), createdAt: updatedAt, data });
  }
  return { id: raw.id, createdAt, updatedAt, data, versions };
}

function readRecords(): DemoRecord[] {
  let raw: string | null;
  try {
    raw = localStorage.getItem(DEMO_KEY);
  } catch {
    throw new BackendError(
      'Der lokale Browser-Speicher ist nicht verfügbar. Erlaube die Speicherung für diese Seite oder nutze den GitHub-Modus.',
    );
  }
  if (raw === null) {
    const seeded = createDemoSeed();
    try {
      writeRecords(seeded);
    } catch {
      // Reading can still work without persistence; saving will report the error.
    }
    return seeded;
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) throw new Error('Ungültiges Format');
    return parsed
      .map(normalizeRecord)
      .filter((record): record is DemoRecord => record !== null);
  } catch {
    const seeded = createDemoSeed();
    try {
      writeRecords(seeded);
    } catch {
      // Ignore write errors here; the next save reports them.
    }
    return seeded;
  }
}

function toBlueprint(record: DemoRecord): Blueprint {
  return {
    id: record.id,
    data: cloneBlueprintData(record.data),
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
    revisionCount: record.versions.length,
    ownerLogin: 'demo',
  };
}

function toEntry(version: DemoVersion, isCurrent: boolean): HistoryEntry {
  return {
    id: version.id,
    committedAt: version.createdAt,
    authorName: 'Demo-Studio',
    isCurrent,
  };
}

function applySave(input: SaveBlueprintInput): Blueprint {
  const records = readRecords();
  const clean = sanitizeBlueprint(input.data);
  if (!clean) throw new BackendError('Die Blueprint-Daten sind unvollständig.');
  const now = new Date().toISOString();

  if (input.id) {
    const index = records.findIndex((record) => record.id === input.id);
    if (index === -1) {
      throw new BackendError('Dieser Blueprint existiert nicht mehr. Lade die Bibliothek neu.', 404);
    }
    const existing = records[index];
    if (JSON.stringify(existing.data) === JSON.stringify(clean)) {
      return toBlueprint(existing);
    }
    const updated: DemoRecord = {
      ...existing,
      updatedAt: now,
      data: clean,
      versions: [
        ...existing.versions,
        { id: uid('v'), createdAt: now, data: cloneBlueprintData(clean) },
      ],
    };
    records[index] = updated;
    writeRecords(records);
    return toBlueprint(updated);
  }

  const record: DemoRecord = {
    id: uid('demo'),
    createdAt: now,
    updatedAt: now,
    data: clean,
    versions: [{ id: uid('v'), createdAt: now, data: cloneBlueprintData(clean) }],
  };
  records.unshift(record);
  writeRecords(records);
  return toBlueprint(record);
}

export function createDemoBackend(): PromptBackend {
  return {
    mode: 'demo',

    async list() {
      const records = readRecords();
      const blueprints = records
        .map(toBlueprint)
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      return { blueprints, problems: [] };
    },

    async save(input) {
      return applySave(input);
    },

    async remove(id) {
      const records = readRecords();
      const next = records.filter((record) => record.id !== id);
      if (next.length === records.length) {
        throw new BackendError('Dieser Blueprint existiert nicht mehr.', 404);
      }
      writeRecords(next);
    },

    async listHistory(id) {
      const record = readRecords().find((item) => item.id === id);
      if (!record) throw new BackendError('Dieser Blueprint existiert nicht mehr.', 404);
      return [...record.versions]
        .reverse()
        .map((version, index) => toEntry(version, index === 0));
    },

    async getRevision(id, revisionId): Promise<RevisionContent> {
      const record = readRecords().find((item) => item.id === id);
      if (!record) throw new BackendError('Dieser Blueprint existiert nicht mehr.', 404);
      const index = record.versions.findIndex((version) => version.id === revisionId);
      if (index === -1) throw new BackendError('Diese Version wurde nicht gefunden.', 404);
      const version = record.versions[index];
      return {
        entry: toEntry(version, index === record.versions.length - 1),
        data: cloneBlueprintData(version.data),
      };
    },

    async restore(id, revisionId): Promise<RestoreResult> {
      const records = readRecords();
      const record = records.find((item) => item.id === id);
      if (!record) throw new BackendError('Dieser Blueprint existiert nicht mehr.', 404);
      const version = record.versions.find((item) => item.id === revisionId);
      if (!version) throw new BackendError('Diese Version wurde nicht gefunden.', 404);
      if (version.id === record.versions[record.versions.length - 1].id) {
        return { blueprint: toBlueprint(record), data: cloneBlueprintData(record.data) };
      }
      const blueprint = applySave({ id, data: cloneBlueprintData(version.data) });
      return { blueprint, data: cloneBlueprintData(blueprint.data) };
    },
  };
}
