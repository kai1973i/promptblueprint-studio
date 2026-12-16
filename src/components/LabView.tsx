import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Braces,
  Check,
  Copy,
  History,
  ListChecks,
  Lock,
  Pencil,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  TriangleAlert,
  Trophy,
} from 'lucide-react';
import type {
  BlockKey,
  Blueprint,
  LabBlueprintRecord,
  LabCriterionId,
  LabRunDraft,
  LabScores,
  LabTestCase,
  PromptBackend,
  ToastKind,
} from '../types';
import { copyTextToClipboard } from '../lib/clipboard';
import { errorMessage } from '../lib/errors';
import {
  LAB_CRITERIA,
  LAB_SCORE_MAX,
  LAB_SCORE_TOTAL,
  aggregateRuns,
  applyCaseDraft,
  collectCaseVariables,
  compileLabPrompt,
  createLabRun,
  createVariantB,
  emptyLabRunDraft,
  getWinner,
  isVariantBModified,
  loadLabRecord,
  missingRunParts,
  saveLabRecord,
  scoreTotal,
  unfilledPlaceholders,
  updateVariantBBlock,
  valuesForVariables,
  winnerTitle,
} from '../lib/lab';
import { BLOCK_KEYS, BLOCK_META } from '../lib/prompt';
import { categoryStyle, countWords, cx, plural } from '../lib/utils';
import { LabCaseDialog } from './LabCaseDialog';
import { LabHistoryDialog, type LabRevisionSelection } from './LabHistoryDialog';
import { LabRunCard } from './LabRunCard';
import { Modal } from './Modal';
import { WinnerBadge } from './WinnerBadge';

interface LabViewProps {
  blueprint: Blueprint;
  backend: PromptBackend;
  onBack: () => void;
  onToast: (message: string, kind?: ToastKind) => void;
}

const BLOCK_ROWS: Record<BlockKey, number> = {
  role: 2,
  context: 4,
  task: 6,
  constraints: 4,
  outputFormat: 3,
};

function hasDraftContent(draft: LabRunDraft | undefined): boolean {
  if (!draft) return false;
  if (draft.outputA.trim() || draft.outputB.trim() || draft.note.trim()) return true;
  return LAB_CRITERIA.some(
    (criterion) => draft.scoresA[criterion.id] > 0 || draft.scoresB[criterion.id] > 0,
  );
}

function nextCaseName(cases: LabTestCase[]): string {
  const names = new Set(cases.map((item) => item.name.trim().toLowerCase()));
  let number = cases.length + 1;
  let candidate = `Testfall ${number}`;
  while (names.has(candidate.toLowerCase())) {
    number += 1;
    candidate = `Testfall ${number}`;
  }
  return candidate;
}

function formatAverage(value: number): string {
  return value.toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

interface SectionHeadingProps {
  step: string;
  id: string;
  eyebrow: string;
  title: string;
  hint: string;
  actions?: ReactNode;
}

function SectionHeading({ step, id, eyebrow, title, hint, actions }: SectionHeadingProps) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
      <div className="flex min-w-0 items-start gap-3">
        <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-ink font-mono text-[10.5px] font-bold text-lime">
          {step}
        </span>
        <div className="min-w-0">
          <p className="font-mono text-[9.5px] font-medium uppercase tracking-[0.22em] text-muted">
            {eyebrow}
          </p>
          <h2
            id={id}
            className="mt-1.5 break-words font-display text-[30px] leading-none tracking-[-0.01em] sm:text-[34px]"
          >
            {title}
          </h2>
          <p className="mt-2 max-w-2xl text-[12.5px] leading-relaxed text-muted">{hint}</p>
        </div>
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

interface VariantCardProps {
  variant: 'A' | 'B';
  title: string;
  subtitle: string;
  prompt: string;
  placeholders: string[];
  output: string;
  scores: LabScores;
  copied: boolean;
  onCopyPrompt: () => void;
  onOutputChange: (value: string) => void;
  onScoreChange: (criterion: LabCriterionId, value: number) => void;
}

function VariantCard({
  variant,
  title,
  subtitle,
  prompt,
  placeholders,
  output,
  scores,
  copied,
  onCopyPrompt,
  onOutputChange,
  onScoreChange,
}: VariantCardProps) {
  const total = scoreTotal(scores);
  const hasPrompt = prompt.trim().length > 0;
  return (
    <div className="min-w-0 rounded-[22px] border border-line/90 bg-paper/35 p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-ink font-mono text-[12px] font-bold text-lime">
            {variant}
          </span>
          <div className="min-w-0">
            <p className="text-[13px] font-extrabold leading-tight text-ink">{title}</p>
            <p className="mt-0.5 break-words text-[11px] leading-snug text-muted">{subtitle}</p>
          </div>
        </div>
        <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-line bg-cream px-2.5 py-1 font-mono text-[10px] font-semibold text-ink/65">
          <Trophy size={11} strokeWidth={2.1} className="text-accent" />
          {total}/{LAB_SCORE_TOTAL}
        </span>
      </div>

      <div className="mt-4 overflow-hidden rounded-2xl border border-ink/10 bg-ink">
        <div className="flex items-center justify-between gap-2 border-b border-white/10 px-3.5 py-2.5">
          <span className="whitespace-nowrap font-mono text-[9px] font-medium uppercase tracking-[0.18em] text-cream/45">
            Fertiger Prompt
          </span>
          <div className="flex shrink-0 items-center gap-2">
            <span className="hidden font-mono text-[9.5px] font-medium text-cream/35 sm:inline">
              {countWords(prompt)} Wörter
            </span>
            <button
              type="button"
              onClick={onCopyPrompt}
              disabled={!hasPrompt}
              aria-label={`Prompt ${variant} kopieren`}
              title={hasPrompt ? 'Prompt kopieren' : 'Kein Prompt vorhanden'}
              className={cx(
                'inline-flex h-7 items-center gap-1.5 rounded-full border px-2.5 text-[10.5px] font-bold transition disabled:cursor-not-allowed disabled:opacity-40',
                copied
                  ? 'border-lime/30 bg-lime/15 text-lime'
                  : 'border-white/10 bg-white/[0.05] text-cream/70 hover:border-white/20 hover:bg-white/[0.1] hover:text-cream',
              )}
            >
              {copied ? (
                <Check size={12} strokeWidth={2.6} />
              ) : hasPrompt ? (
                <Copy size={12} strokeWidth={2.1} />
              ) : (
                <Lock size={11} strokeWidth={2.1} />
              )}
              {copied ? 'Kopiert' : 'Kopieren'}
            </button>
          </div>
        </div>
        {hasPrompt ? (
          <pre
            tabIndex={0}
            aria-label={`Fertiger Prompt für Variante ${variant}`}
            className="scroll-slim max-h-[260px] overflow-auto whitespace-pre-wrap break-words p-4 font-mono text-[10.5px] leading-[1.75] text-cream/85 outline-none"
          >
            {prompt}
          </pre>
        ) : (
          <div className="px-4 py-5 text-[12px] italic leading-relaxed text-cream/40">
            Kein Prompt – diese Variante hat noch keinen Inhalt.
          </div>
        )}
      </div>

      {placeholders.length > 0 && (
        <p
          role="status"
          className="mt-2 flex items-start gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] leading-relaxed text-amber-900"
        >
          <TriangleAlert size={13} className="mt-0.5 shrink-0" />
          <span>
            Noch Platzhalter im Prompt:{' '}
            <span className="break-all font-mono font-semibold">
              {`{{${placeholders[0]}}}`}
              {placeholders.length > 1 ? ` und ${placeholders.length - 1} weitere` : ''}
            </span>
            . Ergänze den Wert im Testfall oder direkt in Variante B.
          </span>
        </p>
      )}

      <div className="mt-4">
        <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
          <label htmlFor={`lab-output-${variant}`} className="text-[12px] font-bold text-ink">
            Antwort von Variante {variant}
          </label>
          <span className="text-[10.5px] text-muted">Aus deinem KI-Tool hier einfügen</span>
        </div>
        <textarea
          id={`lab-output-${variant}`}
          rows={6}
          value={output}
          onChange={(event) => onOutputChange(event.target.value)}
          placeholder="Antwort der KI hier einfügen …"
          spellCheck
          className="mt-1.5 block w-full resize-y rounded-2xl border border-line bg-cream px-3.5 py-3 text-[13px] leading-[1.65] text-ink outline-none transition placeholder:text-muted/45 focus:border-ink/35"
        />
      </div>

      <div className="mt-4 border-t border-line/70 pt-3.5">
        <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5">
          <p className="text-[12px] font-bold text-ink">Bewertung</p>
          <span className="font-mono text-[9.5px] font-medium uppercase tracking-[0.12em] text-muted">
            1 = schwach · 5 = stark
          </span>
        </div>
        <div className="mt-3 space-y-3">
          {LAB_CRITERIA.map((criterion) => {
            const value = scores[criterion.id];
            return (
              <div
                key={criterion.id}
                className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <p
                    id={`lab-crit-${variant}-${criterion.id}`}
                    className="text-[12px] font-semibold leading-snug text-ink/80"
                  >
                    {criterion.label}
                  </p>
                  <p className="text-[10.5px] leading-snug text-muted">{criterion.hint}</p>
                </div>
                <div
                  role="group"
                  aria-labelledby={`lab-crit-${variant}-${criterion.id}`}
                  className="flex shrink-0 gap-1"
                >
                  {Array.from({ length: LAB_SCORE_MAX }, (_, index) => index + 1).map((number) => {
                    const selected = value === number;
                    return (
                      <button
                        key={number}
                        type="button"
                        onClick={() => onScoreChange(criterion.id, number)}
                        aria-pressed={selected}
                        aria-label={`${criterion.label}: ${number} von ${LAB_SCORE_MAX}`}
                        className={cx(
                          'h-9 w-9 rounded-xl border font-mono text-[11.5px] font-bold transition sm:h-8 sm:w-8',
                          selected
                            ? 'border-ink bg-ink text-cream shadow-[0_4px_10px_-6px_rgba(23,22,20,0.55)]'
                            : 'border-line bg-cream text-ink/55 hover:border-ink/30 hover:text-ink',
                        )}
                      >
                        {number}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

interface StatBoxProps {
  label: string;
  value: string;
  accent: string;
}

function StatBox({ label, value, accent }: StatBoxProps) {
  return (
    <div className="min-w-0 rounded-xl border border-line/70 bg-cream px-3 py-2.5">
      <dt className="font-mono text-[8.5px] font-medium uppercase tracking-[0.12em] text-muted">
        {label}
      </dt>
      <dd className={cx('mt-1.5 font-display text-[24px] leading-none', accent)}>{value}</dd>
    </div>
  );
}

export function LabView({ blueprint, backend, onBack, onToast }: LabViewProps) {
  const dataA = blueprint.data;
  const [record, setRecord] = useState<LabBlueprintRecord>(() => {
    const loaded = loadLabRecord(blueprint.id);
    return loaded.variantB ? loaded : { ...loaded, variantB: createVariantB(dataA) };
  });
  const [selectedCaseId, setSelectedCaseId] = useState<string | null>(
    () => loadLabRecord(blueprint.id).testCases[0]?.id ?? null,
  );
  const [drafts, setDrafts] = useState<Record<string, LabRunDraft>>({});
  const [caseDialog, setCaseDialog] = useState<
    { mode: 'create' } | { mode: 'edit'; testCase: LabTestCase } | null
  >(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [confirm, setConfirm] = useState<
    | { kind: 'deleteCase'; testCaseId: string }
    | { kind: 'deleteRun'; runId: string }
    | { kind: 'resetB' }
    | null
  >(null);
  const [copiedKey, setCopiedKey] = useState<'A' | 'B' | null>(null);
  const copiedTimerRef = useRef<number | null>(null);
  const storageWarnRef = useRef(0);

  useEffect(
    () => () => {
      if (copiedTimerRef.current !== null) window.clearTimeout(copiedTimerRef.current);
    },
    [],
  );

  const variantB = record.variantB ?? createVariantB(dataA);
  const testCases = record.testCases;
  const runs = record.runs;
  const activeTestCase = testCases.find((item) => item.id === selectedCaseId) ?? testCases[0] ?? null;
  const activeCaseId = activeTestCase?.id ?? null;

  const caseDefs = useMemo(
    () => collectCaseVariables(dataA, variantB.data),
    [dataA, variantB.data],
  );
  const isModified = useMemo(() => isVariantBModified(variantB, dataA), [variantB, dataA]);
  const promptA = useMemo(() => compileLabPrompt(dataA, activeTestCase), [dataA, activeTestCase]);
  const promptB = useMemo(
    () => compileLabPrompt(variantB.data, activeTestCase, dataA),
    [variantB.data, dataA, activeTestCase],
  );
  const placeholdersA = useMemo(() => unfilledPlaceholders(promptA), [promptA]);
  const placeholdersB = useMemo(() => unfilledPlaceholders(promptB), [promptB]);
  const aggregate = useMemo(() => aggregateRuns(runs), [runs]);

  const draft = activeCaseId ? drafts[activeCaseId] ?? emptyLabRunDraft() : emptyLabRunDraft();
  const liveTotalA = scoreTotal(draft.scoresA);
  const liveTotalB = scoreTotal(draft.scoresB);
  const liveWinner = getWinner(draft.scoresA, draft.scoresB);

  const promptMissing: string[] = [];
  if (!promptA.trim()) promptMissing.push('Prompt für A');
  if (!promptB.trim()) promptMissing.push('Prompt für B');
  const missingParts = activeTestCase ? [...promptMissing, ...missingRunParts(draft)] : [];
  const ready = Boolean(activeTestCase) && missingParts.length === 0;

  const resolvedValues = activeTestCase
    ? valuesForVariables(caseDefs, activeTestCase.values)
    : {};
  const valueEntries = Object.entries(resolvedValues);

  const title = variantB.data.title || dataA.title;
  const style = categoryStyle(dataA.category);

  const notifyStorageError = (caught: unknown) => {
    const now = Date.now();
    if (now - storageWarnRef.current < 3000) return;
    storageWarnRef.current = now;
    onToast(errorMessage(caught), 'error');
  };

  const applyRecord = (
    next: LabBlueprintRecord,
    options: { memoryFallback?: boolean; throttleError?: boolean } = {},
  ): boolean => {
    try {
      saveLabRecord(blueprint.id, next);
      setRecord(next);
      return true;
    } catch (caught) {
      if (options.memoryFallback) setRecord(next);
      if (options.throttleError) notifyStorageError(caught);
      else onToast(errorMessage(caught), 'error');
      return false;
    }
  };

  const openCreateCase = () => setCaseDialog({ mode: 'create' });

  const patchDraft = (patch: Partial<LabRunDraft>) => {
    if (!activeCaseId) return;
    setDrafts((previous) => {
      const base = previous[activeCaseId] ?? emptyLabRunDraft();
      return { ...previous, [activeCaseId]: { ...base, ...patch } };
    });
  };

  const handleScoreChange = (variant: 'A' | 'B', criterion: LabCriterionId, value: number) => {
    if (!activeCaseId) return;
    setDrafts((previous) => {
      const base = previous[activeCaseId] ?? emptyLabRunDraft();
      const scoreKey = variant === 'A' ? 'scoresA' : 'scoresB';
      const nextScores: LabScores = {
        ...base[scoreKey],
        [criterion]: base[scoreKey][criterion] === value ? 0 : value,
      };
      return { ...previous, [activeCaseId]: { ...base, [scoreKey]: nextScores } };
    });
  };

  const handleCopyPrompt = async (variant: 'A' | 'B') => {
    const prompt = variant === 'A' ? promptA : promptB;
    if (!prompt.trim()) return;
    const success = await copyTextToClipboard(prompt);
    if (!success) {
      onToast('Kopieren war nicht möglich. Markiere den Prompt und kopiere ihn von Hand.', 'error');
      return;
    }
    setCopiedKey(variant);
    if (copiedTimerRef.current !== null) window.clearTimeout(copiedTimerRef.current);
    copiedTimerRef.current = window.setTimeout(() => setCopiedKey(null), 1800);
  };

  const handleSaveCase = (draftInput: { name: string; values: Record<string, string> }) => {
    const existing = caseDialog?.mode === 'edit' ? caseDialog.testCase : undefined;
    const saved = applyCaseDraft(existing, draftInput, caseDefs);
    const exists = record.testCases.some((item) => item.id === saved.id);
    const nextCases = exists
      ? record.testCases.map((item) => (item.id === saved.id ? saved : item))
      : [...record.testCases, saved];
    if (applyRecord({ ...record, testCases: nextCases })) {
      setSelectedCaseId(saved.id);
      setCaseDialog(null);
      onToast(
        exists ? `Testfall „${saved.name}“ gespeichert.` : `Testfall „${saved.name}“ angelegt.`,
        'success',
      );
    }
  };

  const handleDeleteCase = (caseId: string) => {
    const nextCases = record.testCases.filter((item) => item.id !== caseId);
    if (!applyRecord({ ...record, testCases: nextCases })) return;
    setDrafts((previous) => {
      const next = { ...previous };
      delete next[caseId];
      return next;
    });
    if (activeCaseId === caseId) setSelectedCaseId(nextCases[0]?.id ?? null);
    setConfirm(null);
    onToast('Testfall gelöscht. Gespeicherte Läufe bleiben erhalten.', 'success');
  };

  const handleDeleteRun = (runId: string) => {
    const nextRuns = record.runs.filter((item) => item.id !== runId);
    if (!applyRecord({ ...record, runs: nextRuns })) return;
    setConfirm(null);
    onToast('Lauf gelöscht.', 'success');
  };

  const handleBlockChange = (key: BlockKey, value: string) => {
    const nextVariant = updateVariantBBlock(variantB, key, value);
    applyRecord(
      { ...record, variantB: nextVariant },
      { memoryFallback: true, throttleError: true },
    );
  };

  const handleResetB = () => {
    if (!applyRecord({ ...record, variantB: createVariantB(dataA) })) return;
    setConfirm(null);
    onToast('Variante B wurde auf den aktuellen Blueprint zurückgesetzt.', 'info');
  };

  const handleSelectRevision = (selection: LabRevisionSelection): boolean => {
    const nextVariant = createVariantB(selection.data, {
      basisLabel: selection.basisLabel,
      sourceRevisionId: selection.sourceRevisionId,
    });
    if (!applyRecord({ ...record, variantB: nextVariant })) return false;
    setHistoryOpen(false);
    onToast(`Als Variante B geladen: ${selection.basisLabel}.`, 'success');
    return true;
  };

  const handleSaveRun = () => {
    if (!activeTestCase || !ready || !activeCaseId) return;
    try {
      const run = createLabRun({
        blueprintId: blueprint.id,
        testCase: {
          id: activeTestCase.id,
          name: activeTestCase.name,
          values: resolvedValues,
        },
        variantBLabel: variantB.basisLabel,
        promptA,
        promptB,
        outputA: draft.outputA,
        outputB: draft.outputB,
        scoresA: draft.scoresA,
        scoresB: draft.scoresB,
        note: draft.note,
      });
      if (!applyRecord({ ...record, runs: [run, ...record.runs] })) return;
      setDrafts((previous) => {
        const next = { ...previous };
        delete next[activeCaseId];
        return next;
      });
      const verdict =
        run.winner === 'tie'
          ? `Unentschieden (${run.totalA}:${run.totalB})`
          : `Variante ${run.winner} gewinnt (${run.totalA}:${run.totalB})`;
      onToast(`Lauf gespeichert: ${verdict}.`, 'success');
    } catch (caught) {
      onToast(errorMessage(caught), 'error');
    }
  };

  let confirmTitle = '';
  let confirmBody: ReactNode = null;
  let confirmLabel = '';
  let confirmDanger = false;
  let confirmAction: () => void = () => undefined;

  if (confirm?.kind === 'deleteCase') {
    const target = record.testCases.find((item) => item.id === confirm.testCaseId);
    const runCount = record.runs.filter((item) => item.testCaseId === confirm.testCaseId).length;
    confirmTitle = 'Testfall löschen?';
    confirmBody = (
      <>
        Der Testfall „<strong className="font-bold text-ink">{target?.name ?? 'Unbenannter Testfall'}</strong>
        “ wird entfernt.{' '}
        {runCount > 0
          ? `Gespeicherte Läufe (${runCount}) bleiben in der Liste erhalten.`
          : 'Gespeicherte Läufe bleiben erhalten.'}
      </>
    );
    confirmLabel = 'Testfall löschen';
    confirmDanger = true;
    confirmAction = () => handleDeleteCase(confirm.testCaseId);
  } else if (confirm?.kind === 'deleteRun') {
    const target = record.runs.find((item) => item.id === confirm.runId);
    confirmTitle = 'Lauf löschen?';
    confirmBody = (
      <>
        Der gespeicherte Lauf „
        <strong className="font-bold text-ink">{target?.testCaseName ?? 'Unbenannter Testfall'}</strong>
        “ wird dauerhaft gelöscht. Das lässt sich nicht rückgängig machen.
      </>
    );
    confirmLabel = 'Lauf löschen';
    confirmDanger = true;
    confirmAction = () => handleDeleteRun(confirm.runId);
  } else if (confirm?.kind === 'resetB') {
    confirmTitle = 'Variante B zurücksetzen?';
    confirmBody = (
      <>
        Variante B wird wieder zur Kopie des aktuellen Blueprints A. Dein eigener Entwurf für B geht
        verloren. Nicht gespeicherte Antworten und Bewertungen bleiben stehen.
      </>
    );
    confirmLabel = 'Auf A zurücksetzen';
    confirmAction = handleResetB;
  }

  const verdictHeading = liveWinner ? winnerTitle(liveWinner) : 'Noch kein Ergebnis';
  const eligibilityLabel = ready ? 'Speicherbar' : 'Noch unvollständig';

  return (
    <div className="mx-auto w-full max-w-[1460px] px-4 pb-24 sm:px-7 xl:px-10">
      <div className="sticky top-[64px] z-20 -mx-4 mb-3 border-b border-line/70 bg-paper/90 px-4 py-3 backdrop-blur sm:-mx-7 sm:px-7 lg:top-0 xl:-mx-10 xl:px-10">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-[12.5px] font-bold text-muted transition hover:bg-ink/[0.05] hover:text-ink"
            >
              <ArrowLeft size={16} strokeWidth={2.2} />
              <span className="hidden sm:inline">Bibliothek</span>
              <span className="sm:hidden">Zurück</span>
            </button>
            <span
              className="hidden max-w-[200px] truncate text-[12px] font-semibold text-muted md:inline xl:max-w-[340px]"
              title={dataA.title}
            >
              <span className="text-line-dark">/</span>{' '}
              <span className="font-mono text-[10px] font-medium uppercase tracking-[0.18em]">Labor</span>{' '}
              <span className="text-line-dark">/</span> {title}
            </span>
            <span className="hidden shrink-0 items-center gap-1.5 rounded-full border border-line bg-cream px-2.5 py-1 text-[10.5px] font-bold text-ink/60 xl:inline-flex">
              <Lock size={11} strokeWidth={2.2} className="text-accent" />
              Lokal · keine KI-Aufrufe
            </span>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={openCreateCase}
              aria-label="Neuen Testfall anlegen"
              className="inline-flex h-10 items-center gap-1.5 rounded-full bg-ink px-3.5 text-[12px] font-bold text-cream transition hover:bg-ink-2 sm:px-4"
            >
              <Plus size={15} strokeWidth={2.4} />
              <span className="hidden sm:inline">Neuer Testfall</span>
              <span className="sm:hidden">Testfall</span>
            </button>
          </div>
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
            {dataA.category}
          </span>
          {dataA.tags.map((tag) => (
            <span
              key={tag}
              className="rounded-md border border-line/80 bg-cream px-2 py-0.5 font-mono text-[10px] font-medium lowercase text-ink/55"
            >
              #{tag}
            </span>
          ))}
          <span className="inline-flex items-center gap-1.5 rounded-full border border-ink/10 bg-cream px-2.5 py-1 text-[11px] font-bold text-ink/65">
            <Lock size={11} strokeWidth={2.2} className="text-accent" />
            Nur lokal gespeichert
          </span>
        </div>
        <h1 className="mt-4 max-w-4xl break-words font-display text-[40px] leading-[0.98] tracking-[-0.012em] sm:text-[52px] xl:text-[56px]">
          {dataA.title}
        </h1>
        <p className="mt-4 max-w-2xl text-[13.5px] leading-relaxed text-muted">
          Vergleiche den aktuellen Blueprint (A) mit einer eigenen Fassung (B). Beide bekommen
          dieselben Eingaben, du bewertest die Antworten und hältst fest, welche Fassung gewinnt.
        </p>
      </div>

      <div className="space-y-5">
        <section
          aria-labelledby="lab-step-cases"
          className="rounded-[28px] border border-line bg-cream p-4 shadow-card sm:p-6"
        >
          <SectionHeading
            step="01"
            id="lab-step-cases"
            eyebrow="Testfälle"
            title="Testfälle"
            hint="Jeder Testfall füllt die Variablen mit festen Werten – so laufen beide Varianten mit denselben Eingaben. Der aktuelle Blueprint A bleibt unverändert."
            actions={
              <button
                type="button"
                onClick={openCreateCase}
                className="inline-flex h-10 items-center gap-1.5 rounded-full border border-ink/15 bg-cream px-3.5 text-[12px] font-bold text-ink transition hover:border-ink/30 hover:bg-paper"
              >
                <Plus size={14} strokeWidth={2.4} />
                Testfall anlegen
              </button>
            }
          />

          {testCases.length === 0 ? (
            <div className="mt-5 rounded-[22px] border border-dashed border-ink/20 bg-paper/35 px-5 py-8 text-center">
              <div className="mx-auto grid h-11 w-11 place-items-center rounded-2xl border border-ink/10 bg-cream text-ink shadow-card">
                <ListChecks size={19} strokeWidth={2} />
              </div>
              <h3 className="mt-3 font-display text-[26px] leading-tight">Noch kein Testfall.</h3>
              <p className="mx-auto mt-1.5 max-w-md text-[12.5px] leading-relaxed text-muted">
                Lege einen Testfall mit Werten für deine Variablen an. Danach siehst du hier die
                fertigen Prompts für A und B.
              </p>
              <button
                type="button"
                onClick={openCreateCase}
                className="mt-4 inline-flex h-10 items-center gap-2 rounded-full bg-ink px-4 text-[12px] font-bold text-cream transition hover:bg-ink-2"
              >
                <Plus size={14} strokeWidth={2.4} />
                Ersten Testfall anlegen
              </button>
            </div>
          ) : (
            <div className="mt-5">
              <div
                className="scroll-slim -mx-1 flex items-center gap-2 overflow-x-auto px-1 pb-2"
                role="group"
                aria-label="Testfall auswählen"
              >
                {testCases.map((testCase) => {
                  const active = testCase.id === activeCaseId;
                  const hasDraft = hasDraftContent(drafts[testCase.id]);
                  return (
                    <button
                      key={testCase.id}
                      type="button"
                      onClick={() => setSelectedCaseId(testCase.id)}
                      aria-pressed={active}
                      title={testCase.name}
                      className={cx(
                        'inline-flex h-9 max-w-[220px] shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-[11.5px] font-bold transition',
                        active
                          ? 'border-ink bg-ink text-cream shadow-[0_8px_18px_-12px_rgba(23,22,20,0.8)]'
                          : 'border-line bg-cream text-ink/65 hover:border-ink/25 hover:text-ink',
                      )}
                    >
                      <span className="truncate">{testCase.name}</span>
                      {hasDraft && (
                        <span
                          className={cx(
                            'h-1.5 w-1.5 shrink-0 rounded-full',
                            active ? 'bg-lime' : 'bg-accent',
                          )}
                        />
                      )}
                    </button>
                  );
                })}
              </div>

              {activeTestCase && (
                <div className="rounded-2xl border border-line/80 bg-paper/45 p-3.5 sm:p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2.5">
                    <div className="min-w-0">
                      <p className="font-mono text-[9px] font-medium uppercase tracking-[0.2em] text-muted">
                        Ausgewählter Testfall
                      </p>
                      <p className="mt-1 break-words text-[14.5px] font-extrabold text-ink">
                        {activeTestCase.name}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setCaseDialog({ mode: 'edit', testCase: activeTestCase })}
                        aria-label={`Testfall ${activeTestCase.name} bearbeiten`}
                        className="inline-flex h-9 items-center gap-1.5 rounded-full border border-line bg-cream px-3 text-[11.5px] font-bold text-ink/75 transition hover:border-ink/25 hover:text-ink"
                      >
                        <Pencil size={13} strokeWidth={2.2} />
                        Bearbeiten
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setConfirm({ kind: 'deleteCase', testCaseId: activeTestCase.id })
                        }
                        aria-label={`Testfall ${activeTestCase.name} löschen`}
                        className="inline-flex h-9 items-center gap-1.5 rounded-full border border-line bg-cream px-3 text-[11.5px] font-bold text-ink/60 transition hover:border-red-200 hover:bg-red-50 hover:text-red-700"
                      >
                        <Trash2 size={13} strokeWidth={2.1} />
                        Löschen
                      </button>
                    </div>
                  </div>

                  {valueEntries.length > 0 ? (
                    <dl className="mt-3.5 grid gap-2.5 border-t border-line/70 pt-3.5 sm:grid-cols-2 xl:grid-cols-3">
                      {valueEntries.map(([name, value]) => (
                        <div
                          key={name}
                          className="min-w-0 rounded-xl border border-line/70 bg-cream px-3 py-2.5"
                        >
                          <dt className="truncate font-mono text-[10px] font-semibold text-[#a83a12]">
                            {`{{${name}}}`}
                          </dt>
                          <dd
                            className={cx(
                              'mt-1 whitespace-pre-wrap break-words text-[12px] leading-relaxed',
                              value.trim() ? 'text-ink/80' : 'italic text-muted/70',
                            )}
                          >
                            {value.trim() ? value : 'Leer – Platzhalter bleibt sichtbar'}
                          </dd>
                        </div>
                      ))}
                    </dl>
                  ) : (
                    <p className="mt-3.5 border-t border-line/70 pt-3.5 text-[12px] leading-relaxed text-muted">
                      Dieser Blueprint nutzt keine Variablen. Der Testfall braucht nur einen Namen.
                    </p>
                  )}
                </div>
              )}
            </div>
          )}
        </section>

        <section
          aria-labelledby="lab-step-b"
          className="rounded-[28px] border border-line bg-cream p-4 shadow-card sm:p-6"
        >
          <SectionHeading
            step="02"
            id="lab-step-b"
            eyebrow="Variante B"
            title="Deine Vergleichsfassung"
            hint="Passe B direkt an oder starte aus einer früheren Version. Variablen wie {{name}} funktionieren auch in B; fehlende Werte fallen auf den Standardwert zurück."
            actions={
              <>
                <button
                  type="button"
                  onClick={() => setHistoryOpen(true)}
                  className="inline-flex h-10 items-center gap-1.5 rounded-full border border-ink/15 bg-cream px-3.5 text-[12px] font-bold text-ink transition hover:border-ink/30 hover:bg-paper"
                >
                  <History size={14} strokeWidth={2.2} />
                  Aus Verlauf laden
                </button>
                <button
                  type="button"
                  onClick={() => setConfirm({ kind: 'resetB' })}
                  disabled={!isModified}
                  title={
                    isModified
                      ? 'Variante B auf den aktuellen Blueprint zurücksetzen'
                      : 'Variante B ist bereits identisch mit A'
                  }
                  className="inline-flex h-10 items-center gap-1.5 rounded-full border border-ink/15 bg-cream px-3.5 text-[12px] font-bold text-ink transition hover:border-ink/30 hover:bg-paper disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <RotateCcw size={14} strokeWidth={2.2} />
                  Auf A zurücksetzen
                </button>
              </>
            }
          />

          <div className="mt-5 flex flex-wrap items-center gap-2">
            <span className="inline-flex min-w-0 items-center gap-1.5 rounded-full border border-line bg-paper/50 px-3 py-1.5 text-[11.5px] font-semibold text-ink/70">
              <History size={12} strokeWidth={2.1} className="shrink-0 text-muted" />
              <span className="break-words">Basis: {variantB.basisLabel}</span>
            </span>
            <span
              className={cx(
                'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold',
                isModified
                  ? 'border-amber-200 bg-amber-50 text-amber-900'
                  : 'border-line bg-paper text-muted',
              )}
            >
              {isModified ? (
                <>
                  <Pencil size={11} strokeWidth={2.2} />
                  Geändert gegenüber A
                </>
              ) : (
                'Noch identisch mit A'
              )}
            </span>
          </div>

          <div className="mt-4 grid items-start gap-4 lg:grid-cols-2">
            {BLOCK_KEYS.map((key, index) => {
              const meta = BLOCK_META[key];
              return (
                <div
                  key={key}
                  className={cx('min-w-0', key === 'task' ? 'lg:col-span-2' : undefined)}
                >
                  <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                    <label
                      htmlFor={`lab-block-${key}`}
                      className="text-[12.5px] font-extrabold text-ink"
                    >
                      <span className="mr-1.5 font-mono text-[10px] font-medium text-muted/60">
                        {String(index + 1).padStart(2, '0')}
                      </span>
                      {meta.label}
                    </label>
                    <span className="hidden text-[11px] leading-snug text-muted sm:inline">
                      · {meta.hint}
                    </span>
                  </div>
                  <textarea
                    id={`lab-block-${key}`}
                    rows={BLOCK_ROWS[key]}
                    value={variantB.data.blocks[key]}
                    onChange={(event) => handleBlockChange(key, event.target.value)}
                    placeholder={meta.placeholder}
                    spellCheck
                    className="mt-1.5 block w-full resize-y rounded-2xl border border-line bg-paper/45 px-4 py-3 text-[13px] leading-[1.65] text-ink outline-none transition placeholder:text-muted/45 focus:border-ink/35 focus:bg-cream"
                  />
                </div>
              );
            })}
          </div>
        </section>

        <section
          aria-labelledby="lab-step-run"
          className="rounded-[28px] border border-line bg-cream p-4 shadow-card sm:p-6"
        >
          <SectionHeading
            step="03"
            id="lab-step-run"
            eyebrow="Vergleich"
            title="Prompts testen und bewerten"
            hint="Kopiere beide Prompts in dein KI-Tool, füge die Antworten hier ein und vergib pro Variante Punkte in drei Kriterien. Es gibt keine automatischen KI-Aufrufe."
          />

          <div className="mt-5">
            {!activeTestCase ? (
              <div className="rounded-[22px] border border-dashed border-ink/20 bg-paper/35 px-5 py-8 text-center">
                <div className="mx-auto grid h-11 w-11 place-items-center rounded-2xl border border-ink/10 bg-cream text-ink shadow-card">
                  <Braces size={19} strokeWidth={2} />
                </div>
                <h3 className="mt-3 font-display text-[26px] leading-tight">
                  Lege zuerst einen Testfall an.
                </h3>
                <p className="mx-auto mt-1.5 max-w-md text-[12.5px] leading-relaxed text-muted">
                  Ohne Testfall fehlen die Werte für die Variablen. Danach siehst du hier beide
                  fertigen Prompts und kannst den Vergleich starten.
                </p>
                <button
                  type="button"
                  onClick={openCreateCase}
                  className="mt-4 inline-flex h-10 items-center gap-2 rounded-full bg-ink px-4 text-[12px] font-bold text-cream transition hover:bg-ink-2"
                >
                  <Plus size={14} strokeWidth={2.4} />
                  Testfall anlegen
                </button>
              </div>
            ) : (
              <>
                <div className="grid items-start gap-4 xl:grid-cols-2">
                  <VariantCard
                    variant="A"
                    title="Variante A"
                    subtitle={`Aktueller Blueprint · ${dataA.category}`}
                    prompt={promptA}
                    placeholders={placeholdersA}
                    output={draft.outputA}
                    scores={draft.scoresA}
                    copied={copiedKey === 'A'}
                    onCopyPrompt={() => void handleCopyPrompt('A')}
                    onOutputChange={(value) => patchDraft({ outputA: value })}
                    onScoreChange={(criterion, value) =>
                      handleScoreChange('A', criterion, value)
                    }
                  />
                  <VariantCard
                    variant="B"
                    title="Variante B"
                    subtitle={`Basis: ${variantB.basisLabel}`}
                    prompt={promptB}
                    placeholders={placeholdersB}
                    output={draft.outputB}
                    scores={draft.scoresB}
                    copied={copiedKey === 'B'}
                    onCopyPrompt={() => void handleCopyPrompt('B')}
                    onOutputChange={(value) => patchDraft({ outputB: value })}
                    onScoreChange={(criterion, value) =>
                      handleScoreChange('B', criterion, value)
                    }
                  />
                </div>

                <div className="mt-5 rounded-[22px] border border-line/90 bg-paper/40 p-4 sm:p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-mono text-[9.5px] font-medium uppercase tracking-[0.22em] text-muted">
                        Verdikt
                      </p>
                      <h3
                        id="lab-verdict-heading"
                        className="mt-1.5 break-words font-display text-[30px] leading-none sm:text-[36px]"
                      >
                        {verdictHeading}
                      </h3>
                      <p className="mt-2 text-[12px] leading-relaxed text-muted">
                        A <strong className="font-mono font-semibold text-ink">{liveTotalA}</strong>{' '}
                        Punkte · B{' '}
                        <strong className="font-mono font-semibold text-ink">{liveTotalB}</strong>{' '}
                        Punkte (je maximal {LAB_SCORE_TOTAL})
                      </p>
                    </div>
                    {liveWinner ? (
                      <WinnerBadge winner={liveWinner} />
                    ) : (
                      <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-line bg-cream px-2.5 py-1 text-[11px] font-bold text-muted">
                        {eligibilityLabel}
                      </span>
                    )}
                  </div>

                  <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
                    {(
                      [
                        { key: 'A' as const, total: liveTotalA },
                        { key: 'B' as const, total: liveTotalB },
                      ]
                    ).map((item) => {
                      const isLeading = liveWinner === item.key;
                      const percent = Math.min(100, Math.round((item.total / LAB_SCORE_TOTAL) * 100));
                      return (
                        <div
                          key={item.key}
                          className={cx(
                            'rounded-2xl border px-3.5 py-3',
                            isLeading
                              ? 'border-ink/20 bg-cream'
                              : 'border-line/80 bg-cream/60',
                          )}
                        >
                          <div className="flex items-center justify-between gap-2 text-[11.5px] font-bold text-ink/70">
                            <span>
                              Variante {item.key}
                              {isLeading ? ' · vorn' : ''}
                            </span>
                            <span className="font-mono">
                              {item.total}/{LAB_SCORE_TOTAL}
                            </span>
                          </div>
                          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-line/60">
                            <div
                              className={cx(
                                'h-full rounded-full transition-all duration-300',
                                item.key === 'A' ? 'bg-[#2563eb]' : 'bg-emerald-600',
                              )}
                              style={{ width: `${percent}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="mt-4">
                    <div className="flex items-baseline justify-between gap-2">
                      <label htmlFor="lab-run-note" className="text-[12px] font-bold text-ink">
                        Notiz <span className="font-normal text-muted">(optional)</span>
                      </label>
                      <span className="text-[10.5px] text-muted">Für den Bericht</span>
                    </div>
                    <textarea
                      id="lab-run-note"
                      rows={2}
                      value={draft.note}
                      onChange={(event) => patchDraft({ note: event.target.value })}
                      placeholder="Was ist dir aufgefallen? Z. B. „Kürzer, aber ein Hinweis fehlt.“"
                      spellCheck
                      className="mt-1.5 block w-full resize-y rounded-2xl border border-line bg-cream px-3.5 py-2.5 text-[12.5px] leading-relaxed text-ink outline-none transition placeholder:text-muted/45 focus:border-ink/35"
                    />
                  </div>

                  <div className="mt-4 flex flex-col-reverse gap-2.5 border-t border-line/70 pt-4 sm:flex-row sm:items-center sm:justify-between">
                    <p role="status" className="flex items-start gap-1.5 text-[11.5px] leading-relaxed text-muted">
                      {ready ? (
                        <Check size={14} strokeWidth={2.4} className="mt-0.5 shrink-0 text-emerald-600" />
                      ) : (
                        <TriangleAlert size={14} className="mt-0.5 shrink-0 text-amber-600" />
                      )}
                      <span>
                        {ready
                          ? 'Bereit zum Speichern: Beide Prompts, beide Antworten und alle Bewertungen sind vorhanden.'
                          : `Noch offen: ${missingParts.join(', ')}.`}
                      </span>
                    </p>
                    <button
                      type="button"
                      onClick={handleSaveRun}
                      disabled={!ready}
                      title={
                        ready
                          ? 'Lauf lokal speichern'
                          : `Noch offen: ${missingParts.join(', ')}`
                      }
                      className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-full bg-ink px-5 text-[12.5px] font-bold text-cream transition hover:bg-ink-2 disabled:cursor-not-allowed disabled:bg-ink/25 disabled:text-cream/70"
                    >
                      <Save size={15} strokeWidth={2.2} />
                      Lauf speichern
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </section>

        <section
          aria-labelledby="lab-step-runs"
          className="rounded-[28px] border border-line bg-cream p-4 shadow-card sm:p-6"
        >
          <SectionHeading
            step="04"
            id="lab-step-runs"
            eyebrow="Ergebnisse"
            title="Gespeicherte Läufe"
            hint="Jeder Lauf hält Prompts, Antworten, Bewertungen und Eingaben als Momentaufnahme fest. Alte Läufe bleiben erhalten, auch wenn du Testfälle oder Variante B später änderst."
          />

          <div className="mt-5">
            {runs.length === 0 ? (
              <div className="rounded-[22px] border border-dashed border-ink/20 bg-paper/35 px-5 py-8 text-center">
                <div className="mx-auto grid h-11 w-11 place-items-center rounded-2xl border border-ink/10 bg-cream text-ink shadow-card">
                  <Trophy size={19} strokeWidth={2} />
                </div>
                <h3 className="mt-3 font-display text-[26px] leading-tight">
                  Noch keine Läufe gespeichert.
                </h3>
                <p className="mx-auto mt-1.5 max-w-md text-[12.5px] leading-relaxed text-muted">
                  Sobald du einen Vergleich speicherst, erscheint er hier – mit Sieger, Punkten,
                  Details und Markdown-Bericht.
                </p>
              </div>
            ) : (
              <>
                <div className="mb-4 rounded-2xl border border-line/80 bg-paper/45 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-mono text-[9.5px] font-medium uppercase tracking-[0.2em] text-muted">
                      Auswertung · <span className="text-ink">{plural(aggregate.total, 'Lauf', 'Läufe')}</span>
                    </p>
                    {aggregate.leader && <WinnerBadge winner={aggregate.leader} />}
                  </div>
                  <p className="mt-2 text-[13px] font-bold leading-snug text-ink">
                    {aggregate.leaderText}
                  </p>
                  <dl className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                    <StatBox label="Siege A" value={String(aggregate.winsA)} accent="text-[#1d4ed8]" />
                    <StatBox
                      label="Siege B"
                      value={String(aggregate.winsB)}
                      accent="text-emerald-700"
                    />
                    <StatBox
                      label="Unentschieden"
                      value={String(aggregate.ties)}
                      accent="text-ink/60"
                    />
                    <StatBox
                      label="Ø Punkte A : B"
                      value={`${formatAverage(aggregate.averageA)} : ${formatAverage(aggregate.averageB)}`}
                      accent="text-ink"
                    />
                  </dl>
                </div>
                <div className="space-y-3">
                  {runs.map((run) => (
                    <LabRunCard
                      key={run.id}
                      run={run}
                      blueprintTitle={dataA.title}
                      onDelete={(item) => setConfirm({ kind: 'deleteRun', runId: item.id })}
                      onToast={onToast}
                    />
                  ))}
                </div>
              </>
            )}
          </div>
        </section>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[22px] border border-line/80 bg-cream/60 px-4 py-3.5 text-[11.5px] leading-relaxed text-muted">
          <p className="flex min-w-0 items-start gap-2">
            <AlertCircle size={14} className="mt-0.5 shrink-0" />
            <span>
              Labor-Daten bleiben in diesem Browser unter <code className="font-mono text-[10.5px]">pbs:lab:v1</code>{' '}
              und werden nicht mit GitHub synchronisiert. Beim Löschen des Blueprints wird auch
              sein Labor entfernt.
            </span>
          </p>
          <button
            type="button"
            onClick={onBack}
            className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-line bg-cream px-3.5 text-[11.5px] font-bold text-ink/70 transition hover:border-ink/25 hover:text-ink"
          >
            Zur Bibliothek
            <ArrowRight size={13} strokeWidth={2.2} />
          </button>
        </div>
      </div>

      <LabCaseDialog
        open={caseDialog !== null}
        mode={caseDialog?.mode ?? 'create'}
        initial={caseDialog?.mode === 'edit' ? caseDialog.testCase : undefined}
        variables={caseDefs}
        suggestedName={nextCaseName(record.testCases)}
        onClose={() => setCaseDialog(null)}
        onSave={handleSaveCase}
      />

      <LabHistoryDialog
        open={historyOpen}
        blueprintId={blueprint.id}
        blueprintTitle={dataA.title}
        backend={backend}
        onClose={() => setHistoryOpen(false)}
        onSelect={handleSelectRevision}
      />

      <Modal
        open={confirm !== null}
        onClose={() => setConfirm(null)}
        labelledBy="lab-confirm-title"
        className="max-w-md"
      >
        {confirm && (
          <div className="p-6 sm:p-7">
            <div
              className={cx(
                'grid h-12 w-12 place-items-center rounded-2xl border',
                confirm.kind === 'resetB'
                  ? 'border-ink/10 bg-paper text-ink'
                  : 'border-red-200 bg-red-50 text-red-700',
              )}
            >
              {confirm.kind === 'resetB' ? (
                <RotateCcw size={20} strokeWidth={2.1} />
              ) : (
                <TriangleAlert size={20} strokeWidth={2.1} />
              )}
            </div>
            <h2
              id="lab-confirm-title"
              className="mt-5 font-display text-[32px] leading-none"
            >
              {confirmTitle}
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-muted">{confirmBody}</p>
            <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setConfirm(null)}
                className="inline-flex h-11 items-center justify-center rounded-full border border-line bg-cream px-5 text-[12.5px] font-bold text-ink transition hover:border-ink/25"
              >
                Abbrechen
              </button>
              <button
                type="button"
                onClick={confirmAction}
                className={cx(
                  'inline-flex h-11 items-center justify-center gap-2 rounded-full px-5 text-[12.5px] font-bold text-white transition',
                  confirmDanger
                    ? 'bg-[#b42318] hover:bg-[#991b12]'
                    : 'bg-ink text-cream hover:bg-ink-2',
                )}
              >
                {confirmLabel}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
