import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Braces,
  Check,
  Copy,
  Download,
  ExternalLink,
  FileText,
  History,
  Lock,
  Pencil,
  RotateCcw,
  Sparkles,
  TestTubes,
} from 'lucide-react';
import type {
  Blueprint,
  BlueprintData,
  PromptBackend,
  StorageMode,
  ToastKind,
  VariableDef,
} from '../types';
import {
  BLOCK_KEYS,
  BLOCK_META,
  compilePrompt,
  fillBlocks,
} from '../lib/prompt';
import { initialFillValues, persistFillValues } from '../lib/storage';
import {
  categoryStyle,
  countWords,
  cx,
  estimateTokens,
} from '../lib/utils';
import { HistoryDialog } from './HistoryDialog';
import { PromptText } from './PromptText';

interface FillViewProps {
  blueprint: Blueprint;
  mode: StorageMode;
  backend: PromptBackend;
  onBack: () => void;
  onEdit: (id: string) => void;
  onOpenLab: (id: string) => void;
  onRestored: (blueprint: Blueprint) => void;
  onToast: (message: string, kind?: ToastKind) => void;
}

interface GrowingTextareaProps {
  id: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  rows: number;
  mono?: boolean;
}

function GrowingTextarea({ id, value, onChange, placeholder, rows, mono = false }: GrowingTextareaProps) {
  const ref = useRef<HTMLTextAreaElement | null>(null);

  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    element.style.height = 'auto';
    const minimum = rows * 23 + 32;
    element.style.height = `${Math.max(element.scrollHeight + 2, minimum)}px`;
  }, [value, rows]);

  return (
    <textarea
      id={id}
      ref={ref}
      rows={rows}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      placeholder={placeholder}
      spellCheck={!mono}
      className={cx(
        'mt-3 block w-full resize-none overflow-hidden rounded-2xl border border-line bg-paper/45 px-4 py-3 text-[13px] leading-[1.7] text-ink outline-none transition placeholder:text-muted/45 focus:border-ink/35 focus:bg-cream',
        mono && 'font-mono text-[12px]',
      )}
    />
  );
}

function humanizeName(name: string): string {
  const text = name
    .replace(/[_.-]+/g, ' ')
    .replace(/([a-zäöüß])([A-ZÄÖÜ])/g, '$1 $2')
    .trim();
  if (!text) return name;
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function slugifyTitle(value: string): string {
  return (
    value
      .toLowerCase()
      .replace(/ä/g, 'ae')
      .replace(/ö/g, 'oe')
      .replace(/ü/g, 'ue')
      .replace(/ß/g, 'ss')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || 'prompt'
  );
}

function isLongField(name: string, def: VariableDef): boolean {
  return (
    /code|text|content|body|notiz|note|beschreibung|description/i.test(name) ||
    def.defaultValue.includes('\n')
  );
}

function fallbackCopy(text: string): boolean {
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.top = '0';
  textarea.style.left = '-9999px';
  document.body.appendChild(textarea);
  textarea.select();
  let success = false;
  try {
    success = document.execCommand('copy');
  } catch {
    success = false;
  }
  document.body.removeChild(textarea);
  return success;
}

export function FillView({
  blueprint,
  mode,
  backend,
  onBack,
  onEdit,
  onOpenLab,
  onRestored,
  onToast,
}: FillViewProps) {
  const { data } = blueprint;
  const [values, setValues] = useState<Record<string, string>>(() =>
    initialFillValues(data, blueprint.id),
  );
  const [copied, setCopied] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const copiedTimer = useRef<number | null>(null);

  const entries = useMemo(() => Object.entries(data.variables), [data.variables]);

  // When the blueprint changes (for example after restoring a version), keep existing
  // inputs and add defaults for newly appearing variables.
  useEffect(() => {
    setValues((previous) => {
      const next: Record<string, string> = {};
      for (const [name, def] of Object.entries(data.variables)) {
        next[name] = name in previous ? previous[name] : def.defaultValue;
      }
      return next;
    });
  }, [data.variables]);

  useEffect(() => {
    persistFillValues(blueprint.id, values);
  }, [blueprint.id, values]);

  useEffect(
    () => () => {
      if (copiedTimer.current !== null) window.clearTimeout(copiedTimer.current);
    },
    [],
  );

  const filledBlocks = useMemo(() => fillBlocks(data.blocks, values), [data.blocks, values]);
  const promptKeys = BLOCK_KEYS.filter((key) => filledBlocks[key].trim().length > 0);
  const compiledPrompt = useMemo(() => compilePrompt(data, values), [data, values]);
  const emptyVariables = entries.filter(([name]) => !(values[name] ?? '').trim());
  const filledCount = entries.length - emptyVariables.length;
  const wordCount = countWords(compiledPrompt);
  const tokenEstimate = estimateTokens(compiledPrompt);
  const style = categoryStyle(data.category);
  const hasPrompt = compiledPrompt.trim().length > 0;

  const setValue = (name: string, value: string) => {
    setValues((previous) => ({ ...previous, [name]: value }));
  };

  const handleReset = () => {
    const defaults: Record<string, string> = {};
    for (const [name, def] of entries) defaults[name] = def.defaultValue;
    setValues(defaults);
    onToast('Alle Werte wurden auf die Standardwerte zurückgesetzt.', 'info');
  };

  const handleCopy = async () => {
    if (!hasPrompt) return;
    let success = false;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(compiledPrompt);
        success = true;
      }
    } catch {
      success = false;
    }
    if (!success) success = fallbackCopy(compiledPrompt);

    if (!success) {
      onToast('Kopieren war nicht möglich. Markiere den Prompt und kopiere ihn manuell.', 'error');
      return;
    }
    setCopied(true);
    onToast('Fertiger Prompt in die Zwischenablage kopiert.', 'success');
    if (copiedTimer.current !== null) window.clearTimeout(copiedTimer.current);
    copiedTimer.current = window.setTimeout(() => setCopied(false), 2200);
  };

  const handleDownload = () => {
    if (!hasPrompt) return;
    const blob = new Blob([compiledPrompt + '\n'], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `${slugifyTitle(data.title)}.md`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    onToast('Prompt als Markdown-Datei heruntergeladen.', 'success');
  };

  const handleRestored = (updated: Blueprint, restoredData: BlueprintData) => {
    onRestored(updated);
    setValues((previous) => {
      const next: Record<string, string> = {};
      for (const [name, def] of Object.entries(restoredData.variables)) {
        next[name] = name in previous ? previous[name] : def.defaultValue;
      }
      return next;
    });
    onToast('Version wiederhergestellt und als neue Version gespeichert.', 'success');
  };

  return (
    <div className="mx-auto w-full max-w-[1460px] px-4 pb-24 sm:px-7 xl:px-10">
      <div className="sticky top-[64px] z-20 -mx-4 mb-3 flex items-center justify-between gap-2 border-b border-line/70 bg-paper/90 px-4 py-3 backdrop-blur sm:-mx-7 sm:gap-3 sm:px-7 lg:top-0 xl:-mx-10 xl:px-10">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-[12.5px] font-bold text-muted transition hover:bg-ink/[0.05] hover:text-ink"
        >
          <ArrowLeft size={16} strokeWidth={2.2} />
          <span className="hidden sm:inline">Bibliothek</span>
          <span className="sm:hidden">Zurück</span>
        </button>

        <div className="hidden items-center gap-2 text-[11.5px] font-semibold text-muted md:flex">
          <span
            className={cx(
              'h-1.5 w-1.5 rounded-full',
              entries.length === 0 || emptyVariables.length === 0 ? 'bg-emerald-600' : 'bg-accent',
            )}
          />
          {entries.length === 0
            ? 'Keine Variablen nötig'
            : `${filledCount} von ${entries.length} Variablen gefüllt`}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => onOpenLab(blueprint.id)}
            aria-label="Prompt-Labor öffnen"
            title="Prompt-Labor öffnen"
            className="inline-flex h-10 items-center gap-1.5 rounded-full border border-line bg-cream px-3 text-[12px] font-bold text-ink/75 transition hover:border-ink/25 hover:text-ink sm:px-4"
          >
            <TestTubes size={15} strokeWidth={2.1} />
            <span className="hidden sm:inline">Labor</span>
          </button>
          <button
            type="button"
            onClick={() => setHistoryOpen(true)}
            aria-label="Versionsverlauf öffnen"
            title="Versionsverlauf öffnen"
            className="inline-flex h-10 items-center gap-1.5 rounded-full border border-line bg-cream px-3 text-[12px] font-bold text-ink/75 transition hover:border-ink/25 hover:text-ink sm:px-4"
          >
            <History size={15} strokeWidth={2.1} />
            <span className="hidden sm:inline">Verlauf</span>
            <span className="font-mono text-[10px] font-medium text-muted">
              {blueprint.revisionCount}
            </span>
          </button>
          <button
            type="button"
            onClick={() => onEdit(blueprint.id)}
            aria-label="Blueprint bearbeiten"
            className="inline-flex h-10 items-center gap-2 rounded-full bg-ink px-3.5 text-[12px] font-bold text-cream transition hover:bg-ink-2 sm:px-5 sm:text-[12.5px]"
          >
            <Pencil size={14} strokeWidth={2.2} />
            <span className="hidden sm:inline">Bearbeiten</span>
          </button>
        </div>
      </div>

      <div className="mb-7 mt-6">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={cx(
              'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold',
              style.chip,
            )}
          >
            <span className={cx('h-1.5 w-1.5 rounded-full', style.dot)} />
            {data.category}
          </span>
          {data.tags.map((tag) => (
            <span
              key={tag}
              className="rounded-md border border-line/80 bg-cream px-2 py-0.5 font-mono text-[10px] font-medium lowercase text-ink/55"
            >
              #{tag}
            </span>
          ))}
          {blueprint.htmlUrl && (
            <a
              href={blueprint.htmlUrl}
              target="_blank"
              rel="noreferrer noopener"
              className="ml-1 inline-flex items-center gap-1 text-[11px] font-bold text-muted underline decoration-line-dark underline-offset-4 transition hover:text-ink"
            >
              Gist öffnen
              <ExternalLink size={11} strokeWidth={2.2} />
            </a>
          )}
        </div>
        <h1 className="mt-4 max-w-4xl break-words font-display text-[40px] leading-[0.98] tracking-[-0.012em] sm:text-[52px] xl:text-[56px]">
          {data.title}
        </h1>
        <p className="mt-4 max-w-2xl text-[13.5px] leading-relaxed text-muted">
          Fülle die Variablen aus. Der fertige Prompt entsteht direkt daneben und kann danach mit
          einem Klick kopiert werden.
        </p>
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] xl:items-start">
        <div className="min-w-0">
          <div className="mb-4 flex items-end justify-between gap-3">
            <div>
              <p className="font-mono text-[9.5px] font-medium uppercase tracking-[0.24em] text-muted">
                Deine Eingaben
              </p>
              <h2 className="mt-1.5 font-display text-[32px] leading-none sm:text-[36px]">
                Variablen ausfüllen
              </h2>
            </div>
            {entries.length > 0 && (
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-line bg-cream px-3.5 text-[11.5px] font-bold text-ink/65 transition hover:border-ink/25 hover:text-ink"
              >
                <RotateCcw size={13} strokeWidth={2.2} />
                Zurücksetzen
              </button>
            )}
          </div>

          {entries.length === 0 ? (
            <div className="rounded-[26px] border border-dashed border-ink/20 bg-cream/60 px-6 py-10 text-center">
              <div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl border border-ink/10 bg-cream text-ink shadow-card">
                <Braces size={21} strokeWidth={2} />
              </div>
              <h3 className="mt-4 font-display text-[28px] leading-tight">
                Keine Eingaben nötig
              </h3>
              <p className="mx-auto mt-2 max-w-sm text-[13px] leading-relaxed text-muted">
                Dieser Blueprint kommt ohne Variablen aus. Du kannst den Prompt sofort kopieren
                oder im Editor weitere Platzhalter ergänzen.
              </p>
              <button
                type="button"
                onClick={() => onEdit(blueprint.id)}
                className="mt-5 inline-flex h-10 items-center gap-2 rounded-full border border-line bg-cream px-4 text-[12px] font-bold text-ink transition hover:border-ink/25"
              >
                <Pencil size={14} strokeWidth={2.1} />
                Im Editor öffnen
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {entries.map(([name, def]) => {
                const value = values[name] ?? '';
                const long = isLongField(name, def);
                return (
                  <div
                    key={name}
                    className="rounded-[22px] border border-line bg-cream p-4 shadow-card transition focus-within:border-ink/25 sm:p-5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <label
                          htmlFor={`fill-${name}`}
                          className="flex flex-wrap items-baseline gap-x-2 gap-y-1"
                        >
                          <span className="text-[13.5px] font-extrabold text-ink">
                            {humanizeName(name)}
                          </span>
                          <code className="font-mono text-[10px] font-medium text-muted/65">
                            {`{{${name}}}`}
                          </code>
                        </label>
                        <p className="mt-1 text-[12px] leading-relaxed text-muted">
                          {def.description.trim() || 'Kein Hilfetext hinterlegt.'}
                        </p>
                      </div>
                      {def.defaultValue !== '' && (
                        <button
                          type="button"
                          onClick={() => setValue(name, def.defaultValue)}
                          disabled={value === def.defaultValue}
                          title="Standardwert einsetzen"
                          aria-label={`Standardwert für ${name} einsetzen`}
                          className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-line bg-paper/60 text-muted transition hover:border-ink/25 hover:text-ink disabled:cursor-default disabled:opacity-35"
                        >
                          <RotateCcw size={13} strokeWidth={2.2} />
                        </button>
                      )}
                    </div>

                    <GrowingTextarea
                      id={`fill-${name}`}
                      value={value}
                      onChange={(next) => setValue(name, next)}
                      placeholder={def.defaultValue || 'Wert eingeben …'}
                      rows={long ? 4 : 1}
                      mono={long}
                    />

                    {def.defaultValue.trim() !== '' && (
                      <p className="mt-1.5 truncate text-[11px] text-muted/65">
                        Standard:{' '}
                        <span className="text-ink/60">
                          {def.defaultValue.length > 64
                            ? `${def.defaultValue.slice(0, 64)}…`
                            : def.defaultValue}
                        </span>
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          <p className="mt-4 flex items-start gap-2 text-[11.5px] leading-relaxed text-muted">
            <Lock size={13} strokeWidth={2.1} className="mt-0.5 shrink-0" />
            Deine Eingaben werden automatisch als lokaler Entwurf in diesem Browser gespeichert –
            nicht im Gist. Im Gist liegt nur der Blueprint selbst.
          </p>
        </div>

        <div className="min-w-0 xl:sticky xl:top-[86px]">
          <div className="overflow-hidden rounded-[26px] border border-line bg-cream shadow-card xl:flex xl:max-h-[calc(100dvh-112px)] xl:flex-col">
            <div className="flex flex-wrap items-center justify-between gap-3 bg-ink px-5 py-4 text-cream">
              <div className="flex items-center gap-2.5">
                <span className="grid h-9 w-9 place-items-center rounded-xl bg-white/[0.07] text-lime">
                  <Sparkles size={16} strokeWidth={2.1} />
                </span>
                <div>
                  <h2 className="text-[13px] font-extrabold leading-tight">Fertiger Prompt</h2>
                  <p className="mt-0.5 font-mono text-[9.5px] text-cream/45">
                    {wordCount} Wörter · ~{tokenEstimate} Tokens
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleDownload}
                  disabled={!hasPrompt}
                  aria-label="Prompt als Markdown-Datei herunterladen"
                  title="Als Markdown-Datei herunterladen"
                  className="grid h-10 w-10 place-items-center rounded-xl border border-white/10 text-cream/70 transition hover:bg-white/10 hover:text-cream disabled:cursor-not-allowed disabled:opacity-35"
                >
                  <Download size={16} strokeWidth={2.1} />
                </button>
                <button
                  type="button"
                  onClick={() => void handleCopy()}
                  disabled={!hasPrompt}
                  className={cx(
                    'inline-flex h-10 items-center gap-2 rounded-xl px-3.5 text-[12.5px] font-extrabold transition disabled:cursor-not-allowed disabled:opacity-40 sm:px-4',
                    copied ? 'bg-emerald-300 text-ink' : 'bg-lime text-ink hover:bg-[#e4fa8b]',
                  )}
                >
                  {copied ? (
                    <Check size={16} strokeWidth={2.5} />
                  ) : (
                    <Copy size={15} strokeWidth={2.2} />
                  )}
                  {copied ? 'Kopiert!' : 'Prompt kopieren'}
                </button>
              </div>
            </div>

            {emptyVariables.length > 0 && hasPrompt && (
              <div className="flex items-start gap-2.5 border-b border-amber-200 bg-amber-50 px-5 py-3 text-[11.5px] leading-relaxed text-amber-900">
                <AlertCircle size={15} strokeWidth={2.1} className="mt-0.5 shrink-0 text-amber-700" />
                <span>
                  <strong className="font-bold">
                    {emptyVariables.length === 1
                      ? '1 Variable ist noch leer.'
                      : `${emptyVariables.length} Variablen sind noch leer.`}
                  </strong>{' '}
                  Leere Variablen bleiben als Platzhalter im Prompt markiert.
                </span>
              </div>
            )}

            <div className="scroll-slim min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-7 sm:py-6">
              {promptKeys.length > 0 ? (
                <article aria-label="Zusammengesetzter Prompt">
                  {promptKeys.map((key, index) => (
                    <section
                      key={key}
                      className={cx(index > 0 && 'mt-5 border-t border-line/70 pt-5')}
                    >
                      <h3 className="flex items-center gap-2 font-sans text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#b93a0f]">
                        <span className="font-mono text-[9px] font-medium tracking-normal text-muted/50">
                          {String(index + 1).padStart(2, '0')}
                        </span>
                        {BLOCK_META[key].heading}
                      </h3>
                      <p className="mt-1.5 whitespace-pre-wrap break-words font-mono text-[12px] leading-[1.8] text-ink/85">
                        <PromptText text={filledBlocks[key].trim()} />
                      </p>
                    </section>
                  ))}
                </article>
              ) : (
                <div className="grid min-h-[260px] place-items-center px-4 text-center">
                  <div>
                    <div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl border border-line bg-paper text-muted">
                      <FileText size={21} strokeWidth={1.9} />
                    </div>
                    <h3 className="mt-4 font-display text-[28px] leading-tight">
                      Noch kein Prompt-Text
                    </h3>
                    <p className="mx-auto mt-2 max-w-xs text-[12.5px] leading-relaxed text-muted">
                      Dieser Blueprint hat noch keine gefüllten Bausteine. Ergänze Rolle, Kontext
                      oder Aufgabe im Editor.
                    </p>
                    <button
                      type="button"
                      onClick={() => onEdit(blueprint.id)}
                      className="mt-4 inline-flex h-10 items-center gap-2 rounded-full bg-ink px-4 text-[12px] font-bold text-cream transition hover:bg-ink-2"
                    >
                      <Pencil size={14} strokeWidth={2.1} />
                      Im Editor ergänzen
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-line px-5 py-3 font-mono text-[10px] text-muted/70">
              <span>
                {entries.length === 0
                  ? 'Keine Variablen'
                  : `${filledCount}/${entries.length} Variablen gefüllt`}
              </span>
              <span>{compiledPrompt.length} Zeichen</span>
              <span className="hidden sm:inline">
                {mode === 'demo' ? 'Demo-Modus' : 'GitHub Gist'}
              </span>
            </div>
          </div>
        </div>
      </div>

      <HistoryDialog
        open={historyOpen}
        blueprint={blueprint}
        backend={backend}
        onClose={() => setHistoryOpen(false)}
        onRestored={handleRestored}
      />
    </div>
  );
}
