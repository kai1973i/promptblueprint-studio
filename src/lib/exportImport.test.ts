import { describe, expect, it } from 'vitest';
import type { BlueprintData } from '../types';
import {
  IMPORT_MAX_BYTES,
  exportFileName,
  parseBlueprintImport,
  serializeBlueprintExport,
  slugifyFileName,
  uniqueImportTitle,
} from './exportImport';

const blueprint: BlueprintData = {
  title: 'Angebot prüfen',
  category: 'Vertrieb',
  tags: ['Angebot', 'Review'],
  blocks: {
    role: 'Du bist Vertriebstrainerin.',
    context: 'Kunde: {{kunde}}',
    task: 'Prüfe das Angebot für {{kunde}} und nenne drei Risiken.',
    constraints: '- Maximal fünf Punkte.',
    outputFormat: 'Tabelle',
  },
  variables: {
    kunde: { defaultValue: 'Muster GmbH', description: 'Name des Kunden' },
  },
};

function parseError(input: string): string {
  const result = parseBlueprintImport(input);
  expect(result.ok).toBe(false);
  return result.ok ? '' : result.error;
}

describe('Blueprint-Export', () => {
  it('serialisiert lesbares JSON im blueprint.json-Format', () => {
    const serialized = serializeBlueprintExport(blueprint);
    expect(serialized).toBe(`${JSON.stringify(blueprint, null, 2)}\n`);
    expect(serialized.endsWith('\n')).toBe(true);
  });

  it('round-trippt einen Blueprint ohne Informationsverlust', () => {
    const result = parseBlueprintImport(serializeBlueprintExport(blueprint));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data).toEqual(blueprint);
  });

  it('erzeugt sichere Dateinamen', () => {
    expect(slugifyFileName('Größe & Überblick: 100 %')).toBe('groesse-ueberblick-100');
    expect(exportFileName('Größe & Überblick: 100 %')).toBe('groesse-ueberblick-100.blueprint.json');
    expect(slugifyFileName('   ...   ')).toBe('blueprint');
    expect(exportFileName('Angebot prüfen')).toBe('angebot-pruefen.blueprint.json');
    expect(slugifyFileName('x'.repeat(120)).length).toBeLessThanOrEqual(60);
  });
});

describe('Blueprint-Import', () => {
  it('akzeptiert UTF-8 mit BOM und Leerraum', () => {
    const result = parseBlueprintImport(
      `\uFEFF  \n${JSON.stringify({ title: 'Mit BOM', blocks: { role: 'Rolle' } })}\n  `,
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.title).toBe('Mit BOM');
    expect(result.data.blocks.role).toBe('Rolle');
  });

  it('ergänzt fehlende Felder und verwirft unbenutzte Variablen', () => {
    const result = parseBlueprintImport(
      JSON.stringify({
        blocks: { task: 'Schreibe eine Zusammenfassung über {{thema}}.' },
        variables: {
          thema: { defaultValue: 'KI', description: 'Thema des Textes' },
          unbenutzt: { defaultValue: 'X', description: 'Kommt nicht vor' },
        },
      }),
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.title).toBe('Importierter Blueprint');
    expect(result.data.category).toBe('Allgemein');
    expect(result.data.tags).toEqual([]);
    expect(result.data.blocks.role).toBe('');
    expect(result.data.blocks.outputFormat).toBe('');
    expect(Object.keys(result.data.variables)).toEqual(['thema']);
    expect(result.data.variables.thema).toEqual({
      defaultValue: 'KI',
      description: 'Thema des Textes',
    });
  });

  it('meldet leere Eingaben', () => {
    expect(parseError('')).toMatch(/leer/i);
    expect(parseError('   \n\t ')).toMatch(/leer/i);
  });

  it('meldet ungültiges JSON', () => {
    expect(parseError('{ "title": "Kaputt", "blocks": { ')).toMatch(/kein gültiges JSON/);
    expect(parseError('Hallo Welt')).toMatch(/kein gültiges JSON/);
  });

  it('lehnt JSON ab, das kein Blueprint ist', () => {
    expect(parseError('[]')).toMatch(/kein gültiger Blueprint/);
    expect(parseError('"nur ein Text"')).toMatch(/kein gültiger Blueprint/);
    expect(parseError(JSON.stringify({ title: 'Ohne Bausteine' }))).toMatch(
      /kein gültiger Blueprint/,
    );
    expect(parseError(JSON.stringify({ blocks: [] }))).toMatch(/kein gültiger Blueprint/);
  });

  it('lehnt Blueprints ohne jeden Bausteintext ab', () => {
    expect(parseError(JSON.stringify({ title: 'Leer', blocks: { task: '   ' } }))).toMatch(
      /keine Texte in den Bausteinen/,
    );
  });

  it('lehnt Dateien über 1 MB ab', () => {
    const huge = JSON.stringify({ blocks: { task: 'x'.repeat(IMPORT_MAX_BYTES) } });
    expect(parseError(huge)).toMatch(/größer als 1 MB/);
  });
});

describe('Import-Titel', () => {
  it('behält freie Titel unverändert', () => {
    expect(uniqueImportTitle('Angebot prüfen', ['Andere'])).toBe('Angebot prüfen');
    expect(uniqueImportTitle('  Angebot prüfen  ', [])).toBe('Angebot prüfen');
  });

  it('vergibt bei Titelkonflikten einen fortlaufenden Import-Suffix', () => {
    expect(uniqueImportTitle('Angebot', ['angebot'])).toBe('Angebot (Import)');
    expect(uniqueImportTitle('Angebot', ['Angebot', 'Angebot (Import)'])).toBe(
      'Angebot (Import 2)',
    );
    expect(
      uniqueImportTitle('Angebot', ['Angebot', 'Angebot (Import)', 'Angebot (Import 2)']),
    ).toBe('Angebot (Import 3)');
  });

  it('nutzt einen Ersatznamen für leere Titel', () => {
    expect(uniqueImportTitle('   ', [])).toBe('Importierter Blueprint');
    expect(uniqueImportTitle('', ['Importierter Blueprint'])).toBe('Importierter Blueprint (Import)');
  });
});
