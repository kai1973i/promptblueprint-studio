import { useEffect, useState, type FormEvent } from 'react';
import { ListChecks } from 'lucide-react';
import type { LabTestCase } from '../types';
import { LAB_CASE_NAME_MAX, valuesForVariables, type CaseVariableList } from '../lib/lab';
import { Modal } from './Modal';

interface LabCaseDialogProps {
  open: boolean;
  mode: 'create' | 'edit';
  initial?: LabTestCase;
  variables: CaseVariableList;
  suggestedName: string;
  onClose: () => void;
  onSave: (draft: { name: string; values: Record<string, string> }) => void;
}

export function LabCaseDialog({
  open,
  mode,
  initial,
  variables,
  suggestedName,
  onClose,
  onSave,
}: LabCaseDialogProps) {
  const [name, setName] = useState('');
  const [values, setValues] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setName(initial?.name ?? suggestedName);
    setValues(valuesForVariables(variables, initial?.values));
    setError(null);
    // Values are captured when the dialog opens. While it is open the parent
    // does not change the variable list, so no other dependencies are needed.
  }, [open, initial, suggestedName]);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const clean = name.trim();
    if (!clean) {
      setError('Gib dem Testfall einen Namen.');
      return;
    }
    onSave({ name: clean, values: { ...values } });
  };

  return (
    <Modal open={open} onClose={onClose} labelledBy="lab-case-title" className="max-w-2xl">
      <form onSubmit={handleSubmit} className="flex max-h-[92dvh] flex-col">
        <div className="scroll-slim overflow-y-auto p-6 pr-14 sm:p-7 sm:pr-14">
          <div className="flex items-start gap-3">
            <div className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-ink text-lime">
              <ListChecks size={19} strokeWidth={2.1} />
            </div>
            <div className="min-w-0">
              <p className="font-mono text-[9.5px] font-medium uppercase tracking-[0.22em] text-muted">
                Testfall
              </p>
              <h2 id="lab-case-title" className="mt-1 font-display text-[32px] leading-none">
                {mode === 'edit' ? 'Testfall bearbeiten' : 'Testfall anlegen'}
              </h2>
            </div>
          </div>

          <p className="mt-4 text-[13px] leading-relaxed text-muted">
            Ein Testfall hält die Werte für die Variablen fest. Beide Varianten werden mit genau
            diesen Werten gefüllt.
          </p>

          <div className="mt-5">
            <label htmlFor="lab-case-name" className="text-[12px] font-bold text-ink">
              Name des Testfalls <span className="text-accent">*</span>
            </label>
            <input
              id="lab-case-name"
              type="text"
              autoFocus
              value={name}
              maxLength={LAB_CASE_NAME_MAX}
              onChange={(event) => {
                setName(event.target.value);
                if (error) setError(null);
              }}
              placeholder="z. B. Standardfall oder Preis zu hoch"
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? 'lab-case-name-error' : 'lab-case-name-hint'}
              className="mt-1.5 h-12 w-full rounded-2xl border border-line bg-paper/45 px-4 text-[13.5px] font-semibold text-ink outline-none transition placeholder:font-normal placeholder:text-muted/55 focus:border-ink/35 focus:bg-cream"
            />
            {error ? (
              <p
                id="lab-case-name-error"
                role="alert"
                className="mt-1.5 text-[11.5px] font-medium text-red-700"
              >
                {error}
              </p>
            ) : (
              <p id="lab-case-name-hint" className="mt-1.5 text-[11px] leading-relaxed text-muted">
                Der Name erscheint in der Auswertung und im Markdown-Bericht.
              </p>
            )}
          </div>

          {variables.length === 0 ? (
            <p className="mt-5 rounded-2xl border border-line/80 bg-paper/50 px-4 py-3.5 text-[12.5px] leading-relaxed text-muted">
              Dieser Blueprint hat keine Variablen. Der Testfall besteht nur aus dem Namen.
            </p>
          ) : (
            <div className="mt-5 space-y-4 border-t border-line/70 pt-5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="text-[12px] font-bold text-ink">Werte für die Variablen</p>
                <p className="text-[11px] text-muted">
                  Leer lassen ist erlaubt – dann bleibt der Platzhalter sichtbar.
                </p>
              </div>
              {variables.map(([variableName, definition]) => (
                <div key={variableName}>
                  <label
                    htmlFor={`lab-case-var-${variableName}`}
                    className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5"
                  >
                    <code className="rounded-md bg-accent/[0.08] px-1.5 py-0.5 font-mono text-[11px] font-semibold text-[#a83a12]">
                      {`{{${variableName}}}`}
                    </code>
                    <span className="text-[11.5px] font-medium text-muted">
                      {definition.description || 'Wert für diese Variable'}
                    </span>
                  </label>
                  <textarea
                    id={`lab-case-var-${variableName}`}
                    rows={
                      definition.defaultValue.includes('\n') || definition.defaultValue.length > 90
                        ? 3
                        : 2
                    }
                    value={values[variableName] ?? ''}
                    onChange={(event) => {
                      const next = event.target.value;
                      setValues((previous) => ({ ...previous, [variableName]: next }));
                    }}
                    placeholder={definition.defaultValue || 'Wert eingeben …'}
                    spellCheck
                    className="mt-1.5 block w-full resize-y rounded-2xl border border-line bg-paper/45 px-4 py-2.5 text-[13px] leading-relaxed text-ink outline-none transition placeholder:text-muted/45 focus:border-ink/35 focus:bg-cream"
                  />
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="flex flex-col-reverse gap-2 border-t border-line/70 bg-cream px-6 py-4 sm:flex-row sm:justify-end sm:px-7">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-11 items-center justify-center rounded-full border border-line bg-cream px-5 text-[12.5px] font-bold text-ink transition hover:border-ink/25"
          >
            Abbrechen
          </button>
          <button
            type="submit"
            className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-ink px-5 text-[12.5px] font-bold text-cream transition hover:bg-ink-2"
          >
            <ListChecks size={15} strokeWidth={2.2} />
            {mode === 'edit' ? 'Testfall speichern' : 'Testfall anlegen'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
