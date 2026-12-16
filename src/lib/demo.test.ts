import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { BlueprintData } from '../types';
import { createDemoBackend } from './demo';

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

const imported: BlueprintData = {
  title: 'Importierter Blueprint',
  category: 'Analyse',
  tags: ['Import'],
  blocks: {
    role: 'Du bist Analystin.',
    context: 'Daten: {{daten}}',
    task: 'Analysiere {{daten}}.',
    constraints: '- Keine erfundenen Zahlen.',
    outputFormat: 'Kurzbericht',
  },
  variables: {
    daten: { defaultValue: 'Umsatz 2026', description: 'Die Datenbasis' },
  },
};

describe('Demo-Backend', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', createMemoryStorage());
  });

  it('startet mit drei Beispiel-Blueprints und Versionen', async () => {
    const backend = createDemoBackend();
    const result = await backend.list();
    expect(result.problems).toEqual([]);
    expect(result.blueprints).toHaveLength(3);
    expect(result.blueprints.map((item) => item.id).sort()).toEqual([
      'demo-code-review',
      'demo-launch-story',
      'demo-market-analysis',
    ]);
    const revisions = Object.fromEntries(
      result.blueprints.map((item) => [item.id, item.revisionCount]),
    );
    expect(revisions).toEqual({
      'demo-code-review': 3,
      'demo-launch-story': 2,
      'demo-market-analysis': 2,
    });
    const updated = result.blueprints.map((item) => item.updatedAt);
    expect(updated).toEqual([...updated].sort((a, b) => b.localeCompare(a)));
  });

  it('liefert den Versionsverlauf neueste zuerst', async () => {
    const backend = createDemoBackend();
    const history = await backend.listHistory('demo-code-review');
    expect(history).toHaveLength(3);
    expect(history.map((entry) => entry.isCurrent)).toEqual([true, false, false]);
    expect(history[0].id).toBe('demo-rev-review-3');
    expect(history[2].id).toBe('demo-rev-review-1');
  });

  it('speichert einen importierten Blueprint als neuen Eintrag mit einer Version', async () => {
    const backend = createDemoBackend();
    const saved = await backend.save({ data: imported });
    expect(saved.id).toMatch(/^demo-/);
    expect(saved.revisionCount).toBe(1);
    expect(saved.data).toEqual(imported);

    const result = await backend.list();
    expect(result.blueprints).toHaveLength(4);
    expect(result.blueprints.find((item) => item.id === saved.id)?.data.title).toBe(
      'Importierter Blueprint',
    );
  });

  it('legt bei Änderungen eine neue Version an und schreibt sie dauerhaft weg', async () => {
    const backend = createDemoBackend();
    const before = await backend.listHistory('demo-code-review');
    const current = (await backend.list()).blueprints.find((item) => item.id === 'demo-code-review');
    expect(current).toBeDefined();
    if (!current) return;

    const saved = await backend.save({
      id: current.id,
      data: { ...current.data, title: 'Code-Review, vierte Fassung' },
    });
    expect(saved.revisionCount).toBe(4);
    expect(saved.data.title).toBe('Code-Review, vierte Fassung');

    const after = await backend.listHistory('demo-code-review');
    expect(after).toHaveLength(4);
    expect(after[0].isCurrent).toBe(true);
    expect(after[0].id).not.toBe(before[0].id);
    expect(after[1].id).toBe(before[0].id);

    const reloaded = createDemoBackend();
    const list = await reloaded.list();
    expect(list.blueprints.find((item) => item.id === current.id)?.data.title).toBe(
      'Code-Review, vierte Fassung',
    );
  });

  it('legt beim Speichern ohne Änderung keine neue Version an', async () => {
    const backend = createDemoBackend();
    const current = (await backend.list()).blueprints.find((item) => item.id === 'demo-code-review');
    expect(current).toBeDefined();
    if (!current) return;
    const saved = await backend.save({ id: current.id, data: current.data });
    expect(saved.revisionCount).toBe(3);
    expect(await backend.listHistory(current.id)).toHaveLength(3);
  });

  it('stellt eine alte Version als neue Revision wieder her', async () => {
    const backend = createDemoBackend();
    const old = await backend.getRevision('demo-launch-story', 'demo-rev-launch-1');
    expect(old.data.title).toBe('Launch-Post für Social Media');
    expect(old.entry.isCurrent).toBe(false);

    const restored = await backend.restore('demo-launch-story', 'demo-rev-launch-1');
    expect(restored.blueprint.data.title).toBe('Launch-Post für Social Media');
    expect(restored.data.title).toBe('Launch-Post für Social Media');
    expect(restored.blueprint.revisionCount).toBe(3);

    const history = await backend.listHistory('demo-launch-story');
    expect(history).toHaveLength(3);
    expect(history[0].isCurrent).toBe(true);
    expect(history.filter((entry) => entry.id === 'demo-rev-launch-1')).toHaveLength(1);
    expect((await backend.getRevision('demo-launch-story', 'demo-rev-launch-1')).data.title).toBe(
      'Launch-Post für Social Media',
    );
  });

  it('legt beim Wiederherstellen der aktuellen Version keine neue Revision an', async () => {
    const backend = createDemoBackend();
    const restored = await backend.restore('demo-market-analysis', 'demo-rev-analysis-2');
    expect(restored.blueprint.revisionCount).toBe(2);
    expect(await backend.listHistory('demo-market-analysis')).toHaveLength(2);
  });

  it('löscht Blueprints und meldet unbekannte IDs', async () => {
    const backend = createDemoBackend();
    await backend.remove('demo-market-analysis');
    const result = await backend.list();
    expect(result.blueprints.map((item) => item.id)).not.toContain('demo-market-analysis');
    expect(result.blueprints).toHaveLength(2);

    await expect(backend.remove('demo-market-analysis')).rejects.toThrow(/existiert nicht mehr/);
    await expect(backend.getRevision('fehlt', 'v1')).rejects.toThrow(/existiert nicht mehr/);
    await expect(backend.getRevision('demo-code-review', 'fehlt')).rejects.toThrow(
      /Version wurde nicht gefunden/,
    );
  });
});
