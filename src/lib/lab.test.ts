import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { BlueprintData, LabRun, LabScores } from '../types';
import {
  LAB_STORAGE_KEY,
  aggregateRuns,
  applyCaseDraft,
  buildRunMarkdown,
  collectCaseVariables,
  compileLabPrompt,
  createLabCase,
  createLabRun,
  createVariantB,
  deleteLabRecord,
  emptyLabRecord,
  emptyLabRunDraft,
  emptyScores,
  getWinner,
  isCriterionScore,
  isRunReady,
  isScoresComplete,
  isVariantBModified,
  loadLabRecord,
  missingRunParts,
  normalizeCaseName,
  readLabStore,
  saveLabRecord,
  scoreTotal,
  unfilledPlaceholders,
  updateVariantBBlock,
  valuesForVariables,
} from './lab';

function createMemoryStorage(): Storage {
  const data = new Map<string, string>();
  return {
    get length() {
      return data.size;
    },
    clear() {
      data.clear();
    },
    getItem(key: string) {
      return data.has(key) ? (data.get(key) ?? null) : null;
    },
    key(index: number) {
      return Array.from(data.keys())[index] ?? null;
    },
    removeItem(key: string) {
      data.delete(key);
    },
    setItem(key: string, value: string) {
      data.set(key, String(value));
    },
  };
}

const dataA: BlueprintData = {
  title: 'Angebot prüfen',
  category: 'Vertrieb',
  tags: ['Angebot'],
  blocks: {
    role: 'Du bist Vertriebstrainerin.',
    context: 'Kunde: {{kunde}}',
    task: 'Prüfe {{angebot}} für {{kunde}}.',
    constraints: '- Maximal fünf Punkte.',
    outputFormat: 'Tabelle',
  },
  variables: {
    kunde: { defaultValue: 'Muster GmbH', description: 'Name des Kunden' },
    angebot: { defaultValue: 'Basis', description: 'Das Angebot' },
  },
};

const dataB: BlueprintData = {
  ...dataA,
  blocks: {
    ...dataA.blocks,
    task: 'Prüfe {{angebot}} für {{kunde}} im Ton {{ton}} und liefere drei Punkte.',
  },
  variables: {
    ...dataA.variables,
    ton: { defaultValue: 'sachlich', description: 'Gewünschter Ton' },
  },
};

const scoresA: LabScores = { task: 4, rules: 4, clarity: 5 };
const scoresB: LabScores = { task: 5, rules: 4, clarity: 5 };
const tieScores: LabScores = { task: 5, rules: 4, clarity: 4 };

function makeRun(
  overrides: Partial<Parameters<typeof createLabRun>[0]> = {},
  now = '2026-02-01T10:00:00.000Z',
): LabRun {
  return createLabRun(
    {
      blueprintId: 'bp-1',
      testCase: { id: 'case-1', name: 'Standardfall', values: { kunde: 'Kunde Y' } },
      variantBLabel: 'Kopie des aktuellen Blueprints',
      promptA: 'Prompt A',
      promptB: 'Prompt B',
      outputA: 'Antwort A',
      outputB: 'Antwort B',
      scoresA,
      scoresB,
      note: '',
      ...overrides,
    },
    now,
  );
}

describe('Bewertung und Sieger', () => {
  it('startet mit leeren Scores und prüft gültige Werte', () => {
    expect(emptyScores()).toEqual({ task: 0, rules: 0, clarity: 0 });
    expect(isCriterionScore(1)).toBe(true);
    expect(isCriterionScore(5)).toBe(true);
    expect(isCriterionScore(0)).toBe(false);
    expect(isCriterionScore(6)).toBe(false);
    expect(isCriterionScore(2.5)).toBe(false);
    expect(isCriterionScore('4')).toBe(false);
    expect(isScoresComplete(emptyScores())).toBe(false);
    expect(isScoresComplete(scoresA)).toBe(true);
    expect(scoreTotal(scoresA)).toBe(13);
    expect(scoreTotal({ task: 4, rules: 0, clarity: 5 })).toBe(9);
  });

  it('ermittelt Sieger, Gleichstand und offene Bewertungen', () => {
    expect(getWinner(scoresA, scoresA)).toBe('tie');
    expect(getWinner(scoresA, scoresB)).toBe('B');
    expect(getWinner(scoresB, scoresA)).toBe('A');
    expect(getWinner({ ...scoresA, clarity: 0 }, scoresB)).toBeNull();
    expect(getWinner(scoresA, emptyScores())).toBeNull();
  });

  it('listet fehlende Teile für einen Lauf in fester Reihenfolge', () => {
    const draft = emptyLabRunDraft();
    expect(missingRunParts(draft)).toEqual([
      'Antwort für A',
      'Bewertung für A',
      'Antwort für B',
      'Bewertung für B',
    ]);
    expect(isRunReady(draft)).toBe(false);

    draft.outputA = 'Antwort A';
    expect(missingRunParts(draft)).toEqual(['Bewertung für A', 'Antwort für B', 'Bewertung für B']);
    draft.scoresA = { ...scoresA };
    draft.outputB = '  \n ';
    expect(missingRunParts(draft)).toEqual(['Antwort für B', 'Bewertung für B']);
    draft.outputB = 'Antwort B';
    draft.scoresB = { task: 5, rules: 5, clarity: 0 };
    expect(missingRunParts(draft)).toEqual(['Bewertung für B']);
    draft.scoresB = { ...scoresB };
    expect(missingRunParts(draft)).toEqual([]);
    expect(isRunReady(draft)).toBe(true);
  });
});

describe('Testfälle und Varianten', () => {
  it('füllt Werte für aktuelle und zusätzliche Variablen aus Variante B', () => {
    const variables = collectCaseVariables(dataA, dataB);
    expect(variables.map(([name]) => name)).toEqual(['kunde', 'angebot', 'ton']);

    expect(valuesForVariables(variables, { kunde: 'Kunde Y', angebot: 'Angebot X' })).toEqual({
      kunde: 'Kunde Y',
      angebot: 'Angebot X',
      ton: 'sachlich',
    });
    // An explicitly empty value is kept and is not replaced by the default.
    expect(
      valuesForVariables(variables, { kunde: '', angebot: 'Angebot X', ton: 'locker' }),
    ).toEqual({ kunde: '', angebot: 'Angebot X', ton: 'locker' });
    expect(valuesForVariables(variables)).toEqual({
      kunde: 'Muster GmbH',
      angebot: 'Basis',
      ton: 'sachlich',
    });
  });

  it('normalisiert Testfallnamen', () => {
    expect(normalizeCaseName('  Mein   Fall  ')).toBe('Mein Fall');
    expect(normalizeCaseName('   ')).toBe('Unbenannter Testfall');
    expect(normalizeCaseName('x'.repeat(120))).toHaveLength(80);
  });

  it('legt einen Testfall mit Defaults und festen Zeitstempeln an', () => {
    const variables = collectCaseVariables(dataA, dataB);
    const testCase = createLabCase(
      '  Standard   Fall ',
      variables,
      { kunde: 'Kunde Y' },
      '2026-01-01T00:00:00.000Z',
    );
    expect(testCase.id).toMatch(/^case-/);
    expect(testCase.name).toBe('Standard Fall');
    expect(testCase.values).toEqual({
      kunde: 'Kunde Y',
      angebot: 'Basis',
      ton: 'sachlich',
    });
    expect(testCase.createdAt).toBe('2026-01-01T00:00:00.000Z');
    expect(testCase.updatedAt).toBe('2026-01-01T00:00:00.000Z');
  });

  it('aktualisiert einen bestehenden Testfall, ohne ID und Erstellzeit zu ändern', () => {
    const variables = collectCaseVariables(dataA, dataB);
    const existing = createLabCase('Alt', variables, {}, '2026-01-01T00:00:00.000Z');
    const updated = applyCaseDraft(
      existing,
      { name: ' Neu ', values: { kunde: 'Kunde Z' } },
      variables,
      '2026-01-05T00:00:00.000Z',
    );
    expect(updated.id).toBe(existing.id);
    expect(updated.createdAt).toBe(existing.createdAt);
    expect(updated.updatedAt).toBe('2026-01-05T00:00:00.000Z');
    expect(updated.name).toBe('Neu');
    expect(updated.values).toEqual({ kunde: 'Kunde Z', angebot: 'Basis', ton: 'sachlich' });
  });

  it('kompiliert Prompts mit den Werten des Testfalls und warnt vor Platzhaltern', () => {
    const testCase = createLabCase(
      'Fall',
      collectCaseVariables(dataA, dataB),
      { kunde: 'Kunde Y', angebot: 'Angebot X' },
      '2026-01-01T00:00:00.000Z',
    );
    expect(compileLabPrompt(dataA, testCase)).toBe(
      '## Rolle\n\nDu bist Vertriebstrainerin.\n\n## Kontext\n\nKunde: Kunde Y\n\n## Aufgabe\n\nPrüfe Angebot X für Kunde Y.\n\n## Regeln & Einschränkungen\n\n- Maximal fünf Punkte.\n\n## Ausgabeformat\n\nTabelle',
    );
    // Variante B uses its own variable "ton" when the test case does not define it yet.
    const promptB = compileLabPrompt(dataB, testCase, dataA);
    expect(promptB).toContain('Prüfe Angebot X für Kunde Y im Ton sachlich');
    expect(unfilledPlaceholders(promptB)).toEqual([]);

    const partial = { ...testCase, values: { kunde: '', angebot: 'Angebot X' } };
    expect(unfilledPlaceholders(compileLabPrompt(dataA, partial))).toEqual(['kunde']);
    expect(compileLabPrompt(dataA, null)).toBe('');
  });

  it('erstellt Variante B als tiefe Kopie und erkennt Änderungen', () => {
    const variant = createVariantB(dataB, {
      basisLabel: 'Version vom 1. Januar',
      sourceRevisionId: 'v1',
      now: '2026-01-01T00:00:00.000Z',
    });
    expect(variant.basisLabel).toBe('Version vom 1. Januar');
    expect(variant.sourceRevisionId).toBe('v1');
    expect(variant.data).toEqual(dataB);
    expect(isVariantBModified(variant, dataA)).toBe(true);
    expect(isVariantBModified(createVariantB(dataA), dataA)).toBe(false);

    const edited = updateVariantBBlock(variant, 'task', 'Neue Aufgabe', '2026-01-02T00:00:00.000Z');
    expect(edited.data.blocks.task).toBe('Neue Aufgabe');
    expect(edited.updatedAt).toBe('2026-01-02T00:00:00.000Z');
    expect(edited.basisLabel).toBe('Version vom 1. Januar');
    expect(variant.data.blocks.task).toBe(dataB.blocks.task);
    expect(dataB.blocks.task).toBe('Prüfe {{angebot}} für {{kunde}} im Ton {{ton}} und liefere drei Punkte.');
    expect(edited.data).not.toBe(variant.data);
    expect(edited.data.blocks).not.toBe(variant.data.blocks);
    // "angebot" and "ton" are no longer used and are dropped; "kunde" stays.
    expect(edited.data.variables).toEqual({ kunde: dataA.variables.kunde });
    expect(edited.data.variables).not.toBe(variant.data.variables);

    const withNewVariable = updateVariantBBlock(
      variant,
      'task',
      'Prüfe {{angebot}} für {{kunde}} im Ton {{neu}}. Ton: {{ton}}',
    );
    expect(withNewVariable.data.variables).toEqual({
      ...dataA.variables,
      neu: { defaultValue: '', description: '' },
      ton: { defaultValue: 'sachlich', description: 'Gewünschter Ton' },
    });
    const variables = collectCaseVariables(dataA, withNewVariable.data);
    expect(variables.map(([name]) => name)).toEqual(['kunde', 'angebot', 'neu', 'ton']);
    expect(valuesForVariables(variables, { kunde: 'Kunde Y' }).neu).toBe('');
    expect(valuesForVariables(variables, { kunde: 'Kunde Y' }).ton).toBe('sachlich');
  });
});

describe('Läufe erstellen und auswerten', () => {
  it('erstellt einen Lauf mit Momentaufnahme, Punkten und Sieger', () => {
    const run = makeRun({
      outputA: '  Antwort A  ',
      outputB: 'Antwort B\n',
      note: '  B ist knapper.  ',
    });
    expect(run.id).toMatch(/^run-/);
    expect(run.blueprintId).toBe('bp-1');
    expect(run.testCaseId).toBe('case-1');
    expect(run.testCaseName).toBe('Standardfall');
    expect(run.testCaseValues).toEqual({ kunde: 'Kunde Y' });
    expect(run.outputA).toBe('Antwort A');
    expect(run.outputB).toBe('Antwort B');
    expect(run.note).toBe('B ist knapper.');
    expect(run.totalA).toBe(13);
    expect(run.totalB).toBe(14);
    expect(run.winner).toBe('B');
    expect(run.createdAt).toBe('2026-02-01T10:00:00.000Z');
    expect(run.promptA).toBe('Prompt A');
    expect(run.variantBLabel).toBe('Kopie des aktuellen Blueprints');
  });

  it('übernimmt Scores als Kopie und erkennt Gleichstand', () => {
    const mutable = { ...scoresA };
    const run = makeRun({ scoresA: mutable, scoresB: tieScores });
    mutable.task = 1;
    expect(run.scoresA.task).toBe(4);
    expect(run.winner).toBe('tie');
    expect(run.totalA).toBe(13);
    expect(run.totalB).toBe(13);
  });

  it('verweigert unvollständige oder leere Läufe', () => {
    expect(() => makeRun({ promptB: '   ' })).toThrow(/Beide Varianten brauchen einen Prompt/);
    expect(() => makeRun({ outputB: '   ' })).toThrow(/beide Antworten und alle Bewertungen/);
    expect(() => makeRun({ scoresA: { task: 5, rules: 0, clarity: 5 } })).toThrow(
      /beide Antworten und alle Bewertungen/,
    );
  });

  it('wertet mehrere Läufe aus und benennt den Stand', () => {
    const empty = aggregateRuns([]);
    expect(empty).toMatchObject({
      total: 0,
      winsA: 0,
      winsB: 0,
      ties: 0,
      averageA: 0,
      averageB: 0,
      leader: null,
      leaderText: 'Noch keine Läufe gespeichert.',
    });

    const runs: LabRun[] = [
      makeRun({ scoresA: { task: 4, rules: 4, clarity: 4 }, scoresB: { task: 5, rules: 4, clarity: 4 } }),
      makeRun({ scoresA: { task: 4, rules: 4, clarity: 4 }, scoresB: { task: 4, rules: 4, clarity: 5 } }),
      makeRun({ scoresA: { task: 5, rules: 5, clarity: 5 }, scoresB: { task: 4, rules: 4, clarity: 4 } }),
      makeRun({ scoresA: { task: 4, rules: 4, clarity: 5 }, scoresB: { task: 5, rules: 4, clarity: 4 } }),
    ];
    const aggregate = aggregateRuns(runs);
    expect(aggregate).toMatchObject({
      total: 4,
      winsA: 1,
      winsB: 2,
      ties: 1,
      averageA: 13,
      averageB: 12.8,
      leader: 'B',
      leaderText: 'B liegt vorn: 2 von 4 Läufen gewonnen.',
    });
  });

  it('formuliert Gleichstand und Unentschieden korrekt', () => {
    const tie = makeRun({ scoresA: tieScores, scoresB: tieScores });
    expect(aggregateRuns([tie]).leaderText).toBe('Der einzige Lauf endete unentschieden.');
    expect(aggregateRuns([tie, tie])).toMatchObject({
      leader: 'tie',
      leaderText: 'Alle 2 Läufe endeten unentschieden.',
    });

    const winA = makeRun({ scoresA: scoresB, scoresB: scoresA });
    const winB = makeRun({ scoresA, scoresB });
    expect(aggregateRuns([winA, tie, winB])).toMatchObject({
      winsA: 1,
      winsB: 1,
      ties: 1,
      leader: 'tie',
      leaderText: 'A und B gleichauf: je 1 Sieg, 1× unentschieden.',
    });
    expect(aggregateRuns([winA, winB])).toMatchObject({
      leader: 'tie',
      leaderText: 'A und B gleichauf: je 1 Sieg.',
    });
    expect(aggregateRuns([winB]).leaderText).toBe('B liegt vorn: 1 von 1 Lauf gewonnen.');
  });

  it('erstellt einen vollständigen Markdown-Bericht mit sicheren Codezäunen', () => {
    const run = makeRun({
      promptA: '## Rolle\n\nNutze ```code```.',
      outputA: 'Antwort mit ```` vier Backticks',
      note: 'B ist knapper.',
    });
    const markdown = buildRunMarkdown(run, 'Angebot prüfen');
    expect(markdown).toContain('# Prompt-Labor: Standardfall');
    expect(markdown).toContain('- **Blueprint:** Angebot prüfen');
    expect(markdown).toContain('- **Variante B:** Kopie des aktuellen Blueprints');
    expect(markdown).toContain('- **Ergebnis:** Variante B gewinnt (13:14 Punkte)');
    expect(markdown).toContain('| Aufgabe erfüllt | 4/5 | 5/5 |');
    expect(markdown).toContain('| Vorgaben eingehalten | 4/5 | 4/5 |');
    expect(markdown).toContain('| Klar und nutzbar | 5/5 | 5/5 |');
    expect(markdown).toContain('| **Gesamt** | **13/15** | **14/15** |');
    expect(markdown).toContain('- **kunde:** Kunde Y');
    expect(markdown).toContain('## Prompt A\n\n````text\n## Rolle\n\nNutze ```code```.\n````');
    expect(markdown).toContain(
      '## Antwort A\n\n`````text\nAntwort mit ```` vier Backticks\n`````',
    );
    expect(markdown).toContain('## Prompt B\n\n```text\nPrompt B\n```');
    expect(markdown).toContain('## Antwort B\n\n```text\nAntwort B\n```');
    expect(markdown).toContain('## Notiz\n\nB ist knapper.');
  });

  it('beschreibt Tests ohne Variablen im Bericht', () => {
    const markdown = buildRunMarkdown(
      makeRun({ testCase: { id: 'case-2', name: 'Ohne Eingaben', values: {} }, note: '' }),
      'Ohne Variablen',
    );
    expect(markdown).toContain('Dieser Testfall nutzt keine Variablen.');
    expect(markdown).toContain('## Notiz\n\nKeine Notiz.');
  });
});

describe('Lokaler Labor-Speicher', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', createMemoryStorage());
  });

  it('liefert für unbekannte Blueprints einen leeren Datensatz', () => {
    expect(loadLabRecord('fehlt')).toEqual(emptyLabRecord());
    expect(readLabStore()).toEqual({});
  });

  it('speichert Testfälle, Variante B und Läufe und lädt sie wieder', () => {
    const testCase = createLabCase(
      'Standardfall',
      collectCaseVariables(dataA, dataB),
      { kunde: 'Kunde Y' },
      '2026-01-01T00:00:00.000Z',
    );
    const variantB = createVariantB(dataB, {
      basisLabel: 'Version vom 1. Januar',
      sourceRevisionId: 'v1',
      now: '2026-01-02T00:00:00.000Z',
    });
    const run = makeRun({ testCase: { id: testCase.id, name: testCase.name, values: testCase.values } });
    const record = { testCases: [testCase], variantB, runs: [run] };

    saveLabRecord('bp-1', record);
    expect(loadLabRecord('bp-1')).toEqual(record);
    expect(loadLabRecord('bp-2')).toEqual(emptyLabRecord());
    expect(JSON.parse(localStorage.getItem(LAB_STORAGE_KEY) ?? '{}')).toHaveProperty('bp-1');
  });

  it('löscht Datensätze und lässt andere Blueprints unberührt', () => {
    saveLabRecord('bp-1', { ...emptyLabRecord(), runs: [makeRun()] });
    saveLabRecord('bp-2', emptyLabRecord());
    deleteLabRecord('bp-1');
    expect(readLabStore()).toHaveProperty('bp-2');
    expect(readLabStore()).not.toHaveProperty('bp-1');
    deleteLabRecord('gibt-es-nicht');
    expect(readLabStore()).toHaveProperty('bp-2');
  });

  it('bereinigt beschädigte Daten beim Lesen', () => {
    const validRun = makeRun();
    const raw = {
      'bp-1': {
        testCases: [
          { id: 'c1', name: '  Fall   eins ', values: { kunde: 'Kunde Y', kaputt: 5 } },
          { id: '' },
          'kaputt',
        ],
        variantB: {
          data: dataB,
          basisLabel: '  Frühere Version  ',
          sourceRevisionId: 7,
          updatedAt: '2026-01-01T00:00:00.000Z',
        },
        runs: [
          { ...validRun, totalA: 999, winner: 'A' },
          { ...validRun, id: 'bad-scores', scoresA: { task: 0, rules: 0, clarity: 0 } },
          { ...validRun, id: 'bad-output', outputA: '   ' },
          { ...validRun, id: 'bad-prompt', promptB: '' },
        ],
      },
      'bp-2': 'kein objekt',
    };
    localStorage.setItem(LAB_STORAGE_KEY, JSON.stringify(raw));

    const store = readLabStore();
    expect(Object.keys(store)).toEqual(['bp-1']);
    const record = store['bp-1'];
    expect(record.testCases).toHaveLength(1);
    expect(record.testCases[0]).toMatchObject({
      id: 'c1',
      name: 'Fall eins',
      values: { kunde: 'Kunde Y' },
    });
    expect(record.variantB).toMatchObject({
      basisLabel: 'Frühere Version',
      updatedAt: '2026-01-01T00:00:00.000Z',
    });
    expect(record.variantB?.sourceRevisionId).toBeUndefined();
    expect(record.runs).toHaveLength(1);
    expect(record.runs[0]).toMatchObject({
      id: validRun.id,
      totalA: 13,
      totalB: 14,
      winner: 'B',
    });
  });

  it('toleriert ungültiges JSON und setzt dann leer zurück', () => {
    localStorage.setItem(LAB_STORAGE_KEY, '{ kaputt');
    expect(readLabStore()).toEqual({});
    expect(loadLabRecord('bp-1')).toEqual(emptyLabRecord());

    localStorage.setItem(LAB_STORAGE_KEY, JSON.stringify([1, 2, 3]));
    expect(readLabStore()).toEqual({});
  });

  it('meldet einen vollen oder gesperrten Speicher verständlich', () => {
    const storage = createMemoryStorage();
    vi.stubGlobal('localStorage', storage);
    vi.spyOn(storage, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError');
    });
    expect(() => saveLabRecord('bp-1', emptyLabRecord())).toThrow(
      /lokale Speicher ist voll oder nicht verfügbar/,
    );
  });
});
