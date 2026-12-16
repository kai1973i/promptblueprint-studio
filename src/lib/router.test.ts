import { describe, expect, it } from 'vitest';
import { parseRoute, paths } from './router';

describe('Hash-Routing', () => {
  it('öffnet Bibliothek und Vorlagen', () => {
    expect(parseRoute('')).toEqual({ name: 'library' });
    expect(parseRoute('#/')).toEqual({ name: 'library' });
    expect(parseRoute('#/bibliothek')).toEqual({ name: 'library' });
    expect(parseRoute('#/vorlagen')).toEqual({ name: 'templates' });
    expect(parseRoute('#/vorlagen?suche=code')).toEqual({ name: 'templates' });
    expect(parseRoute('#/unbekannt')).toEqual({ name: 'library' });
  });

  it('erkennt neue Blueprints, Kopien und Vorlagen-Entwürfe', () => {
    expect(parseRoute('#/neu')).toEqual({ name: 'new' });
    expect(parseRoute('#/neu/kopie/demo-code-review')).toEqual({
      name: 'new',
      copyId: 'demo-code-review',
    });
    expect(parseRoute('#/neu/vorlage/legacy-code-verstehen')).toEqual({
      name: 'new',
      templateId: 'legacy-code-verstehen',
    });
    expect(parseRoute('#/neu/vorlage/')).toEqual({ name: 'new' });
    expect(parseRoute('#/neu/unbekannt/abc')).toEqual({ name: 'new' });
  });

  it('dekodiert IDs und erkennt Bearbeiten sowie Ausfüllen', () => {
    expect(parseRoute('#/bearbeiten/abc%20123')).toEqual({ name: 'edit', id: 'abc 123' });
    expect(parseRoute('#/ausfuellen/gist-1')).toEqual({ name: 'fill', id: 'gist-1' });
    expect(parseRoute('#/bearbeiten/%E0%A4%A')).toEqual({ name: 'edit', id: '%E0%A4%A' });
  });

  it('erkennt die Labor-Übersicht und einzelne Labore', () => {
    expect(parseRoute('#/labor')).toEqual({ name: 'lab' });
    expect(parseRoute('#/labor/')).toEqual({ name: 'lab' });
    expect(parseRoute('#/labor/gist-1')).toEqual({ name: 'lab', id: 'gist-1' });
    expect(parseRoute('#/labor/abc%20123')).toEqual({ name: 'lab', id: 'abc 123' });
    expect(paths.lab).toBe('/labor');
    expect(paths.labFor('a/b')).toBe('/labor/a%2Fb');
    expect(parseRoute(`#${paths.labFor('mit leerzeichen')}`)).toEqual({
      name: 'lab',
      id: 'mit leerzeichen',
    });
  });

  it('erzeugt kodierte Pfade', () => {
    expect(paths.templates).toBe('/vorlagen');
    expect(paths.template('legacy-code-verstehen')).toBe('/neu/vorlage/legacy-code-verstehen');
    expect(paths.fill('a/b')).toBe('/ausfuellen/a%2Fb');
    expect(paths.template('mit leerzeichen')).toBe('/neu/vorlage/mit%20leerzeichen');
    expect(parseRoute(`#${paths.template('mit leerzeichen')}`)).toEqual({
      name: 'new',
      templateId: 'mit leerzeichen',
    });
  });
});
