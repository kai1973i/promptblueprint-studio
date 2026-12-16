import { describe, expect, it } from 'vitest';
import {
  BLOCK_KEYS,
  extractVariables,
  getQualityChecks,
  sanitizeBlueprint,
} from '../lib/prompt';
import { CATEGORY_SUGGESTIONS } from '../lib/utils';
import {
  TEMPLATES,
  TEMPLATE_CATEGORIES,
  getTemplate,
  templateToData,
} from './templates';

describe('Kuratierte Vorlagen-Galerie', () => {
  it('enthält mindestens zwölf Vorlagen in sechs Kategorien', () => {
    expect(TEMPLATES.length).toBeGreaterThanOrEqual(12);
    expect(TEMPLATE_CATEGORIES).toEqual([
      'Coding',
      'Marketing',
      'Analyse',
      'Content',
      'Vertrieb',
      'Produkt',
    ]);
    for (const category of TEMPLATE_CATEGORIES) {
      expect(CATEGORY_SUGGESTIONS).toContain(category);
      const count = TEMPLATES.filter((template) => template.category === category).length;
      expect(count, `Kategorie ${category}`).toBeGreaterThanOrEqual(2);
    }
  });

  it('hat eindeutige IDs und Titel', () => {
    const ids = TEMPLATES.map((template) => template.id);
    const titles = TEMPLATES.map((template) => template.title.toLowerCase());
    expect(new Set(ids).size).toBe(ids.length);
    expect(new Set(titles).size).toBe(titles.length);
    for (const id of ids) {
      expect(id).toMatch(/^[a-z0-9-]+$/);
      expect(getTemplate(id)?.id).toBe(id);
    }
    expect(getTemplate('gibt-es-nicht')).toBeUndefined();
  });

  it('füllt alle fünf Bausteine mit echtem Inhalt', () => {
    for (const template of TEMPLATES) {
      for (const key of BLOCK_KEYS) {
        expect(template.blocks[key].trim(), `${template.id}: ${key}`).not.toBe('');
        expect(template.blocks[key].trim().length, `${template.id}: ${key}`).toBeGreaterThan(25);
      }
      expect(template.summary.trim().length, `${template.id}: summary`).toBeGreaterThan(40);
      expect(template.tags.length, `${template.id}: tags`).toBeGreaterThanOrEqual(2);
      expect(template.tags.length, `${template.id}: tags`).toBeLessThanOrEqual(12);
      expect(new Set(template.tags).size, `${template.id}: doppelte Tags`).toBe(
        template.tags.length,
      );
      for (const tag of template.tags) {
        expect(tag.trim(), `${template.id}: Tag`).toBe(tag);
        expect(tag.length, `${template.id}: Tag-Länge`).toBeLessThanOrEqual(30);
      }
    }
  });

  it('dokumentiert jede verwendete Variable mit Default und Beschreibung', () => {
    for (const template of TEMPLATES) {
      const used = extractVariables(template.blocks);
      expect(Object.keys(template.variables), `${template.id}: Variablenliste`).toEqual(used);
      expect(used.length, `${template.id}: Variablenanzahl`).toBeGreaterThanOrEqual(2);
      for (const name of used) {
        const variable = template.variables[name];
        expect(variable.defaultValue.trim().length, `${template.id}: ${name} Default`).toBeGreaterThan(0);
        expect(variable.defaultValue, `${template.id}: ${name} Default`).not.toContain('{{');
        expect(variable.description.trim().length, `${template.id}: ${name} Beschreibung`).toBeGreaterThan(5);
      }
    }
  });

  it('besteht den Qualitätscheck der App vollständig', () => {
    for (const template of TEMPLATES) {
      const quality = getQualityChecks(template);
      const failed = quality.checks.filter((check) => !check.passed).map((check) => check.id);
      expect(failed, `${template.id}: fehlgeschlagene Checks`).toEqual([]);
      expect(quality.score, `${template.id}: Score`).toBe(100);
    }
  });

  it('lässt sich ohne Änderung durch die Datenbereinigung laden', () => {
    for (const template of TEMPLATES) {
      const clean = sanitizeBlueprint(templateToData(template));
      expect(clean, template.id).toEqual(templateToData(template));
    }
  });

  it('liefert beim Öffnen eines Entwurfs tiefe Kopien', () => {
    const original = TEMPLATES[0];
    const originalTitle = original.title;
    const originalTask = original.blocks.task;
    const originalTags = [...original.tags];
    const [firstName, firstVariable] = Object.entries(original.variables)[0];
    const originalDefault = firstVariable.defaultValue;

    const draft = templateToData(original);
    draft.title = 'Geänderter Titel';
    draft.blocks.task = 'Geänderte Aufgabe';
    draft.tags.push('Extra');
    draft.variables[firstName].defaultValue = 'Andere Vorbelegung';

    expect(original.title).toBe(originalTitle);
    expect(original.blocks.task).toBe(originalTask);
    expect(original.tags).toEqual(originalTags);
    expect(original.variables[firstName].defaultValue).toBe(originalDefault);
  });
});
