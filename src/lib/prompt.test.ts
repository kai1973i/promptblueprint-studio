import { describe, expect, it } from 'vitest';
import type { BlueprintData } from '../types';
import {
  compilePrompt,
  extractVariables,
  extractVariablesFromText,
  fillBlocks,
  getQualityChecks,
  isVariableName,
  normalizeVariableName,
  sanitizeBlueprint,
  syncVariables,
  tokenizeTemplate,
} from './prompt';

const complete: BlueprintData = {
  title: 'Angebot prüfen',
  category: 'Vertrieb',
  tags: ['Angebot'],
  blocks: {
    role: 'Du bist Vertriebstrainerin.',
    context: 'Kunde: {{kunde}}',
    task: 'Prüfe {{angebot}} für {{kunde}}.',
    constraints: '- Maximal fünf Punkte.',
    outputFormat: 'Tabelle mit Priorität.',
  },
  variables: {
    kunde: { defaultValue: 'Muster GmbH', description: 'Name des Kunden' },
    angebot: { defaultValue: 'Angebot A', description: 'Das zu prüfende Angebot' },
  },
};

describe('Variablen erkennen', () => {
  it('findet Variablen in Reihenfolge und ohne Duplikate', () => {
    expect(extractVariablesFromText('{{ a }} {{b}} {{a}} {{ungültig!}} {{1x}}')).toEqual([
      'a',
      'b',
    ]);
  });

  it('unterstützt Umlaute in Variablennamen', () => {
    expect(extractVariablesFromText('Größe: {{größe}}, Preis: {{preis_netto}}')).toEqual([
      'größe',
      'preis_netto',
    ]);
  });

  it('liefert Variablen blockübergreifend in der Reihenfolge des ersten Auftretens', () => {
    expect(
      extractVariables({
        role: 'Rolle {{r}}',
        context: 'Kontext {{c}}',
        task: 'Aufgabe {{t}} und {{r}}',
        constraints: 'Regel {{g}}',
        outputFormat: 'Format {{o}}',
      }),
    ).toEqual(['r', 'c', 't', 'g', 'o']);
  });

  it('prüft und normalisiert Variablennamen', () => {
    expect(isVariableName('zielgruppe')).toBe(true);
    expect(isVariableName('größe_2')).toBe(true);
    expect(isVariableName('{{zielgruppe}}')).toBe(false);
    expect(isVariableName('1abc')).toBe(false);
    expect(isVariableName('mit leerzeichen')).toBe(false);
    expect(normalizeVariableName('{{ Ziel Gruppe! }}')).toBe('Ziel_Gruppe');
    expect(normalizeVariableName('  zielgruppe  ')).toBe('zielgruppe');
  });
});

describe('Blueprint-Daten bereinigen', () => {
  it('lehnt unbrauchbare Strukturen ab', () => {
    expect(sanitizeBlueprint(null)).toBeNull();
    expect(sanitizeBlueprint([])).toBeNull();
    expect(sanitizeBlueprint('Text')).toBeNull();
    expect(sanitizeBlueprint({ title: 'Ohne Bausteine' })).toBeNull();
    expect(sanitizeBlueprint({ blocks: [] })).toBeNull();
  });

  it('bereinigt Felder, Tags und Variablen', () => {
    const result = sanitizeBlueprint(
      {
        title: '  Titel  ',
        category: '   ',
        tags: [' a ', 'a', 5, '', 'b'],
        blocks: {
          role: 42,
          context: 'Text {{eins}}',
          task: 'Mehr {{zwei}} und {{eins}}',
          constraints: null,
        },
        variables: {
          eins: { defaultValue: 'EINS', description: 'Erste' },
          zwei: 'kein Objekt',
          extra: { defaultValue: 'X', description: 'Unbenutzt' },
        },
      },
      'Fallback',
    );
    expect(result).toEqual({
      title: 'Titel',
      category: 'Allgemein',
      tags: ['a', 'b'],
      blocks: {
        role: '',
        context: 'Text {{eins}}',
        task: 'Mehr {{zwei}} und {{eins}}',
        constraints: '',
        outputFormat: '',
      },
      variables: {
        eins: { defaultValue: 'EINS', description: 'Erste' },
        zwei: { defaultValue: '', description: '' },
      },
    });
  });

  it('nutzt Fallback-Titel und Standardwerte', () => {
    expect(sanitizeBlueprint({ blocks: { task: 'x' } })?.title).toBe('Ohne Titel');
    expect(sanitizeBlueprint({ blocks: { task: 'x' } }, 'Importierter Blueprint')?.title).toBe(
      'Importierter Blueprint',
    );
    expect(sanitizeBlueprint({ blocks: { task: 'x' } })?.category).toBe('Allgemein');
  });

  it('synchronisiert Variablen mit dem aktuellen Bausteintext', () => {
    const synced = syncVariables(
      {
        role: '{{neu}}',
        context: '{{kunde}}',
        task: '{{neu}} und {{kunde}}',
        constraints: '',
        outputFormat: '',
      },
      {
        kunde: { defaultValue: 'Muster GmbH', description: 'Name des Kunden' },
        alt: { defaultValue: 'X', description: 'Fliegt raus' },
      },
    );
    expect(synced).toEqual({
      neu: { defaultValue: '', description: '' },
      kunde: { defaultValue: 'Muster GmbH', description: 'Name des Kunden' },
    });
  });
});

describe('Prompt zusammensetzen', () => {
  it('setzt Werte ein und lässt leere Variablen sichtbar', () => {
    const blocks = {
      role: '',
      context: 'Hallo {{name}}.',
      task: 'Nutze {{wert}} und {{offen}} und {{wert}}.',
      constraints: '',
      outputFormat: '',
    };
    const filled = fillBlocks(blocks, { name: 'Welt', wert: 'Preis: $& $1', offen: '   ' });
    expect(filled.context).toBe('Hallo Welt.');
    expect(filled.task).toBe('Nutze Preis: $& $1 und {{offen}} und Preis: $& $1.');
  });

  it('kompiliert nur gefüllte Bausteine mit Abschnittsüberschriften', () => {
    const data: BlueprintData = {
      ...complete,
      blocks: {
        role: 'Rolle',
        context: '',
        task: 'Nutze {{kunde}}.',
        constraints: '',
        outputFormat: 'Liste',
      },
    };
    expect(compilePrompt(data, { kunde: 'Muster GmbH' })).toBe(
      '## Rolle\n\nRolle\n\n## Aufgabe\n\nNutze Muster GmbH.\n\n## Ausgabeformat\n\nListe',
    );
    expect(compilePrompt(data, {})).toContain('Nutze {{kunde}}.');
  });

  it('zerlegt Vorlagen in Text- und Variablenteile', () => {
    expect(tokenizeTemplate('Hallo {{name}}, {{name}}!')).toEqual([
      { type: 'text', value: 'Hallo ' },
      { type: 'variable', value: '{{name}}', name: 'name' },
      { type: 'text', value: ', ' },
      { type: 'variable', value: '{{name}}', name: 'name' },
      { type: 'text', value: '!' },
    ]);
    expect(tokenizeTemplate('{{a}}')).toEqual([
      { type: 'variable', value: '{{a}}', name: 'a' },
    ]);
    expect(tokenizeTemplate('')).toEqual([]);
  });

  it('bewertet die Qualität eines vollständigen Blueprints mit 100', () => {
    const quality = getQualityChecks(complete);
    expect(quality.checks.map((check) => check.id)).toEqual([
      'title',
      'role',
      'task',
      'output',
      'variables',
    ]);
    expect(quality.score).toBe(100);
  });

  it('zieht Punkte für fehlende Bausteine und undokumentierte Variablen ab', () => {
    const quality = getQualityChecks({
      title: '',
      category: '',
      tags: [],
      blocks: {
        role: '',
        context: '',
        task: 'Nutze {{a}} und {{b}}.',
        constraints: '',
        outputFormat: '',
      },
      variables: {
        a: { defaultValue: '', description: 'Beschrieben' },
        b: { defaultValue: '', description: '' },
      },
    });
    const passed = Object.fromEntries(quality.checks.map((check) => [check.id, check.passed]));
    expect(passed).toEqual({
      title: false,
      role: false,
      task: true,
      output: false,
      variables: false,
    });
    expect(quality.score).toBe(20);
  });
});
