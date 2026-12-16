import { describe, expect, it, vi } from 'vitest';
import type { BlueprintData } from '../types';
import { createGistBackend, validateGithubToken } from './github';

interface FakeHistoryItem {
  version: string;
  committed_at: string;
  user?: { login?: string; avatar_url?: string };
}

interface FakeGist {
  id: string;
  description: string | null;
  html_url: string;
  created_at: string;
  updated_at: string;
  files: Record<
    string,
    { filename?: string; content?: string; truncated?: boolean; raw_url?: string }
  >;
  history?: FakeHistoryItem[];
  owner?: { login?: string };
}

interface CapturedRequest {
  url: string;
  path: string;
  search: string;
  method: string;
  body: any;
  headers: Headers;
}

function installFetch(handler: (request: CapturedRequest) => Response | Promise<Response>) {
  const requests: CapturedRequest[] = [];
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input));
    const request: CapturedRequest = {
      url: url.toString(),
      path: url.pathname,
      search: url.search,
      method: init?.method ?? 'GET',
      body: typeof init?.body === 'string' ? JSON.parse(init.body) : undefined,
      headers: new Headers(init?.headers as HeadersInit | undefined),
    };
    requests.push(request);
    return handler(request);
  });
  vi.stubGlobal('fetch', fetchMock);
  return { requests, fetchMock };
}

function json(data: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', ...headers },
  });
}

function makeData(title: string, task = 'Prüfe den Text und liefere drei Verbesserungen.'): BlueprintData {
  return {
    title,
    category: 'Coding',
    tags: ['Test'],
    blocks: {
      role: 'Du bist ein erfahrener Prüfer.',
      context: 'Kontext für {{projekt}}',
      task,
      constraints: '- Keine erfundenen Fakten.',
      outputFormat: 'Markdown mit drei Punkten.',
    },
    variables: {
      projekt: { defaultValue: 'Testprojekt', description: 'Name des Projekts' },
    },
  };
}

function historyItem(version: string, committedAt: string): FakeHistoryItem {
  return {
    version,
    committed_at: committedAt,
    user: { login: 'kai1973i', avatar_url: 'https://example.test/avatar.png' },
  };
}

function makeGist(
  id: string,
  description: string | null,
  data: BlueprintData,
  options: {
    createdAt?: string;
    updatedAt?: string;
    history?: FakeHistoryItem[];
  } = {},
): FakeGist {
  const updatedAt = options.updatedAt ?? '2026-01-03T10:00:00Z';
  return {
    id,
    description,
    html_url: `https://gist.github.com/${id}`,
    created_at: options.createdAt ?? '2026-01-01T10:00:00Z',
    updated_at: updatedAt,
    owner: { login: 'kai1973i' },
    history: options.history ?? [historyItem('v1', updatedAt)],
    files: {
      'blueprint.json': {
        filename: 'blueprint.json',
        content: JSON.stringify(data),
        truncated: false,
      },
    },
  };
}

const SIGNED_IN_USER = {
  login: 'kai1973i',
  name: 'Kai',
  avatar_url: 'https://example.test/avatar.png',
  html_url: 'https://github.com/kai1973i',
};

describe('GitHub-Token prüfen', () => {
  it('akzeptiert ein Token mit gist-Scope und Gist-Zugriff', async () => {
    const { requests } = installFetch(({ path }) => {
      if (path === '/user') {
        return json(SIGNED_IN_USER, 200, { 'X-OAuth-Scopes': 'gist, repo' });
      }
      if (path === '/gists') return json([]);
      return json({ message: 'Not Found' }, 404);
    });

    const user = await validateGithubToken('  ghp_test  ');

    expect(user).toEqual({
      login: 'kai1973i',
      name: 'Kai',
      avatarUrl: 'https://example.test/avatar.png',
      htmlUrl: 'https://github.com/kai1973i',
    });
    expect(requests.map((request) => request.path)).toEqual(['/user', '/gists']);
    expect(requests[1].search).toBe('?per_page=1');
    for (const request of requests) {
      expect(request.headers.get('authorization')).toBe('Bearer ghp_test');
    }
  });

  it('lehnt ein Token ohne gist-Scope ab, bevor Gists geladen werden', async () => {
    const { requests } = installFetch(({ path }) => {
      if (path === '/user') {
        return json(SIGNED_IN_USER, 200, { 'X-OAuth-Scopes': 'repo, read:user' });
      }
      return json([]);
    });

    await expect(validateGithubToken('ghp_ohne_gist')).rejects.toThrow(/gist-Scope/);
    expect(requests).toHaveLength(1);
  });

  it('meldet ungültige Tokens und leere Eingaben verständlich', async () => {
    installFetch(() => json({ message: 'Bad credentials' }, 401));
    await expect(validateGithubToken('ghp_falsch')).rejects.toThrow(/ungültig oder abgelaufen/);

    const { fetchMock } = installFetch(() => json({}));
    await expect(validateGithubToken('   ')).rejects.toThrow(/Personal Access Token/);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('Blueprints aus Gists laden', () => {
  it('lädt nur Gists mit Präfix, sortiert nach Änderung und meldet Probleme', async () => {
    const newerData = makeData('Aktueller Blueprint');
    const olderData = makeData('Älterer Blueprint');
    const newer = makeGist('gist-aaaa1111', '[PromptBlueprint] Aktueller Blueprint', newerData, {
      updatedAt: '2026-01-03T10:00:00Z',
      history: [historyItem('v2', '2026-01-03T10:00:00Z'), historyItem('v1', '2026-01-01T10:00:00Z')],
    });
    const older = makeGist('gist-bbbb2222', '[PromptBlueprint] Älterer Blueprint', olderData, {
      updatedAt: '2026-01-02T10:00:00Z',
    });
    const brokenJson = makeGist('gist-broken01', '[PromptBlueprint] Kaputtes JSON', newerData);
    brokenJson.files['blueprint.json'].content = '{ kaputt';
    const missingFile = makeGist('gist-nofile01', '[PromptBlueprint] Ohne Datei', newerData);
    missingFile.files = { 'notizen.txt': { filename: 'notizen.txt', content: 'Hallo' } };

    const listing = [
      { id: 'gist-aaaa1111', description: '[PromptBlueprint] Aktueller Blueprint', files: {} },
      { id: 'not-a-blueprint', description: 'Einkaufsliste', files: {} },
      { id: 'prefix-not-first', description: 'Notiz [PromptBlueprint] Review', files: {} },
      { id: 'gist-bbbb2222', description: '[PromptBlueprint] Älterer Blueprint', files: {} },
      { id: 'gist-broken01', description: '[PromptBlueprint] Kaputtes JSON', files: {} },
      { id: 'gist-nofile01', description: '[PromptBlueprint] Ohne Datei', files: {} },
    ];

    const { requests } = installFetch(({ path, search }) => {
      if (path === '/gists' && search.includes('per_page=100')) return json(listing);
      if (path === '/gists/gist-aaaa1111') return json(newer);
      if (path === '/gists/gist-bbbb2222') return json(older);
      if (path === '/gists/gist-broken01') return json(brokenJson);
      if (path === '/gists/gist-nofile01') return json(missingFile);
      return json({ message: 'Not Found' }, 404);
    });

    const result = await createGistBackend('ghp_list').list();

    expect(requests[0].path).toBe('/gists');
    expect(requests[0].search).toBe('?per_page=100&page=1');
    expect(requests.some((request) => request.path === '/gists/not-a-blueprint')).toBe(false);
    expect(requests.some((request) => request.path === '/gists/prefix-not-first')).toBe(false);
    for (const request of requests) {
      expect(request.method).toBe('GET');
      expect(request.headers.get('authorization')).toBe('Bearer ghp_list');
    }

    expect(result.blueprints.map((blueprint) => blueprint.id)).toEqual([
      'gist-aaaa1111',
      'gist-bbbb2222',
    ]);
    expect(result.blueprints[0].data.title).toBe('Aktueller Blueprint');
    expect(result.blueprints[0].revisionCount).toBe(2);
    expect(result.blueprints[0].ownerLogin).toBe('kai1973i');
    expect(result.blueprints[0].htmlUrl).toBe('https://gist.github.com/gist-aaaa1111');
    expect(result.blueprints[1].revisionCount).toBe(1);

    expect(result.problems).toHaveLength(2);
    expect(result.problems.join(' ')).toMatch(/kein gültiges Blueprint-JSON/);
    expect(result.problems.join(' ')).toMatch(/blueprint\.json fehlt/);
  });

  it('stoppt beim Laden bei einem ungültigen Token', async () => {
    installFetch(() => json({ message: 'Bad credentials' }, 401));
    await expect(createGistBackend('ghp_falsch').list()).rejects.toThrow(
      /ungültig oder abgelaufen/,
    );
  });
});

describe('Blueprints als Gists speichern', () => {
  it('legt ein neues secret Gist mit Beschreibung und blueprint.json an', async () => {
    const { requests } = installFetch((request) => {
      if (request.method === 'POST' && request.path === '/gists') {
        return json({
          id: 'gist-new0001',
          description: request.body.description,
          html_url: 'https://gist.github.com/gist-new0001',
          created_at: '2026-03-01T10:00:00Z',
          updated_at: '2026-03-01T10:00:00Z',
          owner: { login: 'kai1973i' },
          files: { 'blueprint.json': { filename: 'blueprint.json' } },
          history: [{ version: 'h1', committed_at: '2026-03-01T10:00:00Z' }],
        });
      }
      return json({ message: 'Not Found' }, 404);
    });

    const saved = await createGistBackend('ghp_save').save({ data: makeData('  Neuer Blueprint  ') });

    expect(requests).toHaveLength(1);
    const request = requests[0];
    expect(request.method).toBe('POST');
    expect(request.path).toBe('/gists');
    expect(request.headers.get('authorization')).toBe('Bearer ghp_save');
    expect(request.body.description).toBe('[PromptBlueprint] Neuer Blueprint');
    expect(request.body.public).toBe(false);
    expect(Object.keys(request.body.files)).toEqual(['blueprint.json']);

    const fileContent = JSON.parse(request.body.files['blueprint.json'].content) as BlueprintData;
    expect(fileContent).toEqual(makeData('Neuer Blueprint'));
    expect(saved.id).toBe('gist-new0001');
    expect(saved.data.title).toBe('Neuer Blueprint');
    expect(saved.revisionCount).toBe(1);
    expect(saved.ownerLogin).toBe('kai1973i');
    expect(saved.htmlUrl).toBe('https://gist.github.com/gist-new0001');
    expect(saved.createdAt).toBe('2026-03-01T10:00:00Z');
  });

  it('aktualisiert ein bestehendes Gist per PATCH und übernimmt die neue Beschreibung', async () => {
    const { requests } = installFetch((request) => {
      if (request.method === 'PATCH' && request.path === '/gists/gist-1') {
        return json(
          makeGist(
            'gist-1',
            request.body.description,
            JSON.parse(request.body.files['blueprint.json'].content) as BlueprintData,
            {
              updatedAt: '2026-03-02T10:00:00Z',
              history: [
                historyItem('v3', '2026-03-02T10:00:00Z'),
                historyItem('v2', '2026-02-01T10:00:00Z'),
                historyItem('v1', '2026-01-01T10:00:00Z'),
              ],
            },
          ),
        );
      }
      return json({ message: 'Not Found' }, 404);
    });

    const saved = await createGistBackend('ghp_save').save({
      id: 'gist-1',
      data: makeData('Geänderter Titel'),
    });

    expect(requests).toHaveLength(1);
    expect(requests[0].method).toBe('PATCH');
    expect(requests[0].path).toBe('/gists/gist-1');
    expect(requests[0].body.description).toBe('[PromptBlueprint] Geänderter Titel');
    expect(requests[0].body.public).toBe(false);
    expect(saved.id).toBe('gist-1');
    expect(saved.data.title).toBe('Geänderter Titel');
    expect(saved.revisionCount).toBe(3);
  });
});

describe('Versionen aus Gists lesen und wiederherstellen', () => {
  it('liest den Verlauf, lädt eine alte Revision und speichert sie als neue', async () => {
    const versions: Record<
      string,
      { data: BlueprintData; committedAt: string; description: string }
    > = {
      v3: { data: makeData('Aktuell'), committedAt: '2026-01-03T10:00:00Z', description: '[PromptBlueprint] Aktuell' },
      v2: { data: makeData('Mittel'), committedAt: '2026-01-02T10:00:00Z', description: '[PromptBlueprint] Mittel' },
      v1: { data: makeData('Alt'), committedAt: '2026-01-01T10:00:00Z', description: '[PromptBlueprint] Alt' },
    };
    let history = ['v3', 'v2', 'v1'].map((version) =>
      historyItem(version, versions[version].committedAt),
    );
    let current = 'v3';

    const gistFor = (version: string, withHistory: boolean): FakeGist =>
      makeGist('gist-1', versions[version].description, versions[version].data, {
        updatedAt: versions[version].committedAt,
        history: withHistory ? history : [historyItem(version, versions[version].committedAt)],
      });

    const { requests } = installFetch((request) => {
      if (request.method === 'GET' && request.path === '/gists/gist-1') {
        return json(gistFor(current, true));
      }
      const revisionMatch = request.path.match(/^\/gists\/gist-1\/(v\d+)$/);
      if (request.method === 'GET' && revisionMatch && versions[revisionMatch[1]]) {
        return json(gistFor(revisionMatch[1], false));
      }
      if (request.method === 'PATCH' && request.path === '/gists/gist-1') {
        const data = JSON.parse(request.body.files['blueprint.json'].content) as BlueprintData;
        const nextVersion = `v${history.length + 1}`;
        versions[nextVersion] = {
          data,
          committedAt: '2026-01-04T10:00:00Z',
          description: request.body.description,
        };
        history = [historyItem(nextVersion, '2026-01-04T10:00:00Z'), ...history];
        current = nextVersion;
        return json(gistFor(current, true));
      }
      return json({ message: 'Not Found' }, 404);
    });

    const backend = createGistBackend('ghp_history');

    const entries = await backend.listHistory('gist-1');
    expect(entries.map((entry) => entry.id)).toEqual(['v3', 'v2', 'v1']);
    expect(entries.map((entry) => entry.isCurrent)).toEqual([true, false, false]);
    expect(entries[0].authorLogin).toBe('kai1973i');

    const revision = await backend.getRevision('gist-1', 'v1');
    expect(revision.data.title).toBe('Alt');
    expect(revision.entry.id).toBe('v1');
    expect(revision.entry.committedAt).toBe('2026-01-01T10:00:00Z');
    expect(revision.entry.isCurrent).toBe(false);

    const restored = await backend.restore('gist-1', 'v1');
    expect(restored.blueprint.data.title).toBe('Alt');
    expect(restored.data.title).toBe('Alt');
    expect(restored.blueprint.revisionCount).toBe(4);

    const patchRequests = requests.filter((request) => request.method === 'PATCH');
    expect(patchRequests).toHaveLength(1);
    expect(patchRequests[0].path).toBe('/gists/gist-1');
    expect(patchRequests[0].body.description).toBe('[PromptBlueprint] Alt');
    expect(patchRequests[0].body.public).toBe(false);
    expect(JSON.parse(patchRequests[0].body.files['blueprint.json'].content).title).toBe('Alt');

    const after = await backend.listHistory('gist-1');
    expect(after.map((entry) => entry.id)).toEqual(['v4', 'v3', 'v2', 'v1']);
    expect((await backend.getRevision('gist-1', 'v4')).data.title).toBe('Alt');
  });
});

describe('Blueprints aus Gists löschen', () => {
  it('sendet DELETE und übersetzt Fehlerantworten', async () => {
    const { requests } = installFetch(({ method, path }) => {
      if (method === 'DELETE' && path === '/gists/gist-1') {
        return new Response(null, { status: 204 });
      }
      return json({ message: 'Not Found' }, 404);
    });
    const backend = createGistBackend('ghp_delete');

    await backend.remove('gist-1');
    expect(requests[0].method).toBe('DELETE');
    expect(requests[0].path).toBe('/gists/gist-1');
    expect(requests[0].headers.get('authorization')).toBe('Bearer ghp_delete');

    await expect(backend.remove('fehlt')).rejects.toThrow(/nicht gefunden/);
  });
});
