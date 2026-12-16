import { useEffect, useState } from 'react';
import { AlertCircle, History, Loader2 } from 'lucide-react';
import type { BlueprintData, HistoryEntry, PromptBackend } from '../types';
import { errorMessage } from '../lib/errors';
import { formatDateTime } from '../lib/utils';
import { Modal } from './Modal';

export interface LabRevisionSelection {
  data: BlueprintData;
  basisLabel: string;
  sourceRevisionId: string;
}

interface LabHistoryDialogProps {
  open: boolean;
  blueprintId: string;
  blueprintTitle: string;
  backend: PromptBackend;
  onClose: () => void;
  /** Returns true when the selected version was applied and the dialog can close. */
  onSelect: (selection: LabRevisionSelection) => boolean;
}

export function LabHistoryDialog({
  open,
  blueprintId,
  blueprintTitle,
  backend,
  onClose,
  onSelect,
}: LabHistoryDialogProps) {
  const [entries, setEntries] = useState<HistoryEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setEntries([]);
    setError(null);
    setLoadingId(null);
    setLoading(true);
    backend
      .listHistory(blueprintId)
      .then((list) => {
        if (!cancelled) setEntries(list);
      })
      .catch((caught: unknown) => {
        if (!cancelled) setError(errorMessage(caught));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, blueprintId, backend, reloadToken]);

  const labelFor = (entry: HistoryEntry) =>
    `${entry.isCurrent ? 'Aktuelle Version' : 'Frühere Version'} vom ${formatDateTime(entry.committedAt)}`;

  const handlePick = async (entry: HistoryEntry) => {
    if (loadingId) return;
    setLoadingId(entry.id);
    setError(null);
    try {
      const revision = await backend.getRevision(blueprintId, entry.id);
      const applied = onSelect({
        data: revision.data,
        basisLabel: labelFor(entry),
        sourceRevisionId: entry.id,
      });
      if (applied) onClose();
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setLoadingId(null);
    }
  };

  return (
    <Modal open={open} onClose={onClose} labelledBy="lab-history-title" className="max-w-2xl">
      <div className="scroll-slim max-h-[92dvh] overflow-y-auto p-6 pr-14 sm:p-7 sm:pr-14">
        <div className="flex items-start gap-3">
          <div className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-ink text-lime">
            <History size={19} strokeWidth={2.1} />
          </div>
          <div className="min-w-0">
            <p className="font-mono text-[9.5px] font-medium uppercase tracking-[0.22em] text-muted">
              Variante B · Verlauf
            </p>
            <h2 id="lab-history-title" className="mt-1 font-display text-[32px] leading-none">
              Frühere Version laden
            </h2>
          </div>
        </div>

        <p className="mt-4 text-[13px] leading-relaxed text-muted">
          Wähle eine Version von „<strong className="font-bold text-ink">{blueprintTitle}</strong>“
          als Startpunkt für Variante B. Der bisherige Entwurf von B wird ersetzt. Nicht
          gespeicherte Antworten und Bewertungen bleiben stehen.
        </p>

        {loading && (
          <div className="mt-5 flex items-center gap-3 rounded-2xl border border-line bg-paper/45 px-4 py-5 text-[12.5px] font-semibold text-muted">
            <Loader2 size={16} className="animate-spin" />
            Versionen werden geladen …
          </div>
        )}

        {!loading && error && entries.length === 0 && (
          <div className="mt-5 rounded-2xl border border-red-200 bg-red-50 px-4 py-4 text-red-900">
            <div className="flex items-start gap-2.5">
              <AlertCircle size={17} className="mt-0.5 shrink-0 text-red-600" />
              <div className="min-w-0">
                <p className="text-[12.5px] font-bold">Verlauf konnte nicht geladen werden</p>
                <p role="alert" className="mt-1 text-[12px] leading-relaxed text-red-900/80">
                  {error}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setReloadToken((value) => value + 1)}
              className="mt-4 inline-flex h-10 items-center gap-2 rounded-full border border-red-200 bg-white px-4 text-[12px] font-bold text-red-800 transition hover:bg-red-100"
            >
              Erneut versuchen
            </button>
          </div>
        )}

        {!loading && entries.length === 0 && !error && (
          <p className="mt-5 rounded-2xl border border-line bg-paper/45 px-4 py-5 text-[12.5px] leading-relaxed text-muted">
            Für diesen Blueprint gibt es keinen gespeicherten Verlauf. Variante B bleibt eine Kopie
            des aktuellen Blueprints.
          </p>
        )}

        {!loading && entries.length > 0 && (
          <>
            {error && (
              <div
                role="alert"
                className="mt-4 flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 px-3.5 py-3 text-[12px] leading-relaxed text-red-900"
              >
                <AlertCircle size={16} className="mt-0.5 shrink-0 text-red-600" />
                <span>{error}</span>
              </div>
            )}
            <ul className="mt-5 divide-y divide-line/70 overflow-hidden rounded-2xl border border-line bg-paper/35">
              {entries.map((entry) => {
                const busy = loadingId === entry.id;
                const disabled = loadingId !== null;
                return (
                  <li
                    key={entry.id}
                    className="flex flex-wrap items-center gap-3 px-3.5 py-3 sm:flex-nowrap sm:px-4"
                  >
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-line bg-cream text-ink/60">
                      <History size={15} strokeWidth={2} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="flex flex-wrap items-center gap-2 text-[12.5px] font-bold leading-snug text-ink">
                        <span className="break-words">{labelFor(entry)}</span>
                        {entry.isCurrent && (
                          <span className="rounded-full bg-lime px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-[0.12em] text-ink">
                            Aktuell
                          </span>
                        )}
                      </p>
                      {(entry.authorName || entry.authorLogin) && (
                        <p className="mt-0.5 text-[11px] text-muted">
                          Von {entry.authorName ?? entry.authorLogin}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => void handlePick(entry)}
                      disabled={disabled}
                      className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-ink/15 bg-cream px-3.5 text-[11.5px] font-bold text-ink transition hover:border-ink/30 hover:bg-paper disabled:cursor-not-allowed disabled:opacity-55"
                    >
                      {busy ? (
                        <Loader2 size={13} className="animate-spin" />
                      ) : (
                        <History size={13} strokeWidth={2.2} />
                      )}
                      {busy ? 'Wird geladen …' : 'Als B laden'}
                    </button>
                  </li>
                );
              })}
            </ul>
          </>
        )}

        <div className="mt-6 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-11 items-center justify-center rounded-full border border-line bg-cream px-5 text-[12.5px] font-bold text-ink transition hover:border-ink/25"
          >
            Abbrechen
          </button>
        </div>
      </div>
    </Modal>
  );
}
