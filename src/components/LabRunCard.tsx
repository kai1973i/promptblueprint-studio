import { useEffect, useRef, useState } from 'react';
import { Check, ChevronRight, ClipboardCopy, Trash2 } from 'lucide-react';
import type { LabRun, ToastKind } from '../types';
import { copyTextToClipboard } from '../lib/clipboard';
import { LAB_CRITERIA, LAB_SCORE_TOTAL, buildRunMarkdown } from '../lib/lab';
import { formatDateTime, formatRelative } from '../lib/utils';
import { WinnerBadge } from './WinnerBadge';

interface LabRunCardProps {
  run: LabRun;
  blueprintTitle: string;
  onDelete: (run: LabRun) => void;
  onToast: (message: string, kind?: ToastKind) => void;
}

export function LabRunCard({ run, blueprintTitle, onDelete, onToast }: LabRunCardProps) {
  const [copied, setCopied] = useState(false);
  const copiedTimer = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (copiedTimer.current !== null) window.clearTimeout(copiedTimer.current);
    },
    [],
  );

  const handleCopy = async () => {
    const markdown = buildRunMarkdown(run, blueprintTitle);
    const success = await copyTextToClipboard(markdown);
    if (!success) {
      onToast('Kopieren war nicht möglich. Öffne die Details und kopiere den Text von Hand.', 'error');
      return;
    }
    setCopied(true);
    onToast('Lauf als Markdown-Bericht kopiert.', 'success');
    if (copiedTimer.current !== null) window.clearTimeout(copiedTimer.current);
    copiedTimer.current = window.setTimeout(() => setCopied(false), 2200);
  };

  const variants = [
    { key: 'A' as const, prompt: run.promptA, output: run.outputA, scores: run.scoresA, total: run.totalA },
    { key: 'B' as const, prompt: run.promptB, output: run.outputB, scores: run.scoresB, total: run.totalB },
  ];

  return (
    <article className="rounded-[22px] border border-line bg-cream p-4 shadow-card sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1.5">
          <WinnerBadge winner={run.winner} />
          <h3 className="break-words text-[13.5px] font-extrabold text-ink">{run.testCaseName}</h3>
          <span
            className="text-[11.5px] text-muted"
            title={`Gespeichert: ${formatDateTime(run.createdAt)}`}
          >
            {formatRelative(run.createdAt)}
          </span>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() => void handleCopy()}
            aria-label={`Lauf ${run.testCaseName} als Markdown kopieren`}
            title="Bericht als Markdown kopieren"
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-line bg-cream px-3 text-[11.5px] font-bold text-ink/70 transition hover:border-ink/25 hover:text-ink"
          >
            {copied ? (
              <Check size={13} strokeWidth={2.6} className="text-emerald-600" />
            ) : (
              <ClipboardCopy size={13} strokeWidth={2.1} />
            )}
            {copied ? 'Kopiert' : 'Markdown kopieren'}
          </button>
          <button
            type="button"
            onClick={() => onDelete(run)}
            aria-label={`Lauf ${run.testCaseName} löschen`}
            title="Lauf löschen"
            className="grid h-9 w-9 place-items-center rounded-full border border-line bg-cream text-ink/55 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600"
          >
            <Trash2 size={14} strokeWidth={2.1} />
          </button>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[12px] font-semibold text-muted">
        <span>
          A <strong className="font-mono text-ink">{run.totalA}/{LAB_SCORE_TOTAL}</strong>
        </span>
        <span>
          B <strong className="font-mono text-ink">{run.totalB}/{LAB_SCORE_TOTAL}</strong>
        </span>
        <span className="inline-flex min-w-0 items-center gap-1.5 text-[11.5px] font-medium">
          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-line-dark" />
          <span className="break-words">Basis B: {run.variantBLabel}</span>
        </span>
      </div>

      <details className="group mt-3 border-t border-line/70 pt-3">
        <summary className="flex w-fit cursor-pointer list-none items-center gap-1.5 rounded-full py-1 text-[11.5px] font-bold text-muted transition hover:text-ink [&::-webkit-details-marker]:hidden">
          <ChevronRight
            size={14}
            strokeWidth={2.2}
            className="transition-transform duration-200 group-open:rotate-90"
          />
          Details anzeigen
        </summary>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {variants.map((variant) => (
            <div
              key={variant.key}
              className="min-w-0 rounded-2xl border border-line/80 bg-paper/45 p-3.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-ink/70">
                  Variante {variant.key}
                </span>
                <span className="font-mono text-[10.5px] font-semibold text-muted">
                  {variant.total}/{LAB_SCORE_TOTAL}
                </span>
              </div>
              <ul className="mt-2.5 space-y-1">
                {LAB_CRITERIA.map((criterion) => (
                  <li
                    key={criterion.id}
                    className="flex justify-between gap-3 text-[11.5px] text-muted"
                  >
                    <span>{criterion.label}</span>
                    <span className="font-mono font-semibold text-ink/70">
                      {variant.scores[criterion.id]}/5
                    </span>
                  </li>
                ))}
              </ul>
              <p className="mt-3.5 font-mono text-[9px] font-medium uppercase tracking-[0.18em] text-muted">
                Prompt
              </p>
              <pre
                tabIndex={0}
                className="scroll-slim mt-1.5 max-h-[180px] overflow-auto whitespace-pre-wrap break-words rounded-xl bg-ink p-3 font-mono text-[10.5px] leading-[1.75] text-cream/85 outline-none"
              >
                {variant.prompt}
              </pre>
              <p className="mt-3.5 font-mono text-[9px] font-medium uppercase tracking-[0.18em] text-muted">
                Antwort
              </p>
              <pre
                tabIndex={0}
                className="scroll-slim mt-1.5 max-h-[220px] overflow-auto whitespace-pre-wrap break-words rounded-xl border border-line bg-cream p-3 font-mono text-[10.5px] leading-[1.75] text-ink/75 outline-none"
              >
                {variant.output}
              </pre>
            </div>
          ))}
        </div>
        {run.note && (
          <p className="mt-3 rounded-xl border border-line/80 bg-paper/50 px-3.5 py-2.5 text-[12px] leading-relaxed text-ink/70">
            <span className="font-bold text-ink">Notiz:</span> {run.note}
          </p>
        )}
      </details>
    </article>
  );
}
