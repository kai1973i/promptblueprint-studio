import { useEffect, useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import {
  ClipboardPaste,
  FileCheck2,
  FileJson,
  FileUp,
  FileWarning,
  Loader2,
  RotateCcw,
  Upload,
} from 'lucide-react';
import type { Blueprint, BlueprintData } from '../types';
import { errorMessage } from '../lib/errors';
import {
  IMPORT_MAX_BYTES,
  parseBlueprintImport,
  uniqueImportTitle,
} from '../lib/exportImport';
import { BLOCK_KEYS } from '../lib/prompt';
import { categoryStyle, cx, excerpt } from '../lib/utils';
import { Modal } from './Modal';

interface ImportDialogProps {
  open: boolean;
  existingTitles: string[];
  onClose: () => void;
  onImport: (data: BlueprintData) => Promise<Blueprint>;
}

type ImportSource = { type: 'file'; fileName: string } | { type: 'paste' };

export function ImportDialog({
  open,
  existingTitles,
  onClose,
  onImport,
}: ImportDialogProps) {
  const [parsed, setParsed] = useState<BlueprintData | null>(null);
  const [source, setSource] = useState<ImportSource | null>(null);
  const [pastedText, setPastedText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [importing, setImporting] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const resetInput = () => {
    setParsed(null);
    setSource(null);
    setPastedText('');
    setError(null);
    setImportError(null);
    setDragActive(false);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  useEffect(() => {
    if (!open) return;
    setParsed(null);
    setSource(null);
    setPastedText('');
    setError(null);
    setImportError(null);
    setDragActive(false);
    setImporting(false);
    if (fileInputRef.current) fileInputRef.current.value = '';
  }, [open]);

  const closeDialog = () => {
    if (importing) return;
    onClose();
  };

  const applyText = (text: string, origin: ImportSource) => {
    const result = parseBlueprintImport(text);
    setImportError(null);
    if (!result.ok) {
      setParsed(null);
      setSource(null);
      setError(result.error);
      return;
    }
    setParsed(result.data);
    setSource(origin);
    setError(null);
  };

  const handleFile = async (file: File) => {
    setImportError(null);
    setSource(null);
    setParsed(null);
    if (file.size > IMPORT_MAX_BYTES) {
      setError(
        `Die Datei „${file.name}“ ist größer als 1 MB. Blueprint-Dateien sind normalerweise deutlich kleiner.`,
      );
      return;
    }
    try {
      const text = await file.text();
      applyText(text, { type: 'file', fileName: file.name });
    } catch {
      setError(`Die Datei „${file.name}“ konnte nicht gelesen werden. Versuche es erneut.`);
    }
  };

  const handleFileInput = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (file) void handleFile(file);
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragActive(false);
    const file = event.dataTransfer.files?.[0];
    if (!file) return;
    void handleFile(file);
  };

  const checkPasted = () => {
    const text = pastedText.trim();
    if (!text) {
      setError('Füge zuerst den JSON-Inhalt eines Blueprints ein.');
      return;
    }
    applyText(text, { type: 'paste' });
  };

  const handleImport = async () => {
    if (!parsed || importing) return;
    setImporting(true);
    setImportError(null);
    try {
      await onImport(parsed);
      onClose();
    } catch (caught) {
      setImportError(errorMessage(caught));
    } finally {
      setImporting(false);
    }
  };

  const expectedTitle = parsed ? uniqueImportTitle(parsed.title, existingTitles) : '';
  const titleChanged = Boolean(parsed && expectedTitle !== parsed.title.trim());
  const filledBlocks = parsed
    ? BLOCK_KEYS.filter((key) => parsed.blocks[key].trim() !== '').length
    : 0;
  const variableNames = parsed ? Object.keys(parsed.variables) : [];
  const previewText = parsed
    ? excerpt(parsed.blocks.task || parsed.blocks.role || parsed.blocks.context, 240)
    : '';

  return (
    <Modal open={open} onClose={closeDialog} labelledBy="import-dialog-title" className="max-w-2xl">
      <div className="scroll-slim max-h-[92dvh] overflow-y-auto p-6 pr-14 sm:p-7 sm:pr-14">
        <div className="flex items-start gap-3">
          <div className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-ink text-lime">
            <FileUp size={19} strokeWidth={2.1} />
          </div>
          <div className="min-w-0">
            <p className="font-mono text-[9.5px] font-medium uppercase tracking-[0.22em] text-muted">
              Import
            </p>
            <h2 id="import-dialog-title" className="mt-1 font-display text-[32px] leading-none">
              Blueprint importieren
            </h2>
          </div>
        </div>

        {!parsed ? (
          <>
            <p className="mt-4 text-[13px] leading-relaxed text-muted">
              Lade eine exportierte <code className="font-mono text-[12px] text-ink">.blueprint.json</code>{' '}
              oder füge JSON ein. Du siehst vor dem Import eine Vorschau. Bestehende Blueprints
              werden nie überschrieben.
            </p>

            <div
              onDragOver={(event) => {
                event.preventDefault();
                setDragActive(true);
              }}
              onDragLeave={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
                  setDragActive(false);
                }
              }}
              onDrop={handleDrop}
              className={cx(
                'mt-5 rounded-2xl border border-dashed px-4 py-6 text-center transition',
                dragActive
                  ? 'border-ink bg-lime/25'
                  : 'border-ink/20 bg-paper/50 hover:border-ink/35',
              )}
            >
              <div className="mx-auto grid h-11 w-11 place-items-center rounded-2xl border border-line bg-cream text-ink shadow-card">
                <FileJson size={19} strokeWidth={2} />
              </div>
              <p className="mt-3 text-[13px] font-bold text-ink">
                {dragActive ? 'Datei hier loslassen' : 'JSON-Datei hierher ziehen'}
              </p>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="mt-3 inline-flex h-10 items-center gap-2 rounded-full border border-line bg-cream px-4 text-[12px] font-bold text-ink shadow-card transition hover:border-ink/25 hover:bg-paper"
              >
                <FileUp size={15} strokeWidth={2.1} />
                Datei auswählen
              </button>
              <p className="mt-3 text-[11px] text-muted/80">
                .blueprint.json oder blueprint.json · maximal 1 MB
              </p>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json,text/plain"
                onChange={handleFileInput}
                tabIndex={-1}
                aria-label="Blueprint-Datei auswählen"
                className="sr-only"
              />
            </div>

            <div className="my-5 flex items-center gap-3" aria-hidden="true">
              <span className="h-px flex-1 bg-line" />
              <span className="font-mono text-[9.5px] font-medium uppercase tracking-[0.18em] text-muted/70">
                oder
              </span>
              <span className="h-px flex-1 bg-line" />
            </div>

            <div>
              <div className="flex items-center justify-between gap-3">
                <label htmlFor="import-json" className="text-[12px] font-bold text-ink">
                  Blueprint-JSON einfügen
                </label>
                <span className="hidden items-center gap-1 text-[11px] text-muted sm:inline-flex">
                  <ClipboardPaste size={12} strokeWidth={2} />
                  Strg/Cmd + V
                </span>
              </div>
              <textarea
                id="import-json"
                rows={5}
                value={pastedText}
                onChange={(event) => {
                  setPastedText(event.target.value);
                  if (error) setError(null);
                }}
                placeholder={'{\n  "title": "Mein Blueprint",\n  "blocks": { "role": "…", "task": "…" }\n}'}
                spellCheck={false}
                className="mt-2 block w-full resize-y rounded-2xl border border-line bg-paper/50 px-4 py-3 font-mono text-[11.5px] leading-[1.7] text-ink outline-none transition placeholder:text-muted/45 focus:border-ink/35 focus:bg-cream"
              />
              <div className="mt-3 flex justify-end">
                <button
                  type="button"
                  onClick={checkPasted}
                  disabled={!pastedText.trim()}
                  className="inline-flex h-10 items-center gap-2 rounded-full border border-ink/15 bg-cream px-4 text-[12px] font-bold text-ink transition hover:border-ink/30 hover:bg-paper disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <FileCheck2 size={15} strokeWidth={2.1} />
                  JSON prüfen
                </button>
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="mt-4 flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 px-3.5 py-3 text-[12.5px] leading-relaxed text-red-900"
              >
                <FileWarning size={16} strokeWidth={2.1} className="mt-0.5 shrink-0 text-red-600" />
                <span>{error}</span>
              </div>
            )}

            <div className="mt-6 flex justify-end">
              <button
                type="button"
                onClick={closeDialog}
                className="inline-flex h-11 items-center justify-center rounded-full border border-line bg-cream px-5 text-[12.5px] font-bold text-ink transition hover:border-ink/25"
              >
                Abbrechen
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="mt-5 flex items-start gap-3">
              <div className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl border border-emerald-100 bg-emerald-50 text-emerald-700">
                <FileCheck2 size={18} strokeWidth={2.1} />
              </div>
              <div className="min-w-0">
                <p className="font-mono text-[9.5px] font-medium uppercase tracking-[0.2em] text-emerald-700">
                  Bereit für den Import
                </p>
                <h3 className="mt-1.5 break-words font-display text-[28px] leading-[1.06] sm:text-[30px]">
                  {expectedTitle}
                </h3>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-1.5">
              <span
                className={cx(
                  'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold',
                  categoryStyle(parsed.category).chip,
                )}
              >
                <span className={cx('h-1.5 w-1.5 rounded-full', categoryStyle(parsed.category).dot)} />
                {parsed.category}
              </span>
              {source?.type === 'file' && (
                <span className="max-w-full truncate rounded-full border border-line bg-paper/70 px-2.5 py-1 font-mono text-[10.5px] text-muted">
                  {source.fileName}
                </span>
              )}
              {source?.type === 'paste' && (
                <span className="rounded-full border border-line bg-paper/70 px-2.5 py-1 font-mono text-[10.5px] text-muted">
                  Eingefügtes JSON
                </span>
              )}
              {parsed.tags.slice(0, 3).map((tag) => (
                <span
                  key={tag}
                  className="rounded-md border border-line/80 bg-paper/70 px-2 py-1 font-mono text-[10px] lowercase text-ink/60"
                >
                  #{tag}
                </span>
              ))}
            </div>

            <p className="mt-4 rounded-2xl border border-line/80 bg-paper/55 p-3.5 text-[12px] leading-[1.75] text-ink/70">
              {previewText}
            </p>

            <dl className="mt-4 grid grid-cols-3 gap-2.5">
              <div className="rounded-2xl border border-line/80 bg-cream px-3 py-2.5">
                <dd className="font-display text-[26px] leading-none">{filledBlocks}/5</dd>
                <dt className="mt-1.5 font-mono text-[9px] font-medium uppercase tracking-[0.14em] text-muted">
                  Bausteine
                </dt>
              </div>
              <div className="rounded-2xl border border-line/80 bg-cream px-3 py-2.5">
                <dd className="font-display text-[26px] leading-none">{variableNames.length}</dd>
                <dt className="mt-1.5 font-mono text-[9px] font-medium uppercase tracking-[0.14em] text-muted">
                  {variableNames.length === 1 ? 'Variable' : 'Variablen'}
                </dt>
              </div>
              <div className="rounded-2xl border border-line/80 bg-cream px-3 py-2.5">
                <dd className="font-display text-[26px] leading-none">{parsed.tags.length}</dd>
                <dt className="mt-1.5 font-mono text-[9px] font-medium uppercase tracking-[0.14em] text-muted">
                  Tags
                </dt>
              </div>
            </dl>

            {variableNames.length > 0 && (
              <div className="mt-4">
                <p className="font-mono text-[9px] font-medium uppercase tracking-[0.18em] text-muted">
                  Variablen
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {variableNames.slice(0, 8).map((name) => (
                    <span
                      key={name}
                      className="rounded-md bg-accent/[0.08] px-2 py-0.5 font-mono text-[10px] font-medium text-[#a83a12]"
                    >
                      {`{{${name}}}`}
                    </span>
                  ))}
                  {variableNames.length > 8 && (
                    <span className="px-1 font-mono text-[10px] text-muted/70">
                      +{variableNames.length - 8}
                    </span>
                  )}
                </div>
              </div>
            )}

            <p
              className={cx(
                'mt-4 rounded-2xl border px-3.5 py-3 text-[12px] leading-relaxed',
                titleChanged
                  ? 'border-amber-200 bg-amber-50 text-amber-950'
                  : 'border-line/80 bg-paper/55 text-muted',
              )}
            >
              {titleChanged
                ? `Den Titel „${parsed.title}“ gibt es bereits. Der Import heißt „${expectedTitle}“ und wird als neuer Blueprint angelegt.`
                : 'Wird als neuer Blueprint angelegt. Vorhandene Blueprints werden nicht überschrieben.'}
            </p>

            {importError && (
              <div
                role="alert"
                className="mt-4 flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 px-3.5 py-3 text-[12.5px] leading-relaxed text-red-900"
              >
                <FileWarning size={16} strokeWidth={2.1} className="mt-0.5 shrink-0 text-red-600" />
                <span>Import fehlgeschlagen: {importError}</span>
              </div>
            )}

            <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-between">
              <button
                type="button"
                onClick={resetInput}
                disabled={importing}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-full border border-line bg-cream px-5 text-[12.5px] font-bold text-ink transition hover:border-ink/25 disabled:opacity-50"
              >
                <RotateCcw size={14} strokeWidth={2.2} />
                Andere Datei wählen
              </button>
              <button
                type="button"
                onClick={() => void handleImport()}
                disabled={importing}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-ink px-5 text-[12.5px] font-bold text-cream transition hover:bg-ink-2 disabled:cursor-not-allowed disabled:opacity-70"
              >
                {importing ? (
                  <Loader2 size={15} className="animate-spin" />
                ) : (
                  <Upload size={15} strokeWidth={2.2} />
                )}
                {importing ? 'Wird importiert …' : 'Blueprint importieren'}
              </button>
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}
