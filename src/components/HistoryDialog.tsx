import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Braces,
  Check,
  GitCommitHorizontal,
  History,
  Loader2,
  RefreshCw,
  RotateCcw,
} from 'lucide-react';
import type {
  Blueprint,
  BlueprintData,
  HistoryEntry,
  PromptBackend,
  RevisionContent,
} from '../types';
import { errorMessage } from '../lib/errors';
import { BLOCK_KEYS, BLOCK_META } from '../lib/prompt';
import { cx, formatDateTime, formatRelative } from '../lib/utils';
import { Modal } from './Modal';
import { PromptText } from './PromptText';

interface HistoryDialogProps {
  open: boolean;
  blueprint: Blueprint;
  backend: PromptBackend;
  onClose: () => void;
  onRestored: (blueprint: Blueprint, data: BlueprintData) => void;
}

interface RevisionDiff {
  labels: string[];
  changedBlocks: Set<string>;
  titleChanged: boolean;
}

function diffRevision(current: BlueprintData, revision: BlueprintData): RevisionDiff {
  const labels: string[] = [];
  const changedBlocks = new Set<string>();
  const titleChanged = current.title !== revision.title;
  if (titleChanged) labels.push('Titel');
  if (current.category !== revision.category) labels.push('Kategorie');
  if (JSON.stringify(current.tags) !== JSON.stringify(revision.tags)) labels.push('Tags');
  for (const key of BLOCK_KEYS) {
    if ((current.blocks[key] ?? '') !== (revision.blocks[key] ?? '')) {
      labels.push(BLOCK_META[key].label);
      changedBlocks.add(key);
    }
  }
  if (JSON.stringify(current.variables) !== JSON.stringify(revision.variables)) {
    labels.push('Variablen');
  }
  return { labels, changedBlocks, titleChanged };
}

function authorLabel(entry: HistoryEntry): string {
  if (entry.authorLogin) return `@${entry.authorLogin}`;
  if (entry.authorName) return entry.authorName;
  return 'Unbekannt';
}

export function HistoryDialog({
  open,
  blueprint,
  backend,
  onClose,
  onRestored,
}: HistoryDialogProps) {
  const [entries, setEntries] = useState<HistoryEntry[] | null>(null);
  const [listLoading, setListLoading] = useState(false);
  const [listError, setListError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [revision, setRevision] = useState<RevisionContent | null>(null);
  const [revisionLoading, setRevisionLoading] = useState(false);
  const [revisionError, setRevisionError] = useState<string | null>(null);
  const [reloading, setReloading] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [restoreError, setRestoreError] = useState<string | null>(null);

  const cacheRef = useRef<Map<string, RevisionContent>>(new Map());
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const close = () => {
    if (restoring) return;
    onCloseRef.current();
  };

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    cacheRef.current = new Map();
    setEntries(null);
    setSelectedId(null);
    setRevision(null);
    setListError(null);
    setRevisionError(null);
    setRestoreError(null);
    setListLoading(true);

    backend
      .listHistory(blueprint.id)
      .then((list) => {
        if (cancelled) return;
        setEntries(list);
        const initial = list.find((entry) => !entry.isCurrent) ?? list[0];
        setSelectedId(initial?.id ?? null);
      })
      .catch((caught) => {
        if (!cancelled) setListError(errorMessage(caught));
      })
      .finally(() => {
        if (!cancelled) setListLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, blueprint.id, backend]);

  useEffect(() => {
    if (!open || !entries || !selectedId) return;
    const entry = entries.find((item) => item.id === selectedId);
    if (!entry) return;
    if (entry.isCurrent) {
      setRevision({ entry, data: blueprint.data });
      setRevisionError(null);
      setRevisionLoading(false);
      return;
    }
    const cached = cacheRef.current.get(selectedId);
    if (cached) {
      setRevision(cached);
      setRevisionError(null);
      setRevisionLoading(false);
      return;
    }
    let cancelled = false;
    setRevision(null);
    setRevisionError(null);
    setRevisionLoading(true);
    backend
      .getRevision(blueprint.id, selectedId)
      .then((content) => {
        cacheRef.current.set(selectedId, content);
        if (!cancelled) setRevision(content);
      })
      .catch((caught) => {
        if (!cancelled) setRevisionError(errorMessage(caught));
      })
      .finally(() => {
        if (!cancelled) setRevisionLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, entries, selectedId, backend, blueprint.id, blueprint.data, reloading]);

  const selectedEntry = useMemo(
    () => entries?.find((entry) => entry.id === selectedId) ?? null,
    [entries, selectedId],
  );

  const diff = useMemo(() => {
    if (!revision) return null;
    return diffRevision(blueprint.data, revision.data);
  }, [revision, blueprint.data]);

  const canRestore = Boolean(
    revision && diff && !revision.entry.isCurrent && diff.labels.length > 0,
  );

  const handleReloadRevision = () => {
    if (!selectedId) return;
    cacheRef.current.delete(selectedId);
    setReloading((value) => !value);
  };

  const handleRestore = async () => {
    if (!selectedId || !canRestore || restoring) return;
    setRestoring(true);
    setRestoreError(null);
    try {
      const result = await backend.restore(blueprint.id, selectedId);
      onRestored(result.blueprint, result.data);
      onCloseRef.current();
    } catch (caught) {
      setRestoreError(errorMessage(caught));
    } finally {
      setRestoring(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={close}
      labelledBy="history-dialog-title"
      className="max-w-5xl"
      closeOnBackdrop={!restoring}
    >
      <div className="flex h-[min(88dvh,780px)] flex-col">
        <header className="shrink-0 border-b border-line px-5 pb-4 pt-5 sm:px-7 sm:pr-16">
          <p className="flex items-center gap-2 font-mono text-[9.5px] font-medium uppercase tracking-[0.22em] text-muted">
            <History size={13} strokeWidth={2.2} />
            Versionsverlauf
          </p>
          <h2
            id="history-dialog-title"
            className="mt-2 truncate pr-4 font-display text-[30px] leading-none sm:text-[34px]"
          >
            {blueprint.data.title}
          </h2>
          <p className="mt-2 text-[12.5px] leading-relaxed text-muted">
            Jede Speicherung erzeugt eine neue Revision. Wähle eine ältere Version, um sie zu
            prüfen und wiederherzustellen.
          </p>
        </header>

        <div className="grid min-h-0 flex-1 grid-rows-[auto_minmax(0,1fr)] md:grid-cols-[276px_minmax(0,1fr)] md:grid-rows-1">
          <div className="scroll-slim max-h-[170px] overflow-y-auto border-b border-line bg-paper/50 p-3 md:max-h-none md:border-b-0 md:border-r">
            {listLoading && (
              <div className="space-y-2 p-1" aria-busy="true" aria-label="Versionen werden geladen">
                {[0, 1, 2].map((item) => (
                  <div key={item} className="animate-pulse rounded-2xl border border-line/70 bg-cream p-3">
                    <div className="h-3 w-24 rounded bg-paper" />
                    <div className="mt-2.5 h-2.5 w-32 rounded bg-paper" />
                  </div>
                ))}
              </div>
            )}

            {listError && !listLoading && (
              <div className="rounded-2xl border border-red-200 bg-red-50 p-3.5 text-[12px] leading-relaxed text-red-800">
                <p className="font-bold">Verlauf nicht verfügbar</p>
                <p className="mt-1">{listError}</p>
                <button
                  type="button"
                  onClick={() => {
                    setListError(null);
                    setListLoading(true);
                    cacheRef.current = new Map();
                    setEntries(null);
                    backend
                      .listHistory(blueprint.id)
                      .then((list) => {
                        setEntries(list);
                        const initial = list.find((entry) => !entry.isCurrent) ?? list[0];
                        setSelectedId(initial?.id ?? null);
                      })
                      .catch((caught) => setListError(errorMessage(caught)))
                      .finally(() => setListLoading(false));
                  }}
                  className="mt-3 inline-flex h-8 items-center gap-1.5 rounded-full border border-red-200 bg-white px-3 text-[11.5px] font-bold text-red-800 transition hover:bg-red-100"
                >
                  <RefreshCw size={12} />
                  Erneut laden
                </button>
              </div>
            )}

            {!listLoading && !listError && entries && entries.length > 0 && (
              <div className="space-y-1.5" role="listbox" aria-label="Versionen">
                {entries.map((entry) => {
                  const active = entry.id === selectedId;
                  return (
                    <button
                      key={entry.id}
                      type="button"
                      role="option"
                      aria-selected={active}
                      onClick={() => setSelectedId(entry.id)}
                      className={cx(
                        'flex w-full items-start gap-2.5 rounded-2xl border px-3 py-3 text-left transition',
                        active
                          ? 'border-ink/15 bg-cream shadow-card'
                          : 'border-transparent hover:border-line hover:bg-cream/70',
                      )}
                    >
                      <span
                        className={cx(
                          'mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-lg border',
                          active
                            ? 'border-ink bg-ink text-lime'
                            : 'border-line bg-cream text-muted',
                        )}
                      >
                        <GitCommitHorizontal size={15} strokeWidth={2.2} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[12.5px] font-bold text-ink">
                            {formatDateTime(entry.committedAt)}
                          </span>
                          {entry.isCurrent && (
                            <span className="rounded-full bg-lime px-2 py-0.5 text-[9px] font-extrabold uppercase tracking-wide text-ink">
                              Aktuell
                            </span>
                          )}
                        </span>
                        <span className="mt-0.5 block truncate text-[11px] text-muted">
                          {formatRelative(entry.committedAt)} · {authorLabel(entry)}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {!listLoading && !listError && entries && entries.length === 0 && (
              <p className="rounded-2xl border border-line bg-cream p-4 text-[12px] leading-relaxed text-muted">
                Für diesen Blueprint wurden noch keine Versionen gefunden.
              </p>
            )}
          </div>

          <div className="scroll-slim min-h-0 overflow-y-auto bg-cream px-5 py-5 sm:px-6">
            {revisionLoading && (
              <div className="animate-pulse space-y-4" aria-busy="true" aria-label="Version wird geladen">
                <div className="h-7 w-2/3 rounded-lg bg-paper" />
                <div className="flex gap-2">
                  <div className="h-5 w-20 rounded-full bg-paper" />
                  <div className="h-5 w-24 rounded-full bg-paper" />
                </div>
                <div className="mt-6 space-y-3 border-t border-line pt-5">
                  <div className="h-3.5 w-28 rounded bg-paper" />
                  <div className="h-3.5 w-full rounded bg-paper" />
                  <div className="h-3.5 w-11/12 rounded bg-paper" />
                  <div className="h-3.5 w-3/4 rounded bg-paper" />
                </div>
                <div className="mt-6 space-y-3 border-t border-line pt-5">
                  <div className="h-3.5 w-24 rounded bg-paper" />
                  <div className="h-3.5 w-full rounded bg-paper" />
                  <div className="h-3.5 w-2/3 rounded bg-paper" />
                </div>
              </div>
            )}

            {revisionError && !revisionLoading && (
              <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-[12.5px] leading-relaxed text-red-800">
                <p className="flex items-center gap-2 font-bold">
                  <AlertCircle size={15} />
                  Version konnte nicht geladen werden
                </p>
                <p className="mt-1.5">{revisionError}</p>
                <button
                  type="button"
                  onClick={handleReloadRevision}
                  className="mt-3 inline-flex h-8 items-center gap-1.5 rounded-full border border-red-200 bg-white px-3 text-[11.5px] font-bold text-red-800 transition hover:bg-red-100"
                >
                  <RefreshCw size={12} />
                  Erneut versuchen
                </button>
              </div>
            )}

            {!revisionLoading && !revisionError && revision && diff && (
              <div>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-mono text-[9.5px] font-medium uppercase tracking-[0.18em] text-muted">
                      {selectedEntry?.isCurrent ? 'Aktuelle Fassung' : 'Ältere Fassung'}
                    </p>
                    <h3 className="mt-1.5 break-words font-display text-[30px] leading-[1.05] sm:text-[34px]">
                      {revision.data.title}
                    </h3>
                  </div>
                  {selectedEntry?.isCurrent ? (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1.5 text-[11px] font-bold text-emerald-800">
                      <Check size={13} strokeWidth={2.6} />
                      Aktuelle Version
                    </span>
                  ) : diff.labels.length > 0 ? (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1.5 text-[11px] font-bold text-amber-900">
                      {diff.labels.length}{' '}
                      {diff.labels.length === 1 ? 'Unterschied' : 'Unterschiede'} zur aktuellen Version
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1.5 text-[11px] font-bold text-emerald-800">
                      <Check size={13} strokeWidth={2.6} />
                      Inhalt identisch mit aktuell
                    </span>
                  )}
                </div>

                {!selectedEntry?.isCurrent && diff.labels.length > 0 && (
                  <div className="mt-4 flex flex-wrap items-center gap-1.5">
                    <span className="mr-1 text-[11px] font-semibold text-muted">Geändert:</span>
                    {diff.labels.map((label) => (
                      <span
                        key={label}
                        className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[10.5px] font-bold text-amber-900"
                      >
                        {label}
                      </span>
                    ))}
                  </div>
                )}

                <div className="mt-4 flex flex-wrap items-center gap-2 text-[11px] text-muted">
                  <span className="rounded-full border border-line bg-paper/70 px-2.5 py-1 font-bold text-ink/70">
                    {revision.data.category}
                  </span>
                  {revision.data.tags.map((tag) => (
                    <span key={tag} className="font-mono text-[10px] lowercase text-muted">
                      #{tag}
                    </span>
                  ))}
                </div>

                <div className="mt-5 space-y-4">
                  {BLOCK_KEYS.map((key) => {
                    const content = revision.data.blocks[key] ?? '';
                    const changed = diff.changedBlocks.has(key);
                    return (
                      <section
                        key={key}
                        className={cx(
                          'rounded-2xl border p-4',
                          changed
                            ? 'border-amber-200 bg-amber-50/40'
                            : 'border-line/80 bg-paper/40',
                        )}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <h4 className="text-[10.5px] font-extrabold uppercase tracking-[0.14em] text-ink/60">
                            {BLOCK_META[key].heading}
                          </h4>
                          {changed && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-800">
                              <span className="h-1.5 w-1.5 rounded-full bg-accent" />
                              geändert
                            </span>
                          )}
                        </div>
                        {content.trim() ? (
                          <p className="mt-2 whitespace-pre-wrap break-words font-mono text-[11.5px] leading-[1.75] text-ink/80">
                            <PromptText text={content} />
                          </p>
                        ) : (
                          <p className="mt-2 text-[12px] italic text-muted/70">
                            In dieser Version nicht gesetzt.
                          </p>
                        )}
                      </section>
                    );
                  })}
                </div>

                {Object.keys(revision.data.variables).length > 0 && (
                  <section className="mt-4 rounded-2xl border border-line/80 bg-paper/40 p-4">
                    <h4 className="flex items-center gap-1.5 text-[10.5px] font-extrabold uppercase tracking-[0.14em] text-ink/60">
                      <Braces size={13} />
                      Variablen ({Object.keys(revision.data.variables).length})
                    </h4>
                    <dl className="mt-3 space-y-2.5">
                      {Object.entries(revision.data.variables).map(([name, def]) => (
                        <div
                          key={name}
                          className="grid gap-1 text-[11.5px] sm:grid-cols-[minmax(0,170px)_minmax(0,1fr)] sm:gap-3"
                        >
                          <dt className="font-mono font-semibold text-ink/80">{`{{${name}}}`}</dt>
                          <dd className="text-muted">
                            {def.defaultValue.trim() ? (
                              <>
                                Standard: <span className="text-ink/70">{def.defaultValue}</span>
                                {def.description.trim() ? ' · ' : ''}
                              </>
                            ) : null}
                            {def.description.trim() || 'Kein Hilfetext'}
                          </dd>
                        </div>
                      ))}
                    </dl>
                  </section>
                )}
              </div>
            )}

            {!revisionLoading && !revisionError && !revision && entries && (
              <div className="grid h-full min-h-[200px] place-items-center text-center">
                <div>
                  <div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl border border-line bg-paper text-muted">
                    <History size={20} />
                  </div>
                  <p className="mt-3 text-[13px] font-semibold text-muted">
                    Wähle links eine Version aus.
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>

        <footer className="shrink-0 border-t border-line bg-cream px-5 py-4 sm:px-7">
          {restoreError && (
            <p
              role="alert"
              className="mb-3 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-[12px] leading-relaxed text-red-800"
            >
              {restoreError}
            </p>
          )}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="max-w-md text-[11.5px] leading-relaxed text-muted">
              Beim Wiederherstellen bleibt der bisherige Stand erhalten. Die gewählte Version wird
              als neue Revision gespeichert.
            </p>
            <div className="flex shrink-0 items-center justify-end gap-2">
              <button
                type="button"
                onClick={close}
                disabled={restoring}
                className="inline-flex h-10 items-center rounded-full border border-line bg-cream px-4 text-[12px] font-bold text-ink transition hover:border-ink/25 disabled:opacity-60"
              >
                Schließen
              </button>
              <button
                type="button"
                onClick={handleRestore}
                disabled={!canRestore || restoring || revisionLoading}
                title={
                  selectedEntry?.isCurrent
                    ? 'Die aktuelle Version ist bereits aktiv.'
                    : diff && diff.labels.length > 0
                      ? 'Diese Version als neue Revision speichern'
                      : 'Keine Unterschiede zur aktuellen Version.'
                }
                className="inline-flex h-10 items-center gap-2 rounded-full bg-ink px-4 text-[12px] font-bold text-cream transition hover:bg-ink-2 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {restoring ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <RotateCcw size={14} strokeWidth={2.2} />
                )}
                {restoring ? 'Wird wiederhergestellt …' : 'Als neue Version wiederherstellen'}
              </button>
            </div>
          </div>
        </footer>
      </div>
    </Modal>
  );
}
