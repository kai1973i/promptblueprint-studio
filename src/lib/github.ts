import type {
  Blueprint,
  BlueprintData,
  HistoryEntry,
  PromptBackend,
  RestoreResult,
  RevisionContent,
  SaveBlueprintInput,
  UserInfo,
} from '../types';
import { BackendError } from './errors';
import { cloneBlueprintData, sanitizeBlueprint } from './prompt';
import { mapWithConcurrency } from './utils';

const API = 'https://api.github.com';
export const GIST_PREFIX = '[PromptBlueprint] ';
export const GIST_FILE = 'blueprint.json';
const MAX_LIST_PAGES = 50;

interface GistFile {
  filename?: string;
  content?: string;
  truncated?: boolean;
  raw_url?: string;
}

interface GistHistoryItem {
  version: string;
  committed_at: string;
  user?: { login?: string; avatar_url?: string } | null;
}

interface Gist {
  id: string;
  description: string | null;
  html_url?: string;
  created_at: string;
  updated_at: string;
  files: Record<string, GistFile>;
  history?: GistHistoryItem[];
  owner?: { login?: string; avatar_url?: string } | null;
}

function shortId(id: string): string {
  return id.length > 8 ? `${id.slice(0, 8)}…` : id;
}

function githubMessage(status: number, headers: Headers, apiMessage?: string): string {
  if (status === 401) {
    return 'Dein GitHub-Token ist ungültig oder abgelaufen. Bitte erneuere es in den Einstellungen.';
  }
  if (status === 403) {
    if (headers.get('x-ratelimit-remaining') === '0') {
      const reset = Number(headers.get('x-ratelimit-reset'));
      if (Number.isFinite(reset) && reset > 0) {
        const time = new Intl.DateTimeFormat('de-DE', { hour: '2-digit', minute: '2-digit' }).format(
          new Date(reset * 1000),
        );
        return `GitHub-Rate-Limit erreicht. Neuer Versuch möglich ab ${time} Uhr.`;
      }
      return 'GitHub-Rate-Limit erreicht. Bitte versuche es später erneut.';
    }
    return 'Dem GitHub-Token fehlt der gist-Scope. Bitte erneuere das Token in den Einstellungen.';
  }
  if (status === 404) {
    return 'Das Gist wurde nicht gefunden. Vielleicht wurde es gelöscht oder der Token hat keinen Zugriff.';
  }
  if (status === 422) {
    return `GitHub hat die Anfrage abgelehnt${apiMessage ? `: ${apiMessage}` : '.'}`;
  }
  return `GitHub hat mit Status ${status} geantwortet${apiMessage ? `: ${apiMessage}` : '.'}`;
}

async function githubFetch<T>(
  path: string,
  token: string,
  init: { method?: string; body?: string } = {},
): Promise<{ data: T; headers: Headers }> {
  let response: Response;
  try {
    response = await fetch(`${API}${path}`, {
      method: init.method ?? 'GET',
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${token}`,
        'X-GitHub-Api-Version': '2022-11-28',
        ...(init.body ? { 'Content-Type': 'application/json' } : {}),
      },
      body: init.body,
    });
  } catch {
    throw new BackendError(
      'GitHub ist nicht erreichbar. Prüfe deine Internetverbindung und versuche es erneut.',
    );
  }

  if (!response.ok) {
    let message: string | undefined;
    try {
      const payload = (await response.json()) as { message?: unknown };
      if (typeof payload.message === 'string') message = payload.message;
    } catch {
      // Some errors have no JSON body.
    }
    throw new BackendError(githubMessage(response.status, response.headers, message), response.status);
  }

  if (response.status === 204) {
    return { data: undefined as T, headers: response.headers };
  }

  let data: T;
  try {
    data = (await response.json()) as T;
  } catch {
    throw new BackendError('GitHub hat eine unlesbare Antwort geliefert.');
  }
  return { data, headers: response.headers };
}

async function readBlueprintText(gist: Gist, token: string): Promise<string | null> {
  const file = gist.files?.[GIST_FILE] ?? Object.values(gist.files ?? {}).find((item) => item.filename === GIST_FILE);
  if (!file) return null;
  if (typeof file.content === 'string' && !file.truncated) return file.content;
  if (file.raw_url) {
    try {
      const response = await fetch(file.raw_url, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (response.ok) return await response.text();
    } catch {
      // Fall through to the content that GitHub returned.
    }
  }
  return typeof file.content === 'string' ? file.content : null;
}

function historyFromGist(gist: Gist, fallbackDate: string): HistoryEntry[] {
  const items = Array.isArray(gist.history) && gist.history.length > 0
    ? gist.history
    : [{ version: 'current', committed_at: gist.updated_at || fallbackDate }];
  return items.map((item, index) => ({
    id: item.version,
    committedAt: item.committed_at,
    authorName: item.user?.login,
    authorLogin: item.user?.login,
    avatarUrl: item.user?.avatar_url,
    isCurrent: index === 0,
  }));
}

function toBlueprint(gist: Gist, data: BlueprintData, revisionCount?: number): Blueprint {
  return {
    id: gist.id,
    data: cloneBlueprintData(data),
    createdAt: gist.created_at,
    updatedAt: gist.updated_at,
    revisionCount: revisionCount ?? gist.history?.length ?? 1,
    ownerLogin: gist.owner?.login,
    htmlUrl: gist.html_url,
  };
}

function buildPayload(data: BlueprintData, isPublic = false) {
  return {
    description: `${GIST_PREFIX}${data.title.trim()}`,
    public: isPublic,
    files: {
      [GIST_FILE]: {
        content: JSON.stringify(data, null, 2),
      },
    },
  };
}

function parseGistData(
  content: string | null,
  description: string | null,
): BlueprintData | null {
  if (content === null) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(content);
  } catch {
    return null;
  }
  const fallbackTitle = description?.startsWith(GIST_PREFIX)
    ? description.slice(GIST_PREFIX.length).trim()
    : '';
  return sanitizeBlueprint(parsed, fallbackTitle);
}

/** Validates a PAT and checks that it can access the Gist API. */
export async function validateGithubToken(rawToken: string): Promise<UserInfo> {
  const token = rawToken.trim();
  if (!token) throw new BackendError('Bitte gib deinen GitHub Personal Access Token ein.');
  const { data: user, headers } = await githubFetch<{
    login: string;
    name: string | null;
    avatar_url: string;
    html_url: string;
  }>('/user', token);

  const scopes = headers.get('x-oauth-scopes');
  if (scopes !== null) {
    const scopeList = scopes
      .split(',')
      .map((scope) => scope.trim().toLowerCase())
      .filter(Boolean);
    if (!scopeList.includes('gist')) {
      throw new BackendError(
        'Dem Token fehlt der gist-Scope. Erstelle ein Token mit gist-Scope und versuche es erneut.',
        403,
      );
    }
  }

  // Also verify Gist access directly. This catches fine-grained tokens without Gist permission.
  await githubFetch<unknown>('/gists?per_page=1', token);

  return {
    login: user.login,
    name: user.name ?? null,
    avatarUrl: user.avatar_url,
    htmlUrl: user.html_url,
  };
}

export function createGistBackend(token: string): PromptBackend {
  return {
    mode: 'gist',

    async list() {
      type Failure = { ok: false; problem: string };
      type Success = { ok: true; blueprint: Blueprint };

      const candidates: Gist[] = [];
      let page = 1;
      while (page <= MAX_LIST_PAGES) {
        const { data } = await githubFetch<Gist[]>(`/gists?per_page=100&page=${page}`, token);
        if (!Array.isArray(data) || data.length === 0) break;
        candidates.push(...data);
        if (data.length < 100) break;
        page += 1;
      }

      const matching = candidates.filter(
        (gist) => typeof gist.description === 'string' && gist.description.startsWith(GIST_PREFIX),
      );

      const results = await mapWithConcurrency<Gist, Success | Failure>(matching, 4, async (listed) => {
        try {
          const { data: full } = await githubFetch<Gist>(`/gists/${encodeURIComponent(listed.id)}`, token);
          const content = await readBlueprintText(full, token);
          if (content === null) {
            return {
              ok: false,
              problem: `Gist ${shortId(listed.id)} wurde übersprungen: Die Datei ${GIST_FILE} fehlt.`,
            };
          }
          const data = parseGistData(content, full.description);
          if (!data) {
            return {
              ok: false,
              problem: `Gist ${shortId(listed.id)} wurde übersprungen: ${GIST_FILE} enthält kein gültiges Blueprint-JSON.`,
            };
          }
          return { ok: true, blueprint: toBlueprint(full, data) };
        } catch (error) {
          if (error instanceof BackendError) {
            // Auth and rate-limit problems affect every request, so stop the whole load.
            if (error.status === 401 || (error.status === 403 && /Rate-Limit|gist-Scope/.test(error.message))) {
              throw error;
            }
            return {
              ok: false,
              problem: `Gist ${shortId(listed.id)} konnte nicht geladen werden: ${error.message}`,
            };
          }
          return {
            ok: false,
            problem: `Gist ${shortId(listed.id)} konnte nicht geladen werden.`,
          };
        }
      });

      const blueprints: Blueprint[] = [];
      const problems: string[] = [];
      for (const result of results) {
        if (result.ok) blueprints.push(result.blueprint);
        else problems.push(result.problem);
      }
      blueprints.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      return { blueprints, problems };
    },

    async save(input: SaveBlueprintInput) {
      const clean = sanitizeBlueprint(input.data);
      if (!clean) throw new BackendError('Die Blueprint-Daten sind unvollständig.');
      const payload = buildPayload(clean);
      let gist: Gist;
      if (input.id) {
        const { data } = await githubFetch<Gist>(`/gists/${encodeURIComponent(input.id)}`, token, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        gist = data;
        // PATCH responses usually include the history, but fetch it if GitHub omits it.
        if (!Array.isArray(gist.history)) {
          try {
            const { data: fresh } = await githubFetch<Gist>(
              `/gists/${encodeURIComponent(input.id)}`,
              token,
            );
            gist = { ...gist, history: fresh.history, updated_at: gist.updated_at || fresh.updated_at };
          } catch {
            // Keep the PATCH response; the revision count falls back to the previous value.
          }
        }
      } else {
        const { data } = await githubFetch<Gist>('/gists', token, {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        gist = data;
      }
      const revisionCount = Array.isArray(gist.history) ? gist.history.length : undefined;
      return toBlueprint(
        { ...gist, id: gist.id || input.id || '', description: payload.description },
        clean,
        revisionCount ?? (input.id ? undefined : 1),
      );
    },

    async remove(id) {
      await githubFetch<unknown>(`/gists/${encodeURIComponent(id)}`, token, { method: 'DELETE' });
    },

    async listHistory(id) {
      const { data: gist } = await githubFetch<Gist>(`/gists/${encodeURIComponent(id)}`, token);
      return historyFromGist(gist, new Date().toISOString());
    },

    async getRevision(id, revisionId): Promise<RevisionContent> {
      const { data: gist } = await githubFetch<Gist>(
        `/gists/${encodeURIComponent(id)}/${encodeURIComponent(revisionId)}`,
        token,
      );
      const content = await readBlueprintText(gist, token);
      const parsed = parseGistData(content, gist.description);
      if (!parsed) {
        throw new BackendError('Diese Version enthält keine gültige Blueprint-Datei.');
      }
      const history = historyFromGist(gist, gist.updated_at ?? new Date().toISOString());
      const entry: HistoryEntry = {
        id: revisionId,
        committedAt: history[0]?.committedAt ?? gist.updated_at ?? new Date().toISOString(),
        authorName: history[0]?.authorName,
        authorLogin: history[0]?.authorLogin,
        avatarUrl: history[0]?.avatarUrl,
        isCurrent: false,
      };
      return { entry, data: parsed };
    },

    async restore(id, revisionId): Promise<RestoreResult> {
      const { data: oldData } = await createGistBackend(token).getRevision(id, revisionId);
      const blueprint = await createGistBackend(token).save({ id, data: oldData });
      return { blueprint, data: cloneBlueprintData(blueprint.data) };
    },
  };
}
