export function cx(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(' ');
}

export function uid(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`;
  }
  return `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

export function daysAgo(days: number, hours = 0): string {
  return new Date(Date.now() - days * 86_400_000 - hours * 3_600_000).toISOString();
}

const dateFormatter = new Intl.DateTimeFormat('de-DE', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
});

const dateTimeFormatter = new Intl.DateTimeFormat('de-DE', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

export function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return dateFormatter.format(date);
}

export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return dateTimeFormatter.format(date) + ' Uhr';
}

export function formatRelative(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  const diffSeconds = Math.round((date.getTime() - Date.now()) / 1000);
  const formatter = new Intl.RelativeTimeFormat('de-DE', { numeric: 'auto' });
  const abs = Math.abs(diffSeconds);
  if (abs < 60) return formatter.format(diffSeconds, 'second');
  if (abs < 3600) return formatter.format(Math.round(diffSeconds / 60), 'minute');
  if (abs < 86400) return formatter.format(Math.round(diffSeconds / 3600), 'hour');
  if (abs < 86400 * 30) return formatter.format(Math.round(diffSeconds / 86400), 'day');
  if (abs < 86400 * 365) return formatter.format(Math.round(diffSeconds / (86400 * 30)), 'month');
  return formatter.format(Math.round(diffSeconds / (86400 * 365)), 'year');
}

export function excerpt(text: string, length = 150): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= length) return clean;
  return clean.slice(0, length).trimEnd() + '…';
}

export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

export function estimateTokens(text: string): number {
  if (!text.trim()) return 0;
  return Math.max(1, Math.ceil(text.length / 4));
}

export function plural(count: number, singular: string, pluralForm: string): string {
  return `${count} ${count === 1 ? singular : pluralForm}`;
}

export interface CategoryStyle {
  chip: string;
  dot: string;
  soft: string;
}

const CATEGORY_STYLES: Record<string, CategoryStyle> = {
  coding: {
    chip: 'border-blue-200 bg-blue-50 text-blue-800',
    dot: 'bg-blue-600',
    soft: 'bg-blue-600',
  },
  marketing: {
    chip: 'border-orange-200 bg-orange-50 text-orange-800',
    dot: 'bg-[#FF5C2B]',
    soft: 'bg-[#FF5C2B]',
  },
  analyse: {
    chip: 'border-emerald-200 bg-emerald-50 text-emerald-800',
    dot: 'bg-emerald-600',
    soft: 'bg-emerald-600',
  },
  content: {
    chip: 'border-violet-200 bg-violet-50 text-violet-800',
    dot: 'bg-violet-600',
    soft: 'bg-violet-600',
  },
  vertrieb: {
    chip: 'border-rose-200 bg-rose-50 text-rose-800',
    dot: 'bg-rose-600',
    soft: 'bg-rose-600',
  },
  produkt: {
    chip: 'border-cyan-200 bg-cyan-50 text-cyan-800',
    dot: 'bg-cyan-600',
    soft: 'bg-cyan-600',
  },
};

const FALLBACK_STYLES: CategoryStyle[] = [
  { chip: 'border-stone-300 bg-stone-100 text-stone-800', dot: 'bg-stone-600', soft: 'bg-stone-600' },
  { chip: 'border-amber-200 bg-amber-50 text-amber-900', dot: 'bg-amber-600', soft: 'bg-amber-600' },
  { chip: 'border-teal-200 bg-teal-50 text-teal-800', dot: 'bg-teal-600', soft: 'bg-teal-600' },
  { chip: 'border-indigo-200 bg-indigo-50 text-indigo-800', dot: 'bg-indigo-600', soft: 'bg-indigo-600' },
];

export function categoryStyle(category: string): CategoryStyle {
  const key = category.trim().toLowerCase();
  if (CATEGORY_STYLES[key]) return CATEGORY_STYLES[key];
  let hash = 0;
  for (let index = 0; index < key.length; index += 1) {
    hash = (hash * 31 + key.charCodeAt(index)) >>> 0;
  }
  return FALLBACK_STYLES[hash % FALLBACK_STYLES.length];
}

export const CATEGORY_SUGGESTIONS = [
  'Coding',
  'Marketing',
  'Analyse',
  'Content',
  'Vertrieb',
  'Produkt',
];

export async function mapWithConcurrency<T, R>(
  items: T[],
  limit: number,
  worker: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let cursor = 0;
  const run = async () => {
    while (cursor < items.length) {
      const index = cursor;
      cursor += 1;
      results[index] = await worker(items[index], index);
    }
  };
  const workerCount = Math.max(1, Math.min(limit, items.length));
  await Promise.all(Array.from({ length: workerCount }, () => run()));
  return results;
}
