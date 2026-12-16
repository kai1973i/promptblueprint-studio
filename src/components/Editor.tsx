import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent as ReactKeyboardEvent,
} from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Braces,
  Check,
  ExternalLink,
  Eye,
  History,
  Loader2,
  Plus,
  Save,
  X,
} from 'lucide-react';
import type {
  BlockKey,
  Blueprint,
  BlueprintData,
  PromptBackend,
  SaveBlueprintInput,
  StorageMode,
  ToastKind,
  VariableDef,
} from '../types';
import { errorMessage } from '../lib/errors';
import {
  BLOCK_KEYS,
  BLOCK_META,
  cloneBlueprintData,
  compilePrompt,
  emptyBlueprint,
  extractVariablesFromText,
  fillBlocks,
  getQualityChecks,
  isVariableName,
  normalizeVariableName,
  syncVariables,
} from '../lib/prompt';
import { paths } from '../lib/router';
import {
  CATEGORY_SUGGESTIONS,
  countWords,
  cx,
  estimateTokens,
} from '../lib/utils';
import { HistoryDialog } from './HistoryDialog';
import { Modal } from './Modal';
import { PromptText } from './PromptText';

interface EditorProps {
  existing?: Blueprint;
  copySource?: Blueprint;
  /** Curated template data. Starts a new, unsaved draft when provided. */
  template?: BlueprintData;
  mode: StorageMode;
  backend: PromptBackend;
  onSave: (input: SaveBlueprintInput) => Promise<Blueprint>;
  onNewSaved: (blueprint: Blueprint) => void;
  onRestored: (blueprint: Blueprint) => void;
  onNavigate: (path: string) => void;
  onDirtyChange: (dirty: boolean) => void;
  onToast: (message: string, kind?: ToastKind) => void;
}

interface AutoTextareaProps {
  id: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  minRows: number;
  invalid?: boolean;
  describedBy?: string;
  textareaRef?: (node: HTMLTextAreaElement | null) => void;
}

function AutoTextarea({
  id,
  value,
  onChange,
  placeholder,
  minRows,
  invalid = false,
  describedBy,
  textareaRef,
}: AutoTextareaProps) {
  const innerRef = useRef<HTMLTextAreaElement | null>(null);

  useLayoutEffect(() => {
    const element = innerRef.current;
    if (!element) return;
    element.style.height = 'auto';
    const minimum = minRows * 23 + 40;
    element.style.height = `${Math.max(element.scrollHeight + 2, minimum)}px`;
  }, [value, minRows]);

  return (
    <textarea
      id={id}
      ref={(node) => {
        innerRef.current = node;
        textareaRef?.(node);
      }}
      rows={minRows}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      placeholder={placeholder}
      aria-invalid={invalid || undefined}
      aria-describedby={describedBy}
      spellCheck
      className={cx(
        'mt-4 block w-full resize-none overflow-hidden rounded-2xl border bg-paper/45 px-4 py-3.5 text-[13.5px] leading-[1.7] text-ink outline-none transition placeholder:text-muted/50 focus:bg-cream',
        invalid ? 'border-red-300 focus:border-red-400' : 'border-line focus:border-ink/35',
      )}
    />
  );
}

const fieldLabelClass = 'flex items-center gap-1.5 text-[12px] font-bold text-ink';
const textInputClass =
  'h-12 w-full rounded-2xl border bg-paper/45 px-4 text-[13.5px] font-medium text-ink outline-none transition placeholder:font-normal placeholder:text-muted/55 focus:bg-cream';

export function Editor({
  existing,
  copySource,
  template,
  mode,
  backend,
  onSave,
  onNewSaved,
  onRestored,
  onNavigate,
  onDirtyChange,
  onToast,
}: EditorProps) {
  const isNew = !existing;
  const [form, setForm] = useState<BlueprintData>(() => {
    if (existing) return cloneBlueprintData(existing.data);
    if (copySource) {
      return { ...cloneBlueprintData(copySource.data), title: `${copySource.data.title} (Kopie)` };
    }
    if (template) {
      return cloneBlueprintData(template);
    }
    return emptyBlueprint();
  });
  const baselineRef = useRef<string>(
    existing ? JSON.stringify(existing.data) : JSON.stringify(emptyBlueprint()),
  );

  const [tagInput, setTagInput] = useState('');
  const [tagError, setTagError] = useState<string | null>(null);
  const [errors, setErrors] = useState<{ title?: string; task?: string }>({});
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);

  const [insertTarget, setInsertTarget] = useState<{
    block: BlockKey;
    start: number;
    end: number;
  } | null>(null);
  const [insertName, setInsertName] = useState('');
  const [insertError, setInsertError] = useState<string | null>(null);

  const fieldRefs = useRef<Record<BlockKey, HTMLTextAreaElement | null>>({
    role: null,
    context: null,
    task: null,
    constraints: null,
    outputFormat: null,
  });

  const normalizedData = useMemo<BlueprintData>(
    () => ({
      title: form.title.trim(),
      category: form.category.trim(),
      tags: form.tags.map((tag) => tag.trim()).filter(Boolean),
      blocks: { ...form.blocks },
      variables: syncVariables(form.blocks, form.variables),
    }),
    [form],
  );

  const dirty = useMemo(
    () => JSON.stringify(normalizedData) !== baselineRef.current,
    [normalizedData],
  );

  const usedVariables = useMemo(
    () => Object.keys(normalizedData.variables),
    [normalizedData.variables],
  );

  const defaultValues = useMemo(
    () =>
      Object.fromEntries(
        Object.entries(normalizedData.variables).map(([name, def]) => [name, def.defaultValue]),
      ),
    [normalizedData.variables],
  );

  const previewBlocks = useMemo(
    () => fillBlocks(form.blocks, defaultValues),
    [form.blocks, defaultValues],
  );
  const previewKeys = BLOCK_KEYS.filter((key) => previewBlocks[key].trim().length > 0);
  const previewText = useMemo(
    () => compilePrompt(normalizedData, defaultValues),
    [normalizedData, defaultValues],
  );
  const quality = useMemo(() => getQualityChecks(normalizedData), [normalizedData]);

  const dirtyCallbackRef = useRef(onDirtyChange);
  useEffect(() => {
    dirtyCallbackRef.current = onDirtyChange;
  }, [onDirtyChange]);

  useEffect(() => {
    dirtyCallbackRef.current(dirty);
  }, [dirty]);

  useEffect(
    () => () => {
      dirtyCallbackRef.current(false);
    },
    [],
  );

  useEffect(() => {
    if (!dirty) return;
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [dirty]);

  const updateBlock = (key: BlockKey, value: string) => {
    setForm((previous) => ({ ...previous, blocks: { ...previous.blocks, [key]: value } }));
    if (key === 'task' && errors.task) {
      setErrors((previous) => ({ ...previous, task: undefined }));
    }
  };

  const updateVariable = (name: string, patch: Partial<VariableDef>) => {
    setForm((previous) => ({
      ...previous,
      variables: {
        ...previous.variables,
        [name]: {
          defaultValue: previous.variables[name]?.defaultValue ?? '',
          description: previous.variables[name]?.description ?? '',
          ...patch,
        },
      },
    }));
  };

  const addTagsFromInput = (rawInput: string, baseTags: string[]) => {
    const next = [...baseTags];
    let error: string | null = null;
    for (const raw of rawInput.split(',')) {
      const value = raw.trim().replace(/^#+/, '').trim();
      if (!value) continue;
      if (value.length > 30) {
        error = 'Ein Tag darf höchstens 30 Zeichen haben.';
        continue;
      }
      if (next.some((tag) => tag.toLowerCase() === value.toLowerCase())) continue;
      if (next.length >= 12) {
        error = 'Maximal 12 Tags pro Blueprint.';
        break;
      }
      next.push(value);
    }
    if (next.length !== baseTags.length) {
      setForm((previous) => ({ ...previous, tags: next }));
    }
    setTagError(error);
    return next;
  };

  const handleTagInput = (value: string) => {
    if (value.includes(',')) {
      const parts = value.split(',');
      const remainder = parts.pop() ?? '';
      addTagsFromInput(parts.join(','), form.tags);
      setTagInput(remainder);
      return;
    }
    setTagInput(value);
    if (tagError) setTagError(null);
  };

  const commitTagInput = () => {
    if (!tagInput.trim()) return;
    addTagsFromInput(tagInput, form.tags);
    setTagInput('');
  };

  const handleTagKeyDown = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter' || event.key === ',') {
      event.preventDefault();
      commitTagInput();
      return;
    }
    if (event.key === 'Backspace' && tagInput === '' && form.tags.length > 0) {
      event.preventDefault();
      setForm((previous) => ({ ...previous, tags: previous.tags.slice(0, -1) }));
      setTagError(null);
      return;
    }
    if (event.key === 'Escape') {
      setTagInput('');
      setTagError(null);
    }
  };

  const removeTag = (tagToRemove: string) => {
    setForm((previous) => ({
      ...previous,
      tags: previous.tags.filter((tag) => tag !== tagToRemove),
    }));
    setTagError(null);
  };

  const openInsertDialog = (block: BlockKey) => {
    const element = fieldRefs.current[block];
    const length = form.blocks[block].length;
    setInsertTarget({
      block,
      start: element?.selectionStart ?? length,
      end: element?.selectionEnd ?? length,
    });
    setInsertName('');
    setInsertError(null);
  };

  const closeInsertDialog = () => {
    setInsertTarget(null);
    setInsertError(null);
    setInsertName('');
  };

  const insertPreviewName = normalizeVariableName(insertName);

  const handleInsertSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!insertTarget) return;
    const name = normalizeVariableName(insertName);
    if (!name || !isVariableName(name)) {
      setInsertError('Gib einen gültigen Namen ein, z. B. zielgruppe oder max_words.');
      return;
    }
    const { block, start, end } = insertTarget;
    const text = form.blocks[block];
    const safeStart = Math.max(0, Math.min(start, text.length));
    const safeEnd = Math.max(safeStart, Math.min(end, text.length));
    const before = text.slice(0, safeStart);
    const after = text.slice(safeEnd);
    const prefix = before.length > 0 && !/\s$/.test(before) ? ' ' : '';
    const token = `{{${name}}}`;
    const nextText = `${before}${prefix}${token}${after}`;
    const cursor = before.length + prefix.length + token.length;

    setForm((previous) => ({
      ...previous,
      blocks: { ...previous.blocks, [block]: nextText },
      variables: {
        ...previous.variables,
        [name]: previous.variables[name] ?? { defaultValue: '', description: '' },
      },
    }));
    closeInsertDialog();

    window.setTimeout(() => {
      const element = fieldRefs.current[block];
      if (!element) return;
      element.focus();
      const position = Math.min(cursor, element.value.length);
      element.setSelectionRange(position, position);
    }, 80);
  };

  const handleSave = async () => {
    if (saving) return;
    const nextErrors: { title?: string; task?: string } = {};
    if (!form.title.trim()) nextErrors.title = 'Bitte gib deinem Blueprint einen Titel.';
    if (!form.blocks.task.trim()) {
      nextErrors.task = 'Beschreibe die Hauptaufgabe – ohne sie fehlt der Kern des Prompts.';
    }
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      const fieldId = nextErrors.title ? 'field-title' : 'block-task';
      window.setTimeout(() => {
        const element = document.getElementById(fieldId) as HTMLElement | null;
        if (!element) return;
        element.focus({ preventScroll: true });
        element.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 50);
      return;
    }

    setSaving(true);
    setSaveError(null);
    setErrors({});
    const payload: BlueprintData = {
      title: normalizedData.title,
      category: normalizedData.category || 'Allgemein',
      tags: normalizedData.tags,
      blocks: { ...normalizedData.blocks },
      variables: normalizedData.variables,
    };

    try {
      const saved = await onSave({ id: existing?.id, data: payload });
      if (isNew) {
        dirtyCallbackRef.current(false);
        onToast('Blueprint erstellt und gespeichert.', 'success');
        onNewSaved(saved);
      } else {
        baselineRef.current = JSON.stringify(saved.data);
        setForm(cloneBlueprintData(saved.data));
        setTagInput('');
        setTagError(null);
        onToast('Änderungen gespeichert.', 'success');
      }
    } catch (caught) {
      const message = errorMessage(caught);
      setSaveError(message);
      onToast(message, 'error');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } finally {
      setSaving(false);
    }
  };

  const saveRef = useRef<() => void>(() => undefined);
  saveRef.current = () => {
    void handleSave();
  };

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 's') {
        event.preventDefault();
        saveRef.current();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleRestored = (updated: Blueprint, restoredData: BlueprintData) => {
    baselineRef.current = JSON.stringify(restoredData);
    setForm(cloneBlueprintData(restoredData));
    setTagInput('');
    setTagError(null);
    setErrors({});
    setSaveError(null);
    onRestored(updated);
    onToast('Version wiederhergestellt und als neue Version gespeichert.', 'success');
  };

  const filledCount = BLOCK_KEYS.filter((key) => form.blocks[key].trim().length > 0).length;
  const canSave = !saving && (dirty || isNew);
  const headingTitle = form.title.trim() || 'Unbenannter Entwurf';
  const isTemplateDraft = isNew && Boolean(template);
  const backPath = isTemplateDraft ? paths.templates : paths.library;
  const backLabel = isTemplateDraft ? 'Vorlagen' : 'Bibliothek';
  const eyebrow = existing
    ? 'Blueprint bearbeiten'
    : template
      ? 'Vorlage anpassen'
      : copySource
        ? 'Blueprint duplizieren'
        : 'Neuer Blueprint';
  const saveLabel = saving
    ? 'Speichert …'
    : existing
      ? 'Änderungen speichern'
      : 'Blueprint speichern';
  const statusText = dirty
    ? isNew
      ? 'Neuer Entwurf · nicht gespeichert'
      : 'Ungespeicherte Änderungen'
    : isNew
      ? 'Bereit für deinen Entwurf'
      : 'Alle Änderungen gespeichert';

  return (
    <div className="mx-auto w-full max-w-[1460px] px-4 pb-24 sm:px-7 xl:px-10">
      <div className="sticky top-[64px] z-20 -mx-4 mb-3 flex items-center justify-between gap-2 border-b border-line/70 bg-paper/90 px-4 py-3 backdrop-blur sm:-mx-7 sm:gap-3 sm:px-7 lg:top-0 xl:-mx-10 xl:px-10">
        <button
          type="button"
          onClick={() => onNavigate(backPath)}
          className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-[12.5px] font-bold text-muted transition hover:bg-ink/[0.05] hover:text-ink"
        >
          <ArrowLeft size={16} strokeWidth={2.2} />
          <span className="sm:hidden">Zurück</span>
          <span className="hidden sm:inline">{backLabel}</span>
        </button>

        <div className="hidden items-center gap-2 text-[11.5px] font-semibold text-muted md:flex">
          <span
            className={cx(
              'h-1.5 w-1.5 rounded-full',
              dirty ? 'bg-accent' : 'bg-emerald-600',
            )}
          />
          {statusText}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {existing && (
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
                {existing.revisionCount}
              </span>
            </button>
          )}
          <button
            type="button"
            onClick={() => void handleSave()}
            disabled={!canSave}
            title={
              canSave
                ? `${saveLabel} (Strg/Cmd + S)`
                : 'Keine ungespeicherten Änderungen.'
            }
            className="inline-flex h-10 items-center gap-2 rounded-full bg-ink px-4 text-[12px] font-bold text-cream transition hover:bg-ink-2 disabled:cursor-not-allowed disabled:opacity-40 sm:px-5 sm:text-[12.5px]"
          >
            {saving ? (
              <Loader2 size={15} className="animate-spin" />
            ) : (
              <Save size={15} strokeWidth={2.2} />
            )}
            <span className="sm:hidden">{saving ? 'Speichert …' : isNew ? 'Speichern' : 'Speichern'}</span>
            <span className="hidden sm:inline">{saveLabel}</span>
          </button>
        </div>
      </div>

      <div className="mb-7 mt-6 flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="font-mono text-[9.5px] font-medium uppercase tracking-[0.24em] text-muted">
            {eyebrow}
          </p>
          <h1 className="mt-2 break-words font-display text-[36px] leading-[1.02] tracking-[-0.01em] sm:text-[44px]">
            {headingTitle}
          </h1>
        </div>
        {existing?.htmlUrl ? (
          <a
            href={existing.htmlUrl}
            target="_blank"
            rel="noreferrer noopener"
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-line bg-cream px-3.5 text-[11.5px] font-bold text-ink/65 transition hover:border-ink/25 hover:text-ink"
          >
            Gist auf GitHub öffnen
            <ExternalLink size={13} strokeWidth={2.1} />
          </a>
        ) : (
          <span className="inline-flex h-9 items-center rounded-full border border-line bg-cream px-3.5 text-[11.5px] font-semibold text-muted">
            {mode === 'demo' ? 'Demo-Speicher · lokal' : existing ? 'GitHub Gist' : 'Neues Gist'}
          </span>
        )}
      </div>

      {saveError && (
        <div
          role="alert"
          className="mb-5 flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3.5 text-red-900"
        >
          <AlertCircle size={18} strokeWidth={2.1} className="mt-0.5 shrink-0 text-red-600" />
          <div className="min-w-0">
            <p className="text-[13px] font-bold">Speichern fehlgeschlagen</p>
            <p className="mt-0.5 text-[12.5px] leading-relaxed text-red-900/80">{saveError}</p>
          </div>
        </div>
      )}

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_350px] xl:items-start 2xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="min-w-0 space-y-5">
          <section className="rounded-[26px] border border-line bg-cream p-5 shadow-card sm:p-6">
            <div className="flex items-center gap-2.5">
              <span className="grid h-7 w-7 place-items-center rounded-lg bg-ink font-mono text-[10px] font-medium text-lime">
                01
              </span>
              <h2 className="text-[15px] font-extrabold">Identität</h2>
              <span className="ml-auto hidden text-[11.5px] text-muted sm:block">
                Worum geht es in diesem Blueprint?
              </span>
            </div>

            <div className="mt-5 grid gap-4 md:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
              <div>
                <label htmlFor="field-title" className={fieldLabelClass}>
                  Titel <span className="text-accent">*</span>
                </label>
                <input
                  id="field-title"
                  type="text"
                  value={form.title}
                  maxLength={120}
                  onChange={(event) => {
                    const value = event.target.value;
                    setForm((previous) => ({ ...previous, title: value }));
                    if (errors.title) setErrors((previous) => ({ ...previous, title: undefined }));
                  }}
                  placeholder="z. B. Code-Review mit Architekturblick"
                  aria-invalid={errors.title ? true : undefined}
                  aria-describedby={errors.title ? 'field-title-error' : 'field-title-hint'}
                  className={cx(
                    textInputClass,
                    'mt-1.5 font-semibold',
                    errors.title
                      ? 'border-red-300 focus:border-red-400'
                      : 'border-line focus:border-ink/35',
                  )}
                />
                {errors.title ? (
                  <p
                    id="field-title-error"
                    role="alert"
                    className="mt-1.5 text-[11.5px] font-medium text-red-700"
                  >
                    {errors.title}
                  </p>
                ) : (
                  <p id="field-title-hint" className="mt-1.5 text-[11px] text-muted">
                    Erscheint als Gist-Beschreibung: „[PromptBlueprint] {'{Titel}'}“.
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="field-category" className={fieldLabelClass}>
                  Kategorie
                </label>
                <input
                  id="field-category"
                  type="text"
                  list="category-suggestions"
                  value={form.category}
                  maxLength={40}
                  onChange={(event) => {
                    const value = event.target.value;
                    setForm((previous) => ({ ...previous, category: value }));
                  }}
                  placeholder="z. B. Coding"
                  className={cx(textInputClass, 'mt-1.5 border-line focus:border-ink/35')}
                />
                <datalist id="category-suggestions">
                  {CATEGORY_SUGGESTIONS.map((suggestion) => (
                    <option key={suggestion} value={suggestion} />
                  ))}
                </datalist>
                <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] text-muted">Vorschläge:</span>
                  {CATEGORY_SUGGESTIONS.filter(
                    (suggestion) =>
                      suggestion.toLowerCase() !== form.category.trim().toLowerCase(),
                  ).map((suggestion) => (
                    <button
                      key={suggestion}
                      type="button"
                      onClick={() =>
                        setForm((previous) => ({ ...previous, category: suggestion }))
                      }
                      className="rounded-full border border-line/80 bg-paper/60 px-2.5 py-1 text-[10.5px] font-semibold text-ink/60 transition hover:border-ink/25 hover:text-ink"
                    >
                      {suggestion}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="mt-5">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="field-tags" className={fieldLabelClass}>
                  Tags
                </label>
                <span className="text-[11px] text-muted">
                  Enter oder Komma fügt einen Tag hinzu
                </span>
              </div>
              <div className="mt-1.5 flex min-h-[48px] w-full flex-wrap items-center gap-1.5 rounded-2xl border border-line bg-paper/45 px-3 py-2 transition focus-within:border-ink/35 focus-within:bg-cream">
                {form.tags.map((tag) => (
                  <span
                    key={tag}
                    className="inline-flex items-center gap-1 rounded-lg border border-line bg-cream px-2 py-1 text-[11.5px] font-semibold text-ink/75"
                  >
                    #{tag}
                    <button
                      type="button"
                      onClick={() => removeTag(tag)}
                      aria-label={`Tag ${tag} entfernen`}
                      className="grid h-4 w-4 place-items-center rounded-full text-muted transition hover:bg-ink/10 hover:text-ink"
                    >
                      <X size={11} strokeWidth={2.6} />
                    </button>
                  </span>
                ))}
                <input
                  id="field-tags"
                  type="text"
                  value={tagInput}
                  onChange={(event) => handleTagInput(event.target.value)}
                  onKeyDown={handleTagKeyDown}
                  onBlur={commitTagInput}
                  placeholder={
                    form.tags.length === 0 ? 'z. B. Code-Review, Architektur' : 'Tag hinzufügen …'
                  }
                  autoComplete="off"
                  className="h-7 min-w-[150px] flex-1 bg-transparent px-1 text-[12.5px] text-ink outline-none placeholder:text-muted/55"
                />
              </div>
              {tagError && (
                <p role="alert" className="mt-1.5 text-[11.5px] font-medium text-red-700">
                  {tagError}
                </p>
              )}
            </div>
          </section>

          <section className="rounded-[26px] border border-line bg-cream shadow-card">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-4 sm:px-6">
              <div className="flex items-center gap-2.5">
                <span className="grid h-7 w-7 place-items-center rounded-lg bg-ink font-mono text-[10px] font-medium text-lime">
                  02
                </span>
                <h2 className="text-[15px] font-extrabold">Bausteine</h2>
              </div>
              <div className="flex items-center gap-2.5 text-[11.5px] font-semibold text-muted">
                <span>{filledCount} von 5 gefüllt</span>
                <span className="flex items-center gap-1" aria-hidden="true">
                  {BLOCK_KEYS.map((key) => (
                    <span
                      key={key}
                      className={cx(
                        'h-1.5 w-1.5 rounded-full transition',
                        form.blocks[key].trim() ? 'bg-ink' : 'bg-line-dark',
                      )}
                    />
                  ))}
                </span>
              </div>
            </div>

            <div className="divide-y divide-line/70">
              {BLOCK_KEYS.map((key, index) => {
                const meta = BLOCK_META[key];
                const content = form.blocks[key];
                const blockVariables = extractVariablesFromText(content);
                const hasError = key === 'task' && Boolean(errors.task);
                return (
                  <div key={key} className="p-5 sm:p-6">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex min-w-0 items-start gap-3">
                        <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-lg border border-line bg-paper font-mono text-[10px] font-semibold text-ink/60">
                          {String(index + 1).padStart(2, '0')}
                        </span>
                        <div className="min-w-0">
                          <label
                            htmlFor={`block-${key}`}
                            className="flex flex-wrap items-center gap-2 text-[14.5px] font-extrabold"
                          >
                            {meta.label}
                            {key === 'task' && <span className="text-accent">*</span>}
                            {blockVariables.length > 0 && (
                              <span className="rounded-full bg-paper px-2 py-0.5 font-mono text-[9.5px] font-medium text-muted">
                                {blockVariables.length}{' '}
                                {blockVariables.length === 1 ? 'Variable' : 'Variablen'}
                              </span>
                            )}
                          </label>
                          <p className="mt-1 text-[12px] leading-relaxed text-muted">{meta.hint}</p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => openInsertDialog(key)}
                        title="Variable an der Cursorposition einfügen"
                        className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border border-line bg-paper px-3 text-[11px] font-bold text-ink/65 transition hover:border-ink/25 hover:bg-cream hover:text-ink"
                      >
                        <Braces size={13} strokeWidth={2.2} />
                        Variable
                      </button>
                    </div>

                    <AutoTextarea
                      id={`block-${key}`}
                      value={content}
                      onChange={(value) => updateBlock(key, value)}
                      placeholder={meta.placeholder}
                      minRows={meta.minRows}
                      invalid={hasError}
                      describedBy={hasError ? 'block-task-error' : undefined}
                      textareaRef={(node) => {
                        fieldRefs.current[key] = node;
                      }}
                    />

                    <div className="mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {blockVariables.map((name) => (
                          <span
                            key={name}
                            className="rounded-md bg-accent/[0.08] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#b93a0f]"
                          >
                            {`{{${name}}}`}
                          </span>
                        ))}
                        {hasError && (
                          <p
                            id="block-task-error"
                            role="alert"
                            className="text-[11.5px] font-medium text-red-700"
                          >
                            {errors.task}
                          </p>
                        )}
                      </div>
                      <span className="ml-auto font-mono text-[10px] text-muted/60">
                        {content.length} Zeichen
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <div className="flex flex-col gap-3 rounded-[24px] border border-dashed border-ink/15 bg-cream/50 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-[12px] leading-relaxed text-muted">
              <span className="font-bold text-ink">Tipp:</span> Schreibe Variablen als{' '}
              <code className="rounded bg-paper px-1.5 py-0.5 font-mono text-[11px] text-ink">
                {'{{name}}'}
              </code>{' '}
              oder füge sie über „Variable“ ein. Leere Bausteine werden nicht in den Prompt
              übernommen.
            </p>
            <button
              type="button"
              onClick={() => void handleSave()}
              disabled={!canSave}
              className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-full bg-ink px-5 text-[12.5px] font-bold text-cream transition hover:bg-ink-2 disabled:cursor-not-allowed disabled:opacity-40 xl:hidden"
            >
              {saving ? (
                <Loader2 size={15} className="animate-spin" />
              ) : (
                <Save size={15} strokeWidth={2.2} />
              )}
              {saveLabel}
            </button>
          </div>
        </div>

        <aside className="scroll-slim min-w-0 space-y-4 xl:sticky xl:top-[86px] xl:-mr-1 xl:max-h-[calc(100dvh-104px)] xl:overflow-y-auto xl:pr-1" aria-label="Vorschau und Variablen">
          <div className="overflow-hidden rounded-[26px] bg-ink text-cream shadow-card">
            <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
              <h2 className="flex items-center gap-2 text-[13px] font-extrabold">
                <Eye size={15} strokeWidth={2.1} className="text-lime" />
                Live-Vorschau
              </h2>
              <span className="font-mono text-[9px] uppercase tracking-[0.18em] text-cream/35">
                Standardwerte
              </span>
            </div>

            {previewKeys.length > 0 ? (
              <div className="scroll-slim max-h-[360px] space-y-4 overflow-y-auto px-5 py-4">
                {previewKeys.map((key) => (
                  <div key={key}>
                    <p className="mb-1 font-sans text-[9.5px] font-extrabold uppercase tracking-[0.16em] text-lime/75">
                      {BLOCK_META[key].heading}
                    </p>
                    <p className="whitespace-pre-wrap break-words font-mono text-[11.5px] leading-[1.8] text-cream/80">
                      <PromptText text={previewBlocks[key].trim()} tone="dark" />
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <div className="px-5 py-9 text-center">
                <div className="mx-auto grid h-10 w-10 place-items-center rounded-xl border border-white/10 bg-white/[0.04] text-lime">
                  <Eye size={18} strokeWidth={2} />
                </div>
                <p className="mt-3 text-[12.5px] font-semibold text-cream/70">
                  Noch keine Vorschau
                </p>
                <p className="mx-auto mt-1 max-w-[230px] text-[11.5px] leading-relaxed text-cream/40">
                  Fülle mindestens einen Baustein aus. Standardwerte werden automatisch
                  eingesetzt, offene Variablen bleiben markiert.
                </p>
              </div>
            )}

            <div className="flex items-center justify-between border-t border-white/10 px-5 py-3 font-mono text-[10px] text-cream/40">
              <span>{countWords(previewText)} Wörter</span>
              <span>{previewText.length} Zeichen</span>
              <span>~{estimateTokens(previewText)} Tokens</span>
            </div>
          </div>

          <div className="rounded-[26px] border border-line bg-cream p-5 shadow-card">
            <div className="flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-[13px] font-extrabold">
                <Braces size={15} strokeWidth={2.2} className="text-accent" />
                Variablen
                <span className="rounded-full bg-paper px-2 py-0.5 font-mono text-[10px] font-medium text-muted">
                  {usedVariables.length}
                </span>
              </h2>
            </div>

            {usedVariables.length === 0 ? (
              <p className="mt-3 text-[12.5px] leading-relaxed text-muted">
                Noch keine Variablen erkannt. Schreibe{' '}
                <code className="rounded bg-paper px-1.5 py-0.5 font-mono text-[11px] text-ink">
                  {'{{variable}}'}
                </code>{' '}
                in einen Baustein oder klicke dort auf „Variable“. Jede Variable erscheint dann
                automatisch hier.
              </p>
            ) : (
              <>
                <p className="mt-2 text-[12px] leading-relaxed text-muted">
                  Standardwerte und Hilfetexte werden beim Ausfüllen angezeigt.
                </p>
                <div className="mt-4 space-y-3">
                  {usedVariables.map((name) => {
                    const def = form.variables[name] ?? { defaultValue: '', description: '' };
                    return (
                      <div
                        key={name}
                        className="rounded-2xl border border-line/80 bg-paper/45 p-3.5"
                      >
                        <div className="flex items-center gap-2">
                          <span className="break-all font-mono text-[11px] font-semibold text-ink">
                            {`{{${name}}}`}
                          </span>
                          {!def.description.trim() && (
                            <span className="ml-auto shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-[9.5px] font-bold text-amber-800">
                              Hilfetext fehlt
                            </span>
                          )}
                        </div>
                        <label className="mt-3 block">
                          <span className="text-[9.5px] font-bold uppercase tracking-[0.12em] text-muted">
                            Standardwert
                          </span>
                          <input
                            type="text"
                            value={def.defaultValue}
                            onChange={(event) =>
                              updateVariable(name, { defaultValue: event.target.value })
                            }
                            placeholder="Optional"
                            aria-label={`Standardwert für ${name}`}
                            className="mt-1.5 h-9 w-full rounded-xl border border-line bg-cream px-3 text-[12.5px] text-ink outline-none transition placeholder:text-muted/45 focus:border-ink/35"
                          />
                        </label>
                        <label className="mt-2.5 block">
                          <span className="text-[9.5px] font-bold uppercase tracking-[0.12em] text-muted">
                            Hilfetext
                          </span>
                          <input
                            type="text"
                            value={def.description}
                            onChange={(event) =>
                              updateVariable(name, { description: event.target.value })
                            }
                            placeholder="Was gehört hier hinein?"
                            aria-label={`Hilfetext für ${name}`}
                            className="mt-1.5 h-9 w-full rounded-xl border border-line bg-cream px-3 text-[12.5px] text-ink outline-none transition placeholder:text-muted/45 focus:border-ink/35"
                          />
                        </label>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>

          <div className="rounded-[26px] border border-line bg-cream p-5 shadow-card">
            <div className="flex items-end justify-between gap-3">
              <h2 className="text-[13px] font-extrabold">Prompt-Qualität</h2>
              <span className="font-display text-[28px] leading-none">
                {quality.score}
                <span className="ml-0.5 font-sans text-[12px] font-bold text-muted"> %</span>
              </span>
            </div>
            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-paper">
              <div
                className={cx(
                  'h-full rounded-full transition-all duration-500',
                  quality.score === 100 ? 'bg-emerald-600' : 'bg-accent',
                )}
                style={{ width: `${quality.score}%` }}
              />
            </div>
            <ul className="mt-4 space-y-3">
              {quality.checks.map((check) => (
                <li key={check.id} className="flex items-start gap-2.5">
                  <span
                    className={cx(
                      'mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full border',
                      check.passed
                        ? 'border-ink bg-ink text-lime'
                        : 'border-line-dark bg-transparent',
                    )}
                  >
                    {check.passed && <Check size={10} strokeWidth={3.2} />}
                  </span>
                  <div className="min-w-0">
                    <p
                      className={cx(
                        'text-[12px] font-bold leading-tight',
                        check.passed ? 'text-ink/75' : 'text-ink',
                      )}
                    >
                      {check.label}
                    </p>
                    {!check.passed && (
                      <p className="mt-0.5 text-[11px] leading-snug text-muted">{check.hint}</p>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </aside>
      </div>

      <Modal
        open={insertTarget !== null}
        onClose={closeInsertDialog}
        labelledBy="insert-variable-title"
        className="max-w-md"
      >
        <form onSubmit={handleInsertSubmit} className="p-6 sm:p-7">
          <div className="grid h-11 w-11 place-items-center rounded-2xl bg-ink text-lime">
            <Braces size={19} strokeWidth={2.1} />
          </div>
          <h2 id="insert-variable-title" className="mt-4 font-display text-[32px] leading-none">
            Variable einfügen
          </h2>
          <p className="mt-2.5 text-[13px] leading-relaxed text-muted">
            Der Platzhalter wird in{' '}
            <strong className="font-bold text-ink">
              {insertTarget ? BLOCK_META[insertTarget.block].label : ''}
            </strong>{' '}
            an der Cursorposition eingefügt.
          </p>

          <label
            htmlFor="insert-variable-name"
            className="mt-5 block text-[12px] font-bold text-ink"
          >
            Name der Variable
          </label>
          <input
            id="insert-variable-name"
            type="text"
            autoFocus
            value={insertName}
            onChange={(event) => {
              setInsertName(event.target.value);
              if (insertError) setInsertError(null);
            }}
            placeholder="z. B. zielgruppe"
            autoComplete="off"
            spellCheck={false}
            className="mt-1.5 h-12 w-full rounded-2xl border border-line bg-paper/45 px-4 font-mono text-[13px] text-ink outline-none transition placeholder:font-sans placeholder:text-muted/50 focus:border-ink/35 focus:bg-cream"
          />
          <div className="mt-2 flex min-h-5 items-center justify-between gap-2">
            <p className="text-[11px] text-muted">
              Buchstaben, Zahlen, _ und - sind erlaubt. Leerzeichen werden zu _.
            </p>
            {insertPreviewName && (
              <code className="shrink-0 rounded-md bg-paper px-2 py-0.5 font-mono text-[11px] font-semibold text-[#b93a0f]">
                {`{{${insertPreviewName}}}`}
              </code>
            )}
          </div>
          {insertError && (
            <p
              role="alert"
              className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-[12px] font-medium text-red-800"
            >
              {insertError}
            </p>
          )}

          <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={closeInsertDialog}
              className="inline-flex h-11 items-center justify-center rounded-full border border-line bg-cream px-5 text-[12.5px] font-bold text-ink transition hover:border-ink/25"
            >
              Abbrechen
            </button>
            <button
              type="submit"
              className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-ink px-5 text-[12.5px] font-bold text-cream transition hover:bg-ink-2"
            >
              <Plus size={16} strokeWidth={2.4} />
              Variable einfügen
            </button>
          </div>
        </form>
      </Modal>

      {existing && (
        <HistoryDialog
          open={historyOpen}
          blueprint={existing}
          backend={backend}
          onClose={() => setHistoryOpen(false)}
          onRestored={handleRestored}
        />
      )}
    </div>
  );
}
