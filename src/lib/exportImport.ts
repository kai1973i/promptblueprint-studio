import type { BlueprintData } from '../types';
import { sanitizeBlueprint } from './prompt';

/** Maximum accepted size for an imported blueprint (1 MB). */
export const IMPORT_MAX_BYTES = 1_000_000;

export type ImportResult =
  | { ok: true; data: BlueprintData }
  | { ok: false; error: string };

/** Creates a safe, ASCII-only file name slug from a blueprint title. */
export function slugifyFileName(title: string): string {
  const slug = title
    .toLowerCase()
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/ß/g, 'ss')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
    .replace(/-+$/g, '');
  return slug || 'blueprint';
}

export function exportFileName(title: string): string {
  return `${slugifyFileName(title)}.blueprint.json`;
}

/** Serializes a blueprint in the same format as the Gist file blueprint.json. */
export function serializeBlueprintExport(data: BlueprintData): string {
  return `${JSON.stringify(data, null, 2)}\n`;
}

/**
 * Validates JSON from a file or pasted text and returns clean blueprint data.
 * Accepts UTF-8 with BOM and the blueprint.json format used in Gists.
 */
export function parseBlueprintImport(input: string): ImportResult {
  const text = input.replace(/^\uFEFF/, '').trim();
  if (!text) {
    return {
      ok: false,
      error: 'Die Eingabe ist leer. Wähle eine JSON-Datei oder füge den Inhalt eines Blueprints ein.',
    };
  }
  if (new TextEncoder().encode(text).length > IMPORT_MAX_BYTES) {
    return {
      ok: false,
      error: 'Die Datei ist größer als 1 MB. Blueprint-Dateien sind normalerweise deutlich kleiner.',
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return {
      ok: false,
      error: 'Die Eingabe enthält kein gültiges JSON. Prüfe Klammern, Kommas und Anführungszeichen.',
    };
  }

  const data = sanitizeBlueprint(parsed, 'Importierter Blueprint');
  if (!data) {
    return {
      ok: false,
      error:
        'Das JSON ist kein gültiger Blueprint. Erwartet wird ein Objekt mit dem Feld „blocks“ und den fünf Bausteinen.',
    };
  }
  if (Object.values(data.blocks).every((value) => value.trim() === '')) {
    return {
      ok: false,
      error:
        'Der Blueprint enthält keine Texte in den Bausteinen. Importiere einen Blueprint mit mindestens einem gefüllten Baustein.',
    };
  }
  return { ok: true, data };
}

/** Import never overwrites. Colliding titles get a suffix such as " (Import)". */
export function uniqueImportTitle(title: string, existingTitles: string[]): string {
  const existing = new Set(existingTitles.map((value) => value.trim().toLowerCase()));
  const base = title.trim() || 'Importierter Blueprint';
  if (!existing.has(base.toLowerCase())) return base;

  let candidate = `${base} (Import)`;
  let counter = 2;
  while (existing.has(candidate.toLowerCase())) {
    candidate = `${base} (Import ${counter})`;
    counter += 1;
  }
  return candidate;
}

/** Downloads the blueprint as a formatted .blueprint.json file. */
export function downloadBlueprintJson(data: BlueprintData): void {
  const blob = new Blob([serializeBlueprintExport(data)], {
    type: 'application/json;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = exportFileName(data.title);
  anchor.rel = 'noopener';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
