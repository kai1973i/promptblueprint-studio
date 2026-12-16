import { useMemo, useState } from 'react';
import {
  ArrowRight,
  ArrowUpDown,
  Braces,
  Check,
  ChevronDown,
  CloudOff,
  FilePlus2,
  LayoutTemplate,
  Plus,
  RefreshCw,
  Search,
  SearchX,
  Settings2,
  ShieldCheck,
  Sparkles,
  Trash2,
  TriangleAlert,
  Upload,
  X,
} from 'lucide-react';
import type { Blueprint, BlueprintData, StorageMode, UserInfo } from '../types';
import { errorMessage } from '../lib/errors';
import { BLOCK_KEYS } from '../lib/prompt';
import { categoryStyle, cx, plural } from '../lib/utils';
import { BlueprintCard } from './BlueprintCard';
import { ImportDialog } from './ImportDialog';
import { Modal } from './Modal';

interface DashboardProps {
  blueprints: Blueprint[];
  loading: boolean;
  error: string | null;
  problems: string[];
  mode: StorageMode;
  user?: UserInfo;
  onRefresh: () => void;
  onNew: () => void;
  onFill: (id: string) => void;
  onEdit: (id: string) => void;
  onDuplicate: (id: string) => void;
  onExport: (blueprint: Blueprint) => void;
  onImport: (data: BlueprintData) => Promise<Blueprint>;
  onOpenTemplates: () => void;
  onDelete: (id: string) => Promise<void>;
  onOpenSettings: () => void;
}

type SortKey = 'updated' | 'title' | 'category';

const SPEC_ROWS = [
  { label: 'Rolle', line: 'Du bist ein Senior …' },
  { label: 'Kontext', line: 'Ich arbeite an einem …' },
  { label: 'Aufgabe', line: 'Prüfe den Ausschnitt …' },
  { label: 'Regeln', line: 'Keine erfundenen Fakten' },
  { label: 'Ausgabe', line: 'Markdown mit 3 Teilen' },
];

export function Dashboard({
  blueprints,
  loading,
  error,
  problems,
  mode,
  user,
  onRefresh,
  onNew,
  onFill,
  onEdit,
  onDuplicate,
  onExport,
  onImport,
  onOpenTemplates,
  onDelete,
  onOpenSettings,
}: DashboardProps) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('ALL');
  const [sort, setSort] = useState<SortKey>('updated');
  const [importOpen, setImportOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Blueprint | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const categories = useMemo(() => {
    const counts = new Map<string, number>();
    for (const blueprint of blueprints) {
      const name = blueprint.data.category;
      counts.set(name, (counts.get(name) ?? 0) + 1);
    }
    return Array.from(counts.entries()).sort((a, b) => a[0].localeCompare(b[0], 'de'));
  }, [blueprints]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const list = blueprints.filter((blueprint) => {
      const { data } = blueprint;
      if (category !== 'ALL' && data.category !== category) return false;
      if (!needle) return true;
      const haystack = [
        data.title,
        data.category,
        ...data.tags,
        ...Object.keys(data.variables),
        ...BLOCK_KEYS.map((key) => data.blocks[key]),
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(needle);
    });
    return [...list].sort((a, b) => {
      if (sort === 'title') return a.data.title.localeCompare(b.data.title, 'de');
      if (sort === 'category') {
        return (
          a.data.category.localeCompare(b.data.category, 'de') ||
          a.data.title.localeCompare(b.data.title, 'de')
        );
      }
      return b.updatedAt.localeCompare(a.updatedAt);
    });
  }, [blueprints, query, category, sort]);

  const indexById = useMemo(() => {
    const map = new Map<string, number>();
    blueprints.forEach((blueprint, index) => map.set(blueprint.id, index));
    return map;
  }, [blueprints]);

  const hasFilters = query.trim() !== '' || category !== 'ALL';
  const totalVersions = blueprints.reduce((sum, blueprint) => sum + blueprint.revisionCount, 0);
  const isInitialLoading = loading && blueprints.length === 0;
  const showNewCard = !isInitialLoading && !error && blueprints.length > 0 && !hasFilters;

  const resetFilters = () => {
    setQuery('');
    setCategory('ALL');
  };

  const closeDelete = () => {
    if (deleting) return;
    setDeleteTarget(null);
    setDeleteError(null);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await onDelete(deleteTarget.id);
      setDeleteTarget(null);
    } catch (caught) {
      setDeleteError(errorMessage(caught));
    } finally {
      setDeleting(false);
    }
  };

  const stats = [
    { label: 'Blueprints', value: isInitialLoading ? '–' : String(blueprints.length) },
    { label: 'Kategorien', value: isInitialLoading ? '–' : String(categories.length) },
    { label: 'Versionen', value: isInitialLoading ? '–' : String(totalVersions) },
  ];

  return (
    <div className="mx-auto w-full max-w-[1420px] px-4 pb-16 pt-5 sm:px-7 sm:pt-7 xl:px-10">
      <div className="mb-5 flex items-center justify-between gap-3">
        <p className="hidden font-mono text-[10px] font-medium uppercase tracking-[0.24em] text-muted md:block">
          Studio <span className="mx-1.5 text-line-dark">/</span>
          <span className="text-ink">Bibliothek</span>
        </p>
        <div className="ml-auto flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenSettings}
            className={cx(
              'inline-flex h-10 items-center gap-2 rounded-full border px-3.5 text-[12px] font-bold transition',
              mode === 'demo'
                ? 'border-accent/25 bg-accent/[0.08] text-ink hover:bg-accent/[0.14]'
                : 'border-emerald-700/15 bg-emerald-50 text-emerald-900 hover:bg-emerald-100',
            )}
            title="Speichereinstellungen öffnen"
          >
            <span
              className={cx(
                'h-1.5 w-1.5 rounded-full',
                mode === 'demo' ? 'bg-accent' : 'bg-emerald-600',
              )}
            />
            {mode === 'demo' ? 'Demo-Modus' : user ? `@${user.login}` : 'GitHub Gist'}
            <span className="hidden font-medium text-ink/45 sm:inline">
              {mode === 'demo' ? '· nur lokal' : '· synchron'}
            </span>
            <Settings2 size={13} className="text-ink/40" />
          </button>
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            aria-label="Blueprints neu laden"
            title="Blueprints neu laden"
            className="grid h-10 w-10 place-items-center rounded-full border border-line bg-cream text-ink/70 shadow-card transition hover:border-ink/25 hover:text-ink disabled:opacity-60"
          >
            <RefreshCw size={15} strokeWidth={2.2} className={loading ? 'animate-spin' : ''} />
          </button>
        </div>
      </div>

      <section className="blueprint-grid relative overflow-hidden rounded-[30px] bg-ink px-5 py-7 text-cream shadow-lift sm:px-9 sm:py-10 xl:px-11 xl:py-11">
        <div
          className="pointer-events-none absolute -left-24 -top-28 h-80 w-80 rounded-full bg-[#ff5c2b]/20 blur-[90px]"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -bottom-36 right-12 h-80 w-80 rounded-full bg-lime/[0.08] blur-[100px]"
          aria-hidden="true"
        />
        <div className="relative grid items-center gap-10 xl:grid-cols-[minmax(0,1fr)_360px]">
          <div>
            <p className="inline-flex items-center gap-2.5 rounded-full border border-white/10 bg-white/[0.05] px-3 py-1.5 font-mono text-[9.5px] font-medium uppercase tracking-[0.22em] text-cream/65">
              <span className="relative flex h-1.5 w-1.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-lime opacity-60" />
                <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-lime" />
              </span>
              Dein Prompt-Studio
            </p>

            <h1 className="mt-5 max-w-[660px] text-balance font-display text-[42px] leading-[0.96] tracking-[-0.015em] sm:text-[56px] xl:text-[64px]">
              Gute Prompts beginnen mit einem{' '}
              <span className="relative inline-block italic text-lime">
                Blueprint.
                <svg
                  className="absolute -bottom-1.5 left-0 h-2.5 w-full text-accent"
                  viewBox="0 0 220 12"
                  fill="none"
                  preserveAspectRatio="none"
                  aria-hidden="true"
                >
                  <path
                    d="M3 8.5C45 2.5 115 2 217 6.5"
                    stroke="currentColor"
                    strokeWidth="3.5"
                    strokeLinecap="round"
                  />
                </svg>
              </span>
            </h1>

            <p className="mt-6 max-w-[530px] text-[14.5px] leading-relaxed text-cream/60">
              Entwirf wiederverwendbare Prompt-Vorlagen, fülle sie mit Variablen und kopiere den
              fertigen Prompt in dein KI-Tool. Jede Änderung bleibt als Version erhalten.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-2.5 sm:gap-3">
              <button
                type="button"
                onClick={onNew}
                className="group inline-flex h-12 max-w-full items-center gap-2 rounded-full bg-lime pl-4 pr-1.5 text-[12.5px] font-extrabold text-ink transition duration-200 hover:bg-[#e4fa8b] sm:gap-2.5 sm:pl-5 sm:pr-2 sm:text-[13.5px]"
              >
                <Plus size={17} strokeWidth={2.6} className="shrink-0" />
                <span className="truncate sm:hidden">Neuen Blueprint</span>
                <span className="hidden sm:inline">Neuen Blueprint entwerfen</span>
                <span className="ml-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-full bg-ink text-lime transition-transform duration-200 group-hover:translate-x-0.5 sm:ml-1 sm:h-8 sm:w-8">
                  <ArrowRight size={15} strokeWidth={2.4} />
                </span>
              </button>
              <button
                type="button"
                onClick={onOpenTemplates}
                className="inline-flex h-12 items-center gap-2 rounded-full border border-white/15 bg-white/[0.04] px-4 text-[12.5px] font-bold text-cream transition duration-200 hover:border-white/30 hover:bg-white/[0.09] sm:px-5"
              >
                <LayoutTemplate size={16} strokeWidth={2.1} className="shrink-0 text-lime" />
                Vorlagen entdecken
              </button>
            </div>
            <p className="mt-4 inline-flex max-w-full items-start gap-2 text-[11.5px] font-medium leading-relaxed text-cream/45">
              <ShieldCheck size={15} strokeWidth={2} className="mt-0.5 shrink-0 text-lime/70" />
              <span>
                {mode === 'demo'
                  ? 'Demo-Modus: Daten bleiben in diesem Browser'
                  : 'Jeder Blueprint wird als secret Gist gespeichert'}
              </span>
            </p>

            <dl className="mt-9 grid max-w-[470px] grid-cols-3 gap-2.5 sm:gap-3">
              {stats.map((stat) => (
                <div
                  key={stat.label}
                  className="min-w-0 rounded-2xl border border-white/10 bg-white/[0.04] px-2.5 py-3 backdrop-blur-sm sm:px-4"
                >
                  <dd className="font-display text-[28px] leading-none text-cream sm:text-[34px]">
                    {stat.value}
                  </dd>
                  <dt className="mt-2 whitespace-nowrap font-mono text-[8px] font-medium uppercase tracking-[0.1em] text-cream/45 sm:text-[9.5px] sm:tracking-[0.18em]">
                    {stat.label}
                  </dt>
                </div>
              ))}
            </dl>
          </div>

          <div className="relative hidden min-h-[330px] items-center justify-center xl:flex" aria-hidden="true">
            <div className="absolute h-[292px] w-[292px] rotate-[8deg] rounded-[26px] border border-lime/20 bg-ink-2/70" />
            <div className="absolute h-[292px] w-[292px] -rotate-[5deg] rounded-[26px] border border-cream/10 bg-ink-3/50" />

            <div className="relative w-[318px] rotate-[2.2deg] rounded-[24px] bg-cream p-5 text-ink shadow-[0_34px_60px_-22px_rgba(0,0,0,0.65)]">
              <div className="flex items-center justify-between border-b border-line pb-3">
                <span className="inline-flex items-center gap-2 font-mono text-[9.5px] font-medium uppercase tracking-[0.18em] text-muted">
                  <span className="h-2 w-2 rounded-full bg-accent" />
                  blueprint.json
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[9.5px] font-bold text-emerald-700">
                  <Check size={10} strokeWidth={3} />
                  bereit
                </span>
              </div>

              <div className="mt-3.5 space-y-0.5">
                {SPEC_ROWS.map((row, index) => (
                  <div
                    key={row.label}
                    className="flex items-center gap-2.5 rounded-lg px-1.5 py-[7px]"
                  >
                    <span className="w-4 font-mono text-[9px] text-muted/55">
                      {String(index + 1).padStart(2, '0')}
                    </span>
                    <span className="w-[62px] shrink-0 text-[12.5px] font-bold">{row.label}</span>
                    <span className="min-w-0 flex-1 truncate text-[10.5px] text-muted/75">
                      {row.line}
                    </span>
                    <span className={cx('h-1.5 w-1.5 shrink-0 rounded-full', categoryStyle(row.label).dot)} />
                  </div>
                ))}
              </div>

              <div className="mt-3.5 rounded-xl border border-line/70 bg-paper px-3 py-2.5 font-mono text-[10px] leading-[1.75] text-ink/65">
                Schreibe eine Launch-Story für{' '}
                <span className="rounded bg-accent/15 px-1 py-0.5 font-semibold text-[#c24112]">
                  {'{{channel}}'}
                </span>{' '}
                in maximal{' '}
                <span className="rounded bg-accent/15 px-1 py-0.5 font-semibold text-[#c24112]">
                  {'{{max_words}}'}
                </span>{' '}
                Wörtern.
              </div>

              <div className="mt-3.5 flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 font-mono text-[9.5px] text-muted">
                  <Braces size={12} />
                  7 Variablen
                </span>
                <div className="flex items-center gap-1">
                  <span className="h-1.5 w-1.5 rounded-full bg-line-dark" />
                  <span className="h-1.5 w-1.5 rounded-full bg-line-dark" />
                  <span className="h-1.5 w-1.5 rounded-full bg-accent" />
                </div>
              </div>
            </div>

            <div className="absolute -bottom-2 left-1/2 grid h-[62px] w-[62px] -translate-x-[220px] -rotate-[7deg] place-items-center rounded-[19px] bg-lime text-ink shadow-xl ring-4 ring-ink">
              <Sparkles size={24} strokeWidth={2.1} />
            </div>
            <div className="absolute -right-1 top-4 h-4 w-4 rounded-full bg-accent shadow-[0_0_0_6px_rgba(255,92,43,0.16)]" />
          </div>
        </div>
      </section>

      {problems.length > 0 && (
        <div className="mt-5 flex gap-3 rounded-2xl border border-amber-300/70 bg-amber-50 px-4 py-3.5 text-amber-950">
          <TriangleAlert size={18} strokeWidth={2.1} className="mt-0.5 shrink-0 text-amber-700" />
          <div className="min-w-0">
            <p className="text-[13px] font-bold">
              {plural(problems.length, 'Gist wurde', 'Gists wurden')} übersprungen
            </p>
            <ul className="mt-1.5 space-y-1 text-[12px] leading-relaxed text-amber-900/80">
              {problems.slice(0, 5).map((problem, index) => (
                <li key={`${index}-${problem}`}>{problem}</li>
              ))}
            </ul>
            {problems.length > 5 && (
              <p className="mt-1 text-[11.5px] text-amber-900/65">
                … und {problems.length - 5} weitere.
              </p>
            )}
          </div>
        </div>
      )}

      {error && blueprints.length > 0 && (
        <div className="mt-5 flex flex-wrap items-center gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-[12.5px] font-medium text-red-900">
          <CloudOff size={16} className="shrink-0" />
          <span className="min-w-0 flex-1">Aktualisieren fehlgeschlagen: {error}</span>
          <button
            type="button"
            onClick={onRefresh}
            className="rounded-full border border-red-200 bg-white px-3 py-1.5 text-[11.5px] font-bold text-red-800 transition hover:bg-red-100"
          >
            Erneut versuchen
          </button>
        </div>
      )}

      <section id="bibliothek" className="mt-11 scroll-mt-6">
        <div className="flex flex-col gap-5 2xl:flex-row 2xl:items-end 2xl:justify-between">
          <div>
            <p className="font-mono text-[9.5px] font-medium uppercase tracking-[0.24em] text-muted">
              Bibliothek
            </p>
            <div className="mt-2 flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <h2 className="font-display text-[38px] leading-none tracking-[-0.01em] sm:text-[44px]">
                Deine Blueprints
              </h2>
              <span className="text-[12.5px] font-bold text-muted">
                {hasFilters && blueprints.length > 0
                  ? `${filtered.length} von ${blueprints.length}`
                  : plural(blueprints.length, 'Eintrag', 'Einträge')}
              </span>
            </div>
            <p className="mt-2.5 max-w-[560px] text-[13.5px] leading-relaxed text-muted">
              {mode === 'demo'
                ? 'Öffne einen Blueprint zum Ausfüllen, passe die Bausteine im Editor an oder starte ein neues Gist.'
                : 'Alles, was mit „[PromptBlueprint]“ beginnt, erscheint hier. Änderungen werden direkt in dein Gist geschrieben.'}
            </p>
          </div>

          <div className="flex w-full flex-col gap-2.5 sm:flex-row 2xl:w-auto">
            <div className="relative w-full sm:min-w-0 sm:flex-1 2xl:w-[290px] 2xl:flex-none">
              <Search
                size={16}
                strokeWidth={2.1}
                className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted/70"
              />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Titel, Tag oder Inhalt suchen …"
                aria-label="Blueprints durchsuchen"
                className="h-11 w-full rounded-full border border-line bg-cream pl-10 pr-9 text-[13px] text-ink shadow-card outline-none transition placeholder:text-muted/60 focus:border-ink/35 [&::-webkit-search-cancel-button]:hidden"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="Suche leeren"
                  className="absolute right-3 top-1/2 grid h-6 w-6 -translate-y-1/2 place-items-center rounded-full text-muted transition hover:bg-ink/[0.06] hover:text-ink"
                >
                  <X size={13} strokeWidth={2.4} />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => setImportOpen(true)}
              title="Blueprint aus JSON importieren"
              className="inline-flex h-11 w-full shrink-0 items-center justify-center gap-2 rounded-full border border-line bg-cream px-4 text-[12.5px] font-semibold text-ink shadow-card transition hover:border-ink/25 focus:border-ink/35 sm:w-auto"
            >
              <Upload size={15} strokeWidth={2.2} className="text-muted/80" />
              Importieren
            </button>

            <label className="relative inline-flex shrink-0 items-center">
              <span className="sr-only">Sortierung</span>
              <ArrowUpDown
                size={14}
                strokeWidth={2.1}
                className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted/70"
              />
              <select
                value={sort}
                onChange={(event) => setSort(event.target.value as SortKey)}
                className="h-11 w-full appearance-none rounded-full border border-line bg-cream pl-10 pr-10 text-[12.5px] font-semibold text-ink/80 shadow-card outline-none transition hover:border-ink/25 focus:border-ink/35 sm:w-[184px]"
              >
                <option value="updated">Zuletzt geändert</option>
                <option value="title">Titel A–Z</option>
                <option value="category">Kategorie</option>
              </select>
              <ChevronDown
                size={14}
                strokeWidth={2.1}
                className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-muted/70"
              />
            </label>
          </div>
        </div>

        {categories.length > 0 && (
          <div className="mt-6 flex flex-wrap items-center gap-2" role="group" aria-label="Nach Kategorie filtern">
            <button
              type="button"
              onClick={() => setCategory('ALL')}
              aria-pressed={category === 'ALL'}
              className={cx(
                'inline-flex h-9 items-center gap-2 rounded-full border px-3.5 text-[12px] font-bold transition',
                category === 'ALL'
                  ? 'border-ink bg-ink text-cream'
                  : 'border-line bg-cream text-ink/65 hover:border-ink/25 hover:text-ink',
              )}
            >
              Alle
              <span
                className={cx(
                  'font-mono text-[10.5px] font-medium',
                  category === 'ALL' ? 'text-cream/60' : 'text-muted/60',
                )}
              >
                {blueprints.length}
              </span>
            </button>
            {categories.map(([name, count]) => {
              const active = category === name;
              return (
                <button
                  key={name}
                  type="button"
                  onClick={() => setCategory(name)}
                  aria-pressed={active}
                  className={cx(
                    'inline-flex h-9 items-center gap-2 rounded-full border px-3.5 text-[12px] font-bold transition',
                    active
                      ? 'border-ink bg-ink text-cream'
                      : 'border-line bg-cream text-ink/65 hover:border-ink/25 hover:text-ink',
                  )}
                >
                  <span className={cx('h-1.5 w-1.5 rounded-full', categoryStyle(name).dot)} />
                  {name}
                  <span
                    className={cx(
                      'font-mono text-[10.5px] font-medium',
                      active ? 'text-cream/60' : 'text-muted/60',
                    )}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
            {hasFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="ml-1 inline-flex h-9 items-center gap-1.5 rounded-full px-2.5 text-[12px] font-bold text-muted underline decoration-line-dark underline-offset-4 transition hover:text-ink"
              >
                <X size={13} strokeWidth={2.4} />
                Filter zurücksetzen
              </button>
            )}
          </div>
        )}

        <div className="mt-6">
          {isInitialLoading && (
            <div className="grid gap-5 md:grid-cols-2 wide:grid-cols-3" aria-busy="true" aria-label="Blueprints werden geladen">
              {[0, 1, 2].map((item) => (
                <div
                  key={item}
                  className="animate-pulse rounded-[26px] border border-line bg-cream p-6"
                >
                  <div className="flex items-center justify-between">
                    <div className="h-6 w-24 rounded-full bg-paper" />
                    <div className="h-3 w-12 rounded bg-paper" />
                  </div>
                  <div className="mt-6 h-8 w-4/5 rounded-lg bg-paper" />
                  <div className="mt-2.5 h-8 w-3/5 rounded-lg bg-paper" />
                  <div className="mt-5 space-y-2">
                    <div className="h-3.5 w-full rounded bg-paper" />
                    <div className="h-3.5 w-11/12 rounded bg-paper" />
                    <div className="h-3.5 w-2/3 rounded bg-paper" />
                  </div>
                  <div className="mt-6 flex gap-2">
                    <div className="h-5 w-20 rounded bg-paper" />
                    <div className="h-5 w-24 rounded bg-paper" />
                  </div>
                  <div className="mt-7 flex gap-2 border-t border-line/70 pt-4">
                    <div className="h-11 flex-1 rounded-xl bg-paper" />
                    <div className="h-11 w-11 rounded-xl bg-paper" />
                    <div className="h-11 w-11 rounded-xl bg-paper" />
                    <div className="h-11 w-11 rounded-xl bg-paper" />
                  </div>
                </div>
              ))}
            </div>
          )}

          {error && blueprints.length === 0 && !loading && (
            <div className="rounded-[28px] border border-red-200 bg-red-50/70 px-6 py-12 text-center">
              <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl border border-red-100 bg-red-100 text-red-700">
                <CloudOff size={24} strokeWidth={2} />
              </div>
              <h3 className="mt-4 font-display text-[32px] leading-tight">
                Bibliothek konnte nicht geladen werden
              </h3>
              <p role="alert" className="mx-auto mt-2 max-w-lg text-sm leading-relaxed text-red-900/75">
                {error}
              </p>
              <div className="mt-6 flex flex-wrap justify-center gap-2">
                <button
                  type="button"
                  onClick={onRefresh}
                  className="inline-flex h-11 items-center gap-2 rounded-full bg-ink px-5 text-[12.5px] font-bold text-cream transition hover:bg-ink-2"
                >
                  <RefreshCw size={15} strokeWidth={2.2} />
                  Erneut versuchen
                </button>
                <button
                  type="button"
                  onClick={onOpenSettings}
                  className="inline-flex h-11 items-center gap-2 rounded-full border border-line bg-cream px-5 text-[12.5px] font-bold text-ink transition hover:border-ink/25"
                >
                  <Settings2 size={15} strokeWidth={2.1} />
                  Einstellungen öffnen
                </button>
              </div>
            </div>
          )}

          {!isInitialLoading && !error && blueprints.length === 0 && (
            <div className="blueprint-grid-faint rounded-[28px] border border-dashed border-ink/20 bg-cream/60 px-6 py-16 text-center">
              <div className="mx-auto grid h-16 w-16 place-items-center rounded-[22px] border border-ink/10 bg-cream text-ink shadow-card">
                <FilePlus2 size={27} strokeWidth={1.9} />
              </div>
              <h3 className="mt-5 font-display text-[36px] leading-tight">Dein Studio ist noch leer.</h3>
              <p className="mx-auto mt-2.5 max-w-md text-sm leading-relaxed text-muted">
                {mode === 'demo'
                  ? 'Entwirf deinen ersten Prompt-Blueprint. Im Demo-Modus wird alles lokal in diesem Browser gespeichert.'
                  : 'Entwirf deinen ersten Prompt-Blueprint. Er wird als eigener secret Gist in deinem GitHub-Konto angelegt.'}
              </p>
              <div className="mt-6 flex flex-wrap justify-center gap-2">
                <button
                  type="button"
                  onClick={onNew}
                  className="inline-flex h-12 items-center gap-2.5 rounded-full bg-ink px-6 text-[13px] font-bold text-cream transition hover:bg-ink-2"
                >
                  <Plus size={17} strokeWidth={2.5} />
                  Ersten Blueprint entwerfen
                </button>
                <button
                  type="button"
                  onClick={onOpenTemplates}
                  className="inline-flex h-12 items-center gap-2.5 rounded-full border border-line bg-cream px-5 text-[13px] font-bold text-ink transition hover:border-ink/25"
                >
                  <LayoutTemplate size={17} strokeWidth={2.1} className="text-accent" />
                  Vorlagen entdecken
                </button>
              </div>
            </div>
          )}

          {!isInitialLoading && !error && blueprints.length > 0 && filtered.length === 0 && (
            <div className="rounded-[28px] border border-dashed border-ink/20 bg-cream/60 px-6 py-14 text-center">
              <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl border border-ink/10 bg-cream text-muted shadow-card">
                <SearchX size={24} strokeWidth={1.9} />
              </div>
              <h3 className="mt-4 font-display text-[32px] leading-tight">
                Keine Blueprints gefunden
              </h3>
              <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted">
                {query.trim()
                  ? `Für „${query.trim()}“ gibt es mit diesen Filtern keinen Treffer.`
                  : 'In dieser Kategorie gibt es noch keine Blueprints.'}{' '}
                Setze die Filter zurück oder entwirf etwas Neues.
              </p>
              <div className="mt-6 flex flex-wrap justify-center gap-2">
                <button
                  type="button"
                  onClick={resetFilters}
                  className="inline-flex h-11 items-center gap-2 rounded-full border border-line bg-cream px-5 text-[12.5px] font-bold text-ink transition hover:border-ink/25"
                >
                  <X size={15} strokeWidth={2.3} />
                  Filter zurücksetzen
                </button>
                <button
                  type="button"
                  onClick={onNew}
                  className="inline-flex h-11 items-center gap-2 rounded-full bg-ink px-5 text-[12.5px] font-bold text-cream transition hover:bg-ink-2"
                >
                  <Plus size={16} strokeWidth={2.4} />
                  Neuer Blueprint
                </button>
              </div>
            </div>
          )}

          {!isInitialLoading && !error && filtered.length > 0 && (
            <div className="grid gap-5 md:grid-cols-2 wide:grid-cols-3">
              {filtered.map((blueprint, index) => (
                <div
                  key={blueprint.id}
                  className="flex min-w-0 animate-fade-up"
                  style={{ animationDelay: `${Math.min(index, 5) * 55}ms` }}
                >
                  <div className="flex w-full min-w-0">
                    <BlueprintCard
                      blueprint={blueprint}
                      index={indexById.get(blueprint.id) ?? index}
                      onFill={onFill}
                      onEdit={onEdit}
                      onDuplicate={onDuplicate}
                      onExport={onExport}
                      onDelete={(target) => {
                        setDeleteError(null);
                        setDeleteTarget(target);
                      }}
                    />
                  </div>
                </div>
              ))}

              {showNewCard && (
                <button
                  type="button"
                  onClick={onNew}
                  className="group flex min-h-[330px] animate-fade-up flex-col items-center justify-center rounded-[26px] border border-dashed border-ink/20 bg-transparent p-8 text-center transition duration-300 hover:border-ink/40 hover:bg-cream/70"
                >
                  <span className="grid h-12 w-12 place-items-center rounded-2xl border border-ink/15 bg-cream text-ink transition duration-300 group-hover:border-lime group-hover:bg-lime">
                    <Plus size={21} strokeWidth={2.2} />
                  </span>
                  <span className="mt-4 font-display text-[28px] leading-none">Neuer Blueprint</span>
                  <span className="mt-2 max-w-[230px] text-[13px] leading-relaxed text-muted">
                    Von null entwerfen oder ein bestehendes Muster adaptieren.
                  </span>
                </button>
              )}
            </div>
          )}
        </div>
      </section>

      <Modal
        open={deleteTarget !== null}
        onClose={closeDelete}
        labelledBy="delete-dialog-title"
        className="max-w-md"
      >
        <div className="p-6 sm:p-7">
          <div className="grid h-12 w-12 place-items-center rounded-2xl border border-red-100 bg-red-50 text-red-600">
            <Trash2 size={20} strokeWidth={2.1} />
          </div>
          <h2 id="delete-dialog-title" className="mt-5 font-display text-[32px] leading-none">
            Blueprint löschen?
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-muted">
            „<strong className="font-bold text-ink">{deleteTarget?.data.title}</strong>“ wird{' '}
            {mode === 'gist'
              ? 'mit allen Versionen aus deinem GitHub-Konto gelöscht. Das Gist wird dauerhaft entfernt.'
              : 'mit allen Versionen aus dem Demo-Speicher dieses Browsers gelöscht.'}{' '}
            Dieser Schritt lässt sich nicht rückgängig machen. Auch die lokalen Labor-Daten zu
            diesem Blueprint (Testfälle, Variante B, gespeicherte Läufe) werden von diesem Gerät
            entfernt.
          </p>
          {deleteError && (
            <p
              role="alert"
              className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-[12.5px] leading-relaxed text-red-800"
            >
              {deleteError}
            </p>
          )}
          <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={closeDelete}
              disabled={deleting}
              className="inline-flex h-11 items-center justify-center rounded-full border border-line bg-cream px-5 text-[12.5px] font-bold text-ink transition hover:border-ink/25 disabled:opacity-60"
            >
              Abbrechen
            </button>
            <button
              type="button"
              onClick={handleConfirmDelete}
              disabled={deleting}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-[#b42318] px-5 text-[12.5px] font-bold text-white transition hover:bg-[#991b12] disabled:opacity-70"
            >
              <Trash2 size={15} strokeWidth={2.2} />
              {deleting ? 'Wird gelöscht …' : 'Endgültig löschen'}
            </button>
          </div>
        </div>
      </Modal>

      <ImportDialog
        open={importOpen}
        existingTitles={blueprints.map((blueprint) => blueprint.data.title)}
        onClose={() => setImportOpen(false)}
        onImport={onImport}
      />
    </div>
  );
}
