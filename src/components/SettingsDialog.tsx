import { useEffect, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowUpRight,
  Check,
  Eye,
  EyeOff,
  FlaskConical,
  GitBranch,
  KeyRound,
  Loader2,
  Settings2,
  ShieldCheck,
} from 'lucide-react';
import type { AppSettings, StorageMode } from '../types';
import { errorMessage } from '../lib/errors';
import { validateGithubToken } from '../lib/github';
import { cx } from '../lib/utils';
import { Modal } from './Modal';

interface SettingsDialogProps {
  open: boolean;
  settings: AppSettings;
  onClose: () => void;
  onApply: (next: AppSettings) => void;
}

const TOKEN_URL =
  'https://github.com/settings/tokens/new?scopes=gist&description=PromptBlueprint%20Studio';

export function SettingsDialog({ open, settings, onClose, onApply }: SettingsDialogProps) {
  const [mode, setMode] = useState<StorageMode>(settings.mode);
  const [token, setToken] = useState(settings.token ?? '');
  const [showToken, setShowToken] = useState(false);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setMode(settings.mode);
    setToken(settings.token ?? '');
    setShowToken(false);
    setChecking(false);
    setError(null);
  }, [open, settings.mode, settings.token]);

  const close = () => {
    if (checking) return;
    onClose();
  };

  const connectedUser =
    mode === 'gist' &&
    settings.mode === 'gist' &&
    settings.user &&
    settings.token &&
    token.trim() === settings.token
      ? settings.user
      : null;

  const tokenUnchanged =
    settings.mode === 'gist' && Boolean(settings.token) && token.trim() === settings.token;

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (checking) return;
    setError(null);

    if (mode === 'demo') {
      onApply({ mode: 'demo' });
      return;
    }

    if (!token.trim()) {
      setError('Bitte gib deinen GitHub Personal Access Token ein.');
      return;
    }

    setChecking(true);
    validateGithubToken(token)
      .then((user) => {
        onApply({ mode: 'gist', token: token.trim(), user });
      })
      .catch((caught) => {
        setError(errorMessage(caught));
        setChecking(false);
      });
  };

  const selectMode = (nextMode: StorageMode) => {
    setMode(nextMode);
    setError(null);
  };

  const submitLabel =
    mode === 'demo'
      ? 'Demo-Modus verwenden'
      : checking
        ? 'Verbindung wird geprüft …'
        : tokenUnchanged
          ? 'Verbindung aktualisieren'
          : 'Token prüfen & verbinden';

  return (
    <Modal
      open={open}
      onClose={close}
      labelledBy="settings-dialog-title"
      className="max-w-2xl"
      closeOnBackdrop={!checking}
    >
      <form onSubmit={handleSubmit} className="flex max-h-[92dvh] flex-col">
        <div className="scroll-slim overflow-y-auto px-5 pb-5 pt-6 sm:px-8 sm:pb-6 sm:pt-7">
          <div className="pr-8">
            <p className="flex items-center gap-2 font-mono text-[9.5px] font-medium uppercase tracking-[0.22em] text-muted">
              <Settings2 size={13} strokeWidth={2.2} />
              Einstellungen
            </p>
            <h2
              id="settings-dialog-title"
              className="mt-2 font-display text-[34px] leading-[0.98] sm:text-[40px]"
            >
              Wo liegen deine Blueprints?
            </h2>
            <p className="mt-3 max-w-xl text-[13px] leading-relaxed text-muted">
              PromptBlueprint Studio läuft vollständig in deinem Browser. Wähle, ob deine
              Blueprints in deinem GitHub-Konto oder nur lokal gespeichert werden.
            </p>
          </div>

          <fieldset className="mt-6">
            <legend className="sr-only">Speicher-Backend wählen</legend>
            <div className="grid gap-3 sm:grid-cols-2">
              <label
                className={cx(
                  'relative flex cursor-pointer flex-col rounded-[22px] border p-4 transition focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-accent',
                  mode === 'gist'
                    ? 'border-ink bg-cream shadow-card ring-1 ring-ink'
                    : 'border-line bg-paper/40 hover:border-ink/25 hover:bg-cream/70',
                )}
              >
                <input
                  type="radio"
                  name="storage-mode"
                  value="gist"
                  checked={mode === 'gist'}
                  onChange={() => selectMode('gist')}
                  className="sr-only"
                />
                <span className="flex items-center justify-between gap-2">
                  <span
                    className={cx(
                      'grid h-10 w-10 place-items-center rounded-xl border',
                      mode === 'gist'
                        ? 'border-ink bg-ink text-lime'
                        : 'border-line bg-cream text-ink/60',
                    )}
                  >
                    <GitBranch size={19} strokeWidth={2.1} />
                  </span>
                  <span
                    className={cx(
                      'grid h-5 w-5 place-items-center rounded-full border transition',
                      mode === 'gist'
                        ? 'border-ink bg-ink text-lime'
                        : 'border-line-dark bg-cream',
                    )}
                  >
                    {mode === 'gist' && <Check size={12} strokeWidth={3} />}
                  </span>
                </span>
                <span className="mt-3.5 flex items-center gap-2 text-[14px] font-extrabold text-ink">
                  GitHub Gist
                  <span className="rounded-full bg-lime/60 px-2 py-0.5 text-[9px] font-extrabold uppercase tracking-wide text-ink/70">
                    Sync
                  </span>
                </span>
                <span className="mt-1.5 text-[12px] leading-relaxed text-muted">
                  Jeder Blueprint wird als eigener privater (secret) Gist gespeichert. Die
                  Versionsgeschichte kommt von GitHub.
                </span>
              </label>

              <label
                className={cx(
                  'relative flex cursor-pointer flex-col rounded-[22px] border p-4 transition focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-accent',
                  mode === 'demo'
                    ? 'border-ink bg-cream shadow-card ring-1 ring-ink'
                    : 'border-line bg-paper/40 hover:border-ink/25 hover:bg-cream/70',
                )}
              >
                <input
                  type="radio"
                  name="storage-mode"
                  value="demo"
                  checked={mode === 'demo'}
                  onChange={() => selectMode('demo')}
                  className="sr-only"
                />
                <span className="flex items-center justify-between gap-2">
                  <span
                    className={cx(
                      'grid h-10 w-10 place-items-center rounded-xl border',
                      mode === 'demo'
                        ? 'border-ink bg-ink text-lime'
                        : 'border-line bg-cream text-ink/60',
                    )}
                  >
                    <FlaskConical size={19} strokeWidth={2.1} />
                  </span>
                  <span
                    className={cx(
                      'grid h-5 w-5 place-items-center rounded-full border transition',
                      mode === 'demo'
                        ? 'border-ink bg-ink text-lime'
                        : 'border-line-dark bg-cream',
                    )}
                  >
                    {mode === 'demo' && <Check size={12} strokeWidth={3} />}
                  </span>
                </span>
                <span className="mt-3.5 flex items-center gap-2 text-[14px] font-extrabold text-ink">
                  Demo-Modus
                  <span className="rounded-full bg-paper px-2 py-0.5 text-[9px] font-extrabold uppercase tracking-wide text-muted">
                    Lokal
                  </span>
                </span>
                <span className="mt-1.5 text-[12px] leading-relaxed text-muted">
                  Sofort startklar ohne Token. Blueprints und Versionen bleiben in diesem
                  Browser – ideal zum Testen.
                </span>
              </label>
            </div>
          </fieldset>

          {mode === 'gist' ? (
            <div className="mt-5 rounded-[22px] border border-line bg-paper/35 p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
                <label htmlFor="settings-token" className="text-[12.5px] font-bold text-ink">
                  GitHub Personal Access Token
                </label>
                <a
                  href={TOKEN_URL}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="inline-flex items-center gap-1 text-[11.5px] font-bold text-[#b93a0f] underline decoration-accent/40 underline-offset-4 transition hover:text-ink"
                >
                  Token mit gist-Scope erstellen
                  <ArrowUpRight size={13} strokeWidth={2.3} />
                </a>
              </div>

              <div className="relative mt-2">
                <KeyRound
                  size={15}
                  strokeWidth={2}
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted/60"
                />
                <input
                  id="settings-token"
                  type={showToken ? 'text' : 'password'}
                  value={token}
                  onChange={(event) => {
                    setToken(event.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="ghp_…"
                  autoComplete="off"
                  autoCapitalize="off"
                  spellCheck={false}
                  disabled={checking}
                  className="h-12 w-full rounded-2xl border border-line bg-cream pl-10 pr-12 font-mono text-[12.5px] text-ink outline-none transition placeholder:text-muted/45 focus:border-ink/35 disabled:opacity-60"
                />
                <button
                  type="button"
                  onClick={() => setShowToken((value) => !value)}
                  aria-label={showToken ? 'Token ausblenden' : 'Token anzeigen'}
                  title={showToken ? 'Token ausblenden' : 'Token anzeigen'}
                  className="absolute right-2 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-xl text-muted transition hover:bg-ink/[0.06] hover:text-ink"
                >
                  {showToken ? (
                    <EyeOff size={16} strokeWidth={2} />
                  ) : (
                    <Eye size={16} strokeWidth={2} />
                  )}
                </button>
              </div>

              <p className="mt-2.5 text-[11.5px] leading-relaxed text-muted">
                Benötigt den Scope{' '}
                <code className="rounded bg-cream px-1.5 py-0.5 font-mono text-[10.5px] text-ink">
                  gist
                </code>
                . Vor dem Speichern prüfen wir den Token und den Zugriff auf deine Gists.
              </p>

              {connectedUser && (
                <div className="mt-3.5 flex items-center gap-2.5 rounded-xl border border-emerald-700/15 bg-emerald-50 px-3 py-2.5">
                  {connectedUser.avatarUrl ? (
                    <img
                      src={connectedUser.avatarUrl}
                      alt=""
                      referrerPolicy="no-referrer"
                      className="h-8 w-8 shrink-0 rounded-full border border-emerald-900/10 bg-cream"
                    />
                  ) : (
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-emerald-800 text-[12px] font-bold text-cream">
                      {connectedUser.login.slice(0, 1).toUpperCase()}
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[12px] font-bold text-emerald-900">
                      Verbunden als @{connectedUser.login}
                    </p>
                    <p className="truncate text-[10.5px] text-emerald-800/70">
                      Dieser Token ist aktuell gespeichert.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      selectMode('demo');
                      setToken('');
                    }}
                    className="shrink-0 rounded-full border border-emerald-900/15 bg-white px-2.5 py-1 text-[10.5px] font-bold text-emerald-900 transition hover:bg-emerald-100"
                  >
                    Abmelden
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="mt-5 rounded-[22px] border border-line bg-paper/35 p-4 sm:p-5">
              <div className="flex items-start gap-3">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-line bg-cream text-[#b93a0f]">
                  <FlaskConical size={17} strokeWidth={2.1} />
                </span>
                <div className="min-w-0">
                  <p className="text-[12.5px] font-bold text-ink">Demo-Daten bleiben lokal</p>
                  <p className="mt-1 text-[12px] leading-relaxed text-muted">
                    Im Demo-Modus werden Blueprints, Versionen und Entwürfe im localStorage
                    deines Browsers gespeichert. Sie werden nicht mit GitHub synchronisiert und
                    nicht automatisch in ein Gist übertragen.
                  </p>
                  {settings.mode === 'gist' && settings.token && (
                    <p className="mt-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11.5px] leading-relaxed text-amber-900">
                      Beim Wechsel in den Demo-Modus wird die gespeicherte GitHub-Verbindung
                      getrennt und das Token aus diesem Browser entfernt.
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}

          <div className="mt-5 flex items-start gap-2.5 rounded-2xl bg-paper/60 px-4 py-3 text-[11.5px] leading-relaxed text-muted">
            <ShieldCheck size={15} strokeWidth={2} className="mt-0.5 shrink-0 text-ink/55" />
            <p>
              <strong className="font-bold text-ink/75">Nur lokal gespeichert.</strong>{' '}
              {mode === 'gist'
                ? 'Dein Token bleibt in diesem Browser (localStorage) und wird ausschließlich an api.github.com gesendet. Nutze ein Token mit gist-Scope und widerrufe es bei Bedarf auf GitHub.'
                : 'Im Demo-Modus verlassen deine Daten deinen Browser nicht. Der GitHub-Modus nutzt ausschließlich die GitHub-Gist-API.'}
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="mt-4 flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-[12.5px] leading-relaxed text-red-900"
            >
              <AlertCircle size={17} strokeWidth={2.1} className="mt-0.5 shrink-0 text-red-600" />
              <span>{error}</span>
            </div>
          )}
        </div>

        <div className="flex shrink-0 flex-col-reverse gap-2 border-t border-line bg-cream px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <p className="hidden text-[11px] text-muted sm:block">
            Du kannst den Speicher jederzeit wechseln.
          </p>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={close}
              disabled={checking}
              className="inline-flex h-11 items-center justify-center rounded-full border border-line bg-cream px-5 text-[12.5px] font-bold text-ink transition hover:border-ink/25 disabled:opacity-60"
            >
              Abbrechen
            </button>
            <button
              type="submit"
              disabled={checking}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-ink px-5 text-[12.5px] font-bold text-cream transition hover:bg-ink-2 disabled:opacity-70"
            >
              {checking ? (
                <Loader2 size={16} className="animate-spin" />
              ) : mode === 'gist' ? (
                <GitBranch size={16} strokeWidth={2.1} />
              ) : (
                <FlaskConical size={16} strokeWidth={2.1} />
              )}
              {submitLabel}
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
