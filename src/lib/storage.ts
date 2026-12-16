import type { AppSettings, BlueprintData, PromptBackend, StorageMode, UserInfo } from '../types';
import { createDemoBackend } from './demo';
import { createGistBackend } from './github';

const SETTINGS_KEY = 'pbs:settings:v1';
const FILLS_KEY = 'pbs:fills:v1';

function safeRead<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWrite(key: string, value: unknown): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function loadSettings(): AppSettings {
  const raw = safeRead<Partial<AppSettings> | null>(SETTINGS_KEY, null);
  if (!raw || typeof raw !== 'object') return { mode: 'demo' };
  const mode: StorageMode = raw.mode === 'gist' ? 'gist' : 'demo';
  if (mode === 'demo') return { mode: 'demo' };
  if (typeof raw.token !== 'string' || !raw.token.trim()) return { mode: 'demo' };
  const user =
    raw.user && typeof raw.user === 'object' && typeof raw.user.login === 'string'
      ? (raw.user as UserInfo)
      : undefined;
  return { mode: 'gist', token: raw.token, user };
}

export function persistSettings(settings: AppSettings): void {
  const value: AppSettings =
    settings.mode === 'gist' && settings.token
      ? { mode: 'gist', token: settings.token, user: settings.user }
      : { mode: 'demo' };
  safeWrite(SETTINGS_KEY, value);
}

export function createBackend(settings: AppSettings): PromptBackend {
  if (settings.mode === 'gist' && settings.token) {
    return createGistBackend(settings.token);
  }
  return createDemoBackend();
}

export function loadFillValues(id: string): Record<string, string> {
  const all = safeRead<Record<string, unknown>>(FILLS_KEY, {});
  const entry = all && typeof all === 'object' ? all[id] : undefined;
  if (!entry || typeof entry !== 'object') return {};
  const result: Record<string, string> = {};
  for (const [key, value] of Object.entries(entry as Record<string, unknown>)) {
    if (typeof value === 'string') result[key] = value;
  }
  return result;
}

export function persistFillValues(id: string, values: Record<string, string>): void {
  const all = safeRead<Record<string, unknown>>(FILLS_KEY, {});
  const next = all && typeof all === 'object' ? { ...all, [id]: values } : { [id]: values };
  safeWrite(FILLS_KEY, next);
}

export function clearFillValues(id: string): void {
  const all = safeRead<Record<string, unknown>>(FILLS_KEY, {});
  if (!all || typeof all !== 'object' || !(id in all)) return;
  const next = { ...all };
  delete next[id];
  safeWrite(FILLS_KEY, next);
}

export function initialFillValues(data: BlueprintData, id: string): Record<string, string> {
  const saved = loadFillValues(id);
  const values: Record<string, string> = {};
  for (const [name, def] of Object.entries(data.variables)) {
    values[name] = name in saved ? saved[name] : def.defaultValue;
  }
  return values;
}
