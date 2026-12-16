import { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Blocks,
  Braces,
  Check,
  LayoutTemplate,
  Search,
  SearchX,
  Sparkles,
  X,
} from 'lucide-react';
import { TEMPLATES, TEMPLATE_CATEGORIES, type BlueprintTemplate } from '../data/templates';
import { BLOCK_KEYS, extractVariables } from '../lib/prompt';
import { categoryStyle, cx, excerpt, plural } from '../lib/utils';

interface TemplateGalleryProps {
  onUseTemplate: (templateId: string) => void;
}

interface TemplateCardProps {
  template: BlueprintTemplate;
  index: number;
  onUseTemplate: (templateId: string) => void;
}

function TemplateCard({ template, index, onUseTemplate }: TemplateCardProps) {
  const style = categoryStyle(template.category);
  const variableNames = Object.keys(template.variables);
  const filledBlocks = BLOCK_KEYS.filter((key) => template.blocks[key].trim() !== '').length;
  const visibleVariables = variableNames.slice(0, 3);
  const extraVariables = variableNames.length - visibleVariables.length;
  const taskPreview = excerpt(
    template.blocks.task || template.blocks.role || template.blocks.context,
    150,
  );

  return (
    <article className="group flex w-full min-w-0 animate-fade-up flex-col rounded-[26px] border border-line bg-cream p-5 shadow-card transition duration-300 hover:-translate-y-1 hover:border-ink/20 hover:shadow-lift sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <span
          className={cx(
            'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold',
            style.chip,
          )}
        >
          <span className={cx('h-1.5 w-1.5 rounded-full', style.dot)} />
          {template.category}
        </span>
        <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.18em] text-muted/65">
          <Sparkles size={11} strokeWidth={2.1} className="text-accent" />
          T—{String(index + 1).padStart(2, '0')}
        </span>
      </div>

      <h3 className="mt-4 break-words font-display text-[28px] leading-[1.07] tracking-[-0.01em] text-ink transition-colors duration-200 group-hover:text-[#c24112] sm:text-[30px]">
        {template.title}
      </h3>
      <p className="mt-2.5 text-[13px] leading-relaxed text-muted">{template.summary}</p>

      <div className="mt-4 rounded-2xl border border-line/75 bg-paper/55 p-3.5">
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-[9px] font-medium uppercase tracking-[0.18em] text-muted">
            Aufgabe
          </span>
          <span className="inline-flex items-center gap-1 font-mono text-[9px] uppercase tracking-[0.14em] text-muted/55">
            <Check size={10} strokeWidth={2.8} className="text-emerald-600" />
            {plural(filledBlocks, 'Baustein', 'Bausteine')}
          </span>
        </div>
        <p className="mt-2 line-clamp-3 font-mono text-[10.5px] leading-[1.8] text-ink/65">
          {taskPreview}
        </p>
      </div>

      <div className="mt-4 flex min-h-[28px] flex-wrap items-center gap-1.5" aria-label="Variablen">
        {visibleVariables.map((name) => (
          <span
            key={name}
            className="rounded-md bg-accent/[0.08] px-2 py-0.5 font-mono text-[10px] font-medium text-[#a83a12]"
          >
            {`{{${name}}}`}
          </span>
        ))}
        {extraVariables > 0 && (
          <span className="px-1 font-mono text-[10px] text-muted/70">+{extraVariables}</span>
        )}
      </div>

      <div className="mt-4 flex-1" />

      <div className="flex items-center justify-between gap-3 border-t border-line/80 pt-4 text-[11.5px] font-semibold text-muted">
        <span className="inline-flex items-center gap-1.5">
          <Blocks size={14} strokeWidth={2.1} />
          {plural(filledBlocks, 'Baustein', 'Bausteine')}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Braces size={14} strokeWidth={2.1} />
          {plural(variableNames.length, 'Variable', 'Variablen')}
        </span>
      </div>

      <button
        type="button"
        onClick={() => onUseTemplate(template.id)}
        aria-label={`${template.title} als Entwurf öffnen`}
        className="group/cta mt-4 flex h-11 w-full items-center justify-between gap-2 rounded-xl bg-ink px-4 text-[12.5px] font-bold text-cream transition duration-200 hover:bg-ink-2"
      >
        <span className="min-w-0 truncate text-left">Als Entwurf öffnen</span>
        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-white/[0.08] text-lime transition duration-200 group-hover/cta:bg-lime group-hover/cta:text-ink">
          <ArrowUpRight size={15} strokeWidth={2.3} />
        </span>
      </button>
    </article>
  );
}

const HOW_IT_WORKS = [
  {
    title: 'Vorlage wählen',
    text: 'Zwölf kuratierte Blueprints aus sechs Bereichen, alle mit beschriebenen Variablen.',
  },
  {
    title: 'Als Entwurf öffnen',
    text: 'Die Vorlage startet im Editor als Kopie. Passe Rolle, Aufgabe und Regeln an deinen Fall an.',
  },
  {
    title: 'Speichern und ausfüllen',
    text: 'Speichere sie in deiner Bibliothek. Danach kannst du sie ausfüllen, versionieren und exportieren.',
  },
];

export function TemplateGallery({ onUseTemplate }: TemplateGalleryProps) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('ALL');

  const categoryCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const template of TEMPLATES) {
      counts.set(template.category, (counts.get(template.category) ?? 0) + 1);
    }
    return counts;
  }, []);

  const templateNumber = useMemo(() => {
    const map = new Map<string, number>();
    TEMPLATES.forEach((template, index) => map.set(template.id, index));
    return map;
  }, []);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return TEMPLATES.filter((template) => {
      if (category !== 'ALL' && template.category !== category) return false;
      if (!needle) return true;
      const haystack = [
        template.title,
        template.summary,
        template.category,
        ...template.tags,
        ...BLOCK_KEYS.map((key) => template.blocks[key]),
        ...extractVariables(template.blocks),
        ...Object.values(template.variables).map((variable) => variable.description),
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(needle);
    });
  }, [query, category]);

  const hasFilters = query.trim() !== '' || category !== 'ALL';
  const resetFilters = () => {
    setQuery('');
    setCategory('ALL');
  };

  return (
    <div className="mx-auto w-full max-w-[1420px] px-4 pb-16 pt-5 sm:px-7 sm:pt-7 xl:px-10">
      <div className="mb-5 flex items-center justify-between gap-3">
        <p className="hidden font-mono text-[10px] font-medium uppercase tracking-[0.24em] text-muted md:block">
          Studio <span className="mx-1.5 text-line-dark">/</span>
          <span className="text-ink">Vorlagen</span>
        </p>
        <div className="ml-auto flex items-center gap-2">
          <span className="inline-flex h-10 items-center gap-2 rounded-full border border-ink/10 bg-cream px-3.5 text-[12px] font-bold text-ink shadow-card">
            <LayoutTemplate size={14} strokeWidth={2.1} className="text-accent" />
            Kuratierte Auswahl
            <span className="font-mono text-[10.5px] font-medium text-muted">
              {TEMPLATES.length}
            </span>
          </span>
        </div>
      </div>

      <section className="blueprint-grid-faint relative overflow-hidden rounded-[30px] border border-line bg-cream px-5 py-8 shadow-card sm:px-9 sm:py-10 xl:px-11 xl:py-11">
        <div
          className="pointer-events-none absolute -right-24 -top-28 h-80 w-80 rounded-full bg-lime/50 blur-[90px]"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -bottom-28 left-1/4 h-64 w-64 rounded-full bg-accent/[0.08] blur-[80px]"
          aria-hidden="true"
        />
        <div className="relative grid items-end gap-8 xl:grid-cols-[minmax(0,1fr)_350px]">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full border border-ink/10 bg-cream/80 px-3 py-1.5 font-mono text-[9.5px] font-medium uppercase tracking-[0.22em] text-muted backdrop-blur-sm">
              <Sparkles size={12} strokeWidth={2.1} className="text-accent" />
              Vorlagen-Galerie
            </p>
            <h1 className="mt-5 max-w-[720px] text-balance font-display text-[40px] leading-[0.97] tracking-[-0.015em] text-ink sm:text-[54px] xl:text-[60px]">
              Starte nicht bei null.{' '}
              <span className="italic text-[#c24112]">Starte mit Struktur.</span>
            </h1>
            <p className="mt-5 max-w-[560px] text-[14.5px] leading-relaxed text-muted">
              Jede Vorlage ist ein fertig durchdachter Prompt-Blueprint: mit Rolle, Kontext,
              Aufgabe, klaren Regeln und Ausgabeformat. Öffne sie als Entwurf und passe sie in
              wenigen Minuten an deinen Fall an.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-[11.5px] font-semibold text-muted">
              <span className="inline-flex items-center gap-1.5">
                <span className="grid h-5 w-5 place-items-center rounded-full bg-ink text-lime">
                  <Check size={11} strokeWidth={2.8} />
                </span>
                {plural(TEMPLATES.length, 'Vorlage', 'Vorlagen')}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="grid h-5 w-5 place-items-center rounded-full bg-ink text-lime">
                  <Check size={11} strokeWidth={2.8} />
                </span>
                {plural(TEMPLATE_CATEGORIES.length, 'Kategorie', 'Kategorien')}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="grid h-5 w-5 place-items-center rounded-full bg-ink text-lime">
                  <Check size={11} strokeWidth={2.8} />
                </span>
                Alle fünf Bausteine
              </span>
            </div>
          </div>

          <div className="blueprint-grid relative rounded-[24px] border border-white/10 bg-ink p-5 text-cream shadow-lift sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <p className="text-[13px] font-extrabold">So funktioniert es</p>
              <span className="font-mono text-[9.5px] uppercase tracking-[0.18em] text-cream/40">
                3 Schritte
              </span>
            </div>
            <ol className="mt-4 space-y-3.5">
              {HOW_IT_WORKS.map((step, index) => (
                <li key={step.title} className="flex items-start gap-3">
                  <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-lime font-mono text-[10.5px] font-bold text-ink">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <div className="min-w-0">
                    <p className="text-[12.5px] font-bold text-cream">{step.title}</p>
                    <p className="mt-0.5 text-[11.5px] leading-relaxed text-cream/55">
                      {step.text}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      <section className="mt-10" aria-labelledby="template-collection-heading">
        <div className="flex flex-col gap-5 xl:flex-row xl:items-end xl:justify-between">
          <div>
            <p className="font-mono text-[9.5px] font-medium uppercase tracking-[0.24em] text-muted">
              Kuratierte Sammlung
            </p>
            <div className="mt-2 flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <h2
                id="template-collection-heading"
                className="font-display text-[38px] leading-none tracking-[-0.01em] sm:text-[44px]"
              >
                Vorlage finden
              </h2>
              <span className="text-[12.5px] font-bold text-muted">
                {hasFilters
                  ? `${filtered.length} von ${TEMPLATES.length}`
                  : plural(TEMPLATES.length, 'Vorlage', 'Vorlagen')}
              </span>
            </div>
            <p className="mt-2.5 max-w-[580px] text-[13.5px] leading-relaxed text-muted">
              Filtere nach Bereich oder suche nach Thema, Aufgabe oder Variable. Die Vorlagen
              bleiben unverändert; deine Anpassungen landen in deinem eigenen Blueprint.
            </p>
          </div>

          <div className="relative w-full xl:w-[320px]">
            <Search
              size={16}
              strokeWidth={2.1}
              className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted/70"
            />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Vorlagen durchsuchen …"
              aria-label="Vorlagen durchsuchen"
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
        </div>

        <div
          className="mt-6 flex flex-wrap items-center gap-2"
          role="group"
          aria-label="Vorlagen nach Kategorie filtern"
        >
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
              {TEMPLATES.length}
            </span>
          </button>
          {TEMPLATE_CATEGORIES.map((name) => {
            const active = category === name;
            const count = categoryCounts.get(name) ?? 0;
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

        <div className="mt-6">
          {filtered.length > 0 ? (
            <div className="grid gap-5 md:grid-cols-2 wide:grid-cols-3">
              {filtered.map((template, index) => (
                <div
                  key={template.id}
                  className="flex min-w-0"
                  style={{ animationDelay: `${Math.min(index, 5) * 55}ms` }}
                >
                  <TemplateCard
                    template={template}
                    index={templateNumber.get(template.id) ?? index}
                    onUseTemplate={onUseTemplate}
                  />
                </div>
              ))}
            </div>
          ) : (
            <div className="rounded-[28px] border border-dashed border-ink/20 bg-cream/60 px-6 py-14 text-center">
              <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl border border-ink/10 bg-cream text-muted shadow-card">
                <SearchX size={24} strokeWidth={1.9} />
              </div>
              <h3 className="mt-4 font-display text-[32px] leading-tight">
                Keine Vorlage gefunden
              </h3>
              <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted">
                {query.trim()
                  ? `Für „${query.trim()}“ gibt es mit diesen Filtern keinen Treffer.`
                  : 'In diesem Bereich gibt es noch keine Vorlage.'}{' '}
                Setze die Filter zurück oder öffne die ganze Sammlung.
              </p>
              <button
                type="button"
                onClick={resetFilters}
                className="mt-6 inline-flex h-11 items-center gap-2 rounded-full bg-ink px-5 text-[12.5px] font-bold text-cream transition hover:bg-ink-2"
              >
                <X size={15} strokeWidth={2.3} />
                Filter zurücksetzen
              </button>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
