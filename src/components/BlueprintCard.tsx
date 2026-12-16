import { ArrowUpRight, Braces, Clock, Copy, Download, History, Pencil, Trash2 } from 'lucide-react';
import type { Blueprint } from '../types';
import { categoryStyle, cx, excerpt, formatDateTime, formatRelative, plural } from '../lib/utils';

interface BlueprintCardProps {
  blueprint: Blueprint;
  index: number;
  onFill: (id: string) => void;
  onEdit: (id: string) => void;
  onDuplicate: (id: string) => void;
  onExport: (blueprint: Blueprint) => void;
  onDelete: (blueprint: Blueprint) => void;
}

const iconButtonClass =
  'grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-line bg-transparent text-ink/60 transition duration-200 hover:border-ink/25 hover:bg-paper hover:text-ink sm:h-11 sm:w-11';

export function BlueprintCard({
  blueprint,
  index,
  onFill,
  onEdit,
  onDuplicate,
  onExport,
  onDelete,
}: BlueprintCardProps) {
  const { data } = blueprint;
  const style = categoryStyle(data.category);
  const variableCount = Object.keys(data.variables).length;
  const rawExcerpt = data.blocks.task || data.blocks.role || data.blocks.context;
  const excerptText = rawExcerpt
    ? excerpt(rawExcerpt, 165)
    : 'Noch keine Aufgabe hinterlegt. Öffne den Blueprint und ergänze die fehlenden Bausteine.';
  const visibleTags = data.tags.slice(0, 3);
  const extraTags = data.tags.length - visibleTags.length;

  return (
    <article className="group relative flex w-full min-w-0 animate-fade-up flex-col overflow-hidden rounded-[26px] border border-line bg-cream p-4 shadow-card transition duration-300 hover:-translate-y-1 hover:border-ink/20 hover:shadow-lift sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <span
          className={cx(
            'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold',
            style.chip,
          )}
        >
          <span className={cx('h-1.5 w-1.5 rounded-full', style.dot)} />
          {data.category}
        </span>
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={() => onExport(blueprint)}
            aria-label={`${data.title} als JSON exportieren`}
            title="Als JSON exportieren"
            className="grid h-8 w-8 place-items-center rounded-full text-muted/60 transition hover:bg-paper hover:text-ink"
          >
            <Download size={14} strokeWidth={2.1} />
          </button>
          <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted/65">
            BP—{String(index + 1).padStart(2, '0')}
          </span>
        </div>
      </div>

      <button
        type="button"
        onClick={() => onFill(blueprint.id)}
        className="mt-5 rounded-sm text-left"
        title={`${data.title} ausfüllen`}
      >
        <h3 className="font-display text-[29px] leading-[1.06] tracking-[-0.01em] text-ink transition-colors duration-200 group-hover:text-[#c24112] sm:text-[31px]">
          {data.title}
        </h3>
      </button>

      <p className="mt-3 line-clamp-3 text-[13.5px] leading-relaxed text-muted">{excerptText}</p>

      <div className="mt-4 flex min-h-6 flex-wrap items-center gap-1.5">
        {visibleTags.map((tag) => (
          <span
            key={tag}
            className="rounded-md border border-line/80 bg-paper/70 px-2 py-0.5 font-mono text-[10px] font-medium lowercase tracking-[0.02em] text-ink/60"
          >
            #{tag}
          </span>
        ))}
        {extraTags > 0 && (
          <span className="px-1 font-mono text-[10px] text-muted/70">+{extraTags}</span>
        )}
      </div>

      <div className="mt-5 flex-1" />

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-line/80 pt-4 text-[11.5px] font-semibold text-muted">
        <span className="inline-flex items-center gap-1.5" title={`${plural(variableCount, 'Variable', 'Variablen')}`}>
          <Braces size={14} strokeWidth={2.1} />
          {plural(variableCount, 'Variable', 'Variablen')}
        </span>
        <span className="inline-flex items-center gap-1.5" title={`${plural(blueprint.revisionCount, 'gespeicherte Version', 'gespeicherte Versionen')}`}>
          <History size={14} strokeWidth={2.1} />
          {plural(blueprint.revisionCount, 'Version', 'Versionen')}
        </span>
        <span
          className="ml-auto inline-flex items-center gap-1.5 whitespace-nowrap"
          title={`Zuletzt geändert: ${formatDateTime(blueprint.updatedAt)}`}
        >
          <Clock size={13} strokeWidth={2.1} />
          {formatRelative(blueprint.updatedAt)}
        </span>
      </div>

      <div className="mt-4 flex items-center gap-1.5 sm:gap-2">
        <button
          type="button"
          onClick={() => onFill(blueprint.id)}
          aria-label={`${data.title} ausfüllen`}
          className="group/cta flex h-10 min-w-0 flex-1 items-center justify-between gap-1 rounded-xl bg-ink px-3 text-[12.5px] font-bold text-cream transition duration-200 hover:bg-ink-2 sm:h-11 sm:px-4 sm:text-[13px]"
        >
          Ausfüllen
          <ArrowUpRight
            size={16}
            strokeWidth={2.3}
            className="transition-transform duration-200 group-hover/cta:-translate-y-0.5 group-hover/cta:translate-x-0.5"
          />
        </button>
        <button
          type="button"
          onClick={() => onEdit(blueprint.id)}
          className={iconButtonClass}
          aria-label={`${data.title} bearbeiten`}
          title="Bearbeiten"
        >
          <Pencil size={16} strokeWidth={2} />
        </button>
        <button
          type="button"
          onClick={() => onDuplicate(blueprint.id)}
          className={iconButtonClass}
          aria-label={`${data.title} duplizieren`}
          title="Duplizieren"
        >
          <Copy size={16} strokeWidth={2} />
        </button>
        <button
          type="button"
          onClick={() => onDelete(blueprint)}
          className={cx(
            iconButtonClass,
            'hover:border-red-200 hover:bg-red-50 hover:text-red-600',
          )}
          aria-label={`${data.title} löschen`}
          title="Löschen"
        >
          <Trash2 size={16} strokeWidth={2} />
        </button>
      </div>
    </article>
  );
}
