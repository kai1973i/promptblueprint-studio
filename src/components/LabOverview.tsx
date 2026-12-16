import { useMemo } from 'react';
import {
  ArrowUpRight,
  CloudOff,
  ListChecks,
  Lock,
  RefreshCw,
  Sparkles,
  TestTubes,
  Trophy,
} from 'lucide-react';
import type { Blueprint } from '../types';
import { aggregateRuns, readLabStore } from '../lib/lab';
import {
  categoryStyle,
  cx,
  excerpt,
  formatDateTime,
  formatRelative,
  plural,
} from '../lib/utils';
import { WinnerBadge } from './WinnerBadge';

interface LabOverviewProps {
  blueprints: Blueprint[];
  loading: boolean;
  error: string | null;
  onOpenLab: (id: string) => void;
  onOpenLibrary: () => void;
  onRefresh: () => void;
}

const HOW_IT_WORKS = [
  {
    title: 'Testfall anlegen',
    text: 'Lege Werte für die Variablen fest – ein Fall pro realer Anfrage.',
  },
  {
    title: 'Variante B wählen',
    text: 'Starte mit einer Kopie von A oder lade eine frühere Version als Entwurf.',
  },
  {
    title: 'Prompts testen',
    text: 'Kopiere beide Prompts in dein KI-Tool und füge die Antworten zurück.',
  },
  {
    title: 'Bewerten und speichern',
    text: 'Vergib Punkte in drei Kriterien. Der Lauf bleibt lokal und wird als Bericht nutzbar.',
  },
];

export function LabOverview({
  blueprints,
  loading,
  error,
  onOpenLab,
  onOpenLibrary,
  onRefresh,
}: LabOverviewProps) {
  const store = useMemo(() => readLabStore(), [blueprints, loading]);
  const summaries = useMemo(
    () =>
      blueprints.map((blueprint, index) => {
        const record = store[blueprint.id];
        const runs = record?.runs ?? [];
        return {
          blueprint,
          index,
          testCases: record?.testCases.length ?? 0,
          runs,
          aggregate: aggregateRuns(runs),
        };
      }),
    [blueprints, store],
  );

  const totalTestCases = summaries.reduce((sum, item) => sum + item.testCases, 0);
  const totalRuns = summaries.reduce((sum, item) => sum + item.runs.length, 0);
  const isInitialLoading = loading && blueprints.length === 0;

  const recentRuns = useMemo(
    () =>
      summaries
        .flatMap((item) =>
          item.runs.map((run) => ({
            run,
            blueprintId: item.blueprint.id,
            blueprintTitle: item.blueprint.data.title,
          })),
        )
        .sort((a, b) => b.run.createdAt.localeCompare(a.run.createdAt))
        .slice(0, 5),
    [summaries],
  );

  return (
    <div className="mx-auto w-full max-w-[1420px] px-4 pb-16 pt-5 sm:px-7 sm:pt-7 xl:px-10">
      <div className="mb-5 flex items-center justify-between gap-3">
        <p className="hidden font-mono text-[10px] font-medium uppercase tracking-[0.24em] text-muted md:block">
          Studio <span className="mx-1.5 text-line-dark">/</span>
          <span className="text-ink">Labor</span>
        </p>
        <div className="ml-auto flex items-center gap-2">
          <span className="inline-flex h-10 items-center gap-2 rounded-full border border-ink/10 bg-cream px-3.5 text-[12px] font-bold text-ink shadow-card">
            <Lock size={13} strokeWidth={2.2} className="text-accent" />
            Lokales Labor
            <span className="hidden font-medium text-muted sm:inline">· keine KI-Aufrufe</span>
          </span>
        </div>
      </div>

      <section className="blueprint-grid-faint relative overflow-hidden rounded-[30px] border border-line bg-cream px-5 py-8 shadow-card sm:px-9 sm:py-10 xl:px-11 xl:py-11">
        <div
          className="pointer-events-none absolute -right-24 -top-28 h-80 w-80 rounded-full bg-lime/50 blur-[90px]"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -bottom-28 left-1/4 h-64 w-64 rounded-full bg-accent/[0.08] blur-[80px]"
          aria-hidden="true"
        />
        <div className="relative grid items-end gap-8 xl:grid-cols-[minmax(0,1fr)_370px]">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full border border-ink/10 bg-cream/80 px-3 py-1.5 font-mono text-[9.5px] font-medium uppercase tracking-[0.22em] text-muted backdrop-blur-sm">
              <Sparkles size={12} strokeWidth={2.1} className="text-accent" />
              Prompt-Labor
            </p>
            <h1 className="mt-5 max-w-[700px] text-balance font-display text-[38px] leading-[0.97] tracking-[-0.015em] text-ink sm:text-[52px] xl:text-[58px]">
              Nimm zwei Fassungen.{' '}
              <span className="italic text-[#c24112]">Behalte die bessere.</span>
            </h1>
            <p className="mt-5 max-w-[580px] text-[14.5px] leading-relaxed text-muted">
              Teste deinen Blueprint gegen eine Variante B: mit denselben Eingaben, in mehreren
              Testfällen und mit einer klaren Bewertung. Die Prompts kopierst du in dein KI-Tool,
              die Antworten fügst du hier zurück.
            </p>

            <dl className="mt-7 grid max-w-[470px] grid-cols-3 gap-2.5 sm:gap-3">
              <div className="min-w-0 rounded-2xl border border-ink/10 bg-cream/75 px-3 py-3 backdrop-blur-sm sm:px-4">
                <dd className="font-display text-[30px] leading-none text-ink sm:text-[34px]">
                  {isInitialLoading ? '–' : blueprints.length}
                </dd>
                <dt className="mt-2 whitespace-nowrap font-mono text-[8.5px] font-medium uppercase tracking-[0.1em] text-muted sm:text-[9px] sm:tracking-[0.16em]">
                  Blueprints
                </dt>
              </div>
              <div className="min-w-0 rounded-2xl border border-ink/10 bg-cream/75 px-3 py-3 backdrop-blur-sm sm:px-4">
                <dd className="font-display text-[30px] leading-none text-ink sm:text-[34px]">
                  {isInitialLoading ? '–' : totalTestCases}
                </dd>
                <dt className="mt-2 whitespace-nowrap font-mono text-[8.5px] font-medium uppercase tracking-[0.1em] text-muted sm:text-[9px] sm:tracking-[0.16em]">
                  Testfälle
                </dt>
              </div>
              <div className="min-w-0 rounded-2xl border border-ink/10 bg-cream/75 px-3 py-3 backdrop-blur-sm sm:px-4">
                <dd className="font-display text-[30px] leading-none text-ink sm:text-[34px]">
                  {isInitialLoading ? '–' : totalRuns}
                </dd>
                <dt className="mt-2 whitespace-nowrap font-mono text-[8.5px] font-medium uppercase tracking-[0.1em] text-muted sm:text-[9px] sm:tracking-[0.16em]">
                  Läufe
                </dt>
              </div>
            </dl>
          </div>

          <div className="blueprint-grid relative rounded-[24px] border border-white/10 bg-ink p-5 text-cream shadow-lift sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <p className="text-[13px] font-extrabold">So läuft das Labor</p>
              <span className="font-mono text-[9.5px] uppercase tracking-[0.18em] text-cream/40">
                4 Schritte
              </span>
            </div>
            <ol className="mt-4 space-y-3.5">
              {HOW_IT_WORKS.map((step, index) => (
                <li key={step.title} className="flex items-start gap-3">
                  <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-lime font-mono text-[10.5px] font-bold text-ink">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <div className="min-w-0">
                    <p className="text-[12.5px] font-bold text-cream">{step.title}</p>
                    <p className="mt-0.5 text-[11.5px] leading-relaxed text-cream/55">
                      {step.text}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      {error && blueprints.length > 0 && (
        <div className="mt-5 flex flex-wrap items-center gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-[12.5px] font-medium text-red-900">
          <CloudOff size={16} className="shrink-0" />
          <span className="min-w-0 flex-1">Aktualisieren fehlgeschlagen: {error}</span>
          <button
            type="button"
            onClick={onRefresh}
            className="rounded-full border border-red-200 bg-white px-3 py-1.5 text-[11.5px] font-bold text-red-800 transition hover:bg-red-100"
          >
            Erneut versuchen
          </button>
        </div>
      )}

      <section className="mt-10" aria-labelledby="lab-blueprints-heading">
        <div>
          <p className="font-mono text-[9.5px] font-medium uppercase tracking-[0.24em] text-muted">
            Labor starten
          </p>
          <div className="mt-2 flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h2
              id="lab-blueprints-heading"
              className="font-display text-[38px] leading-none tracking-[-0.01em] sm:text-[44px]"
            >
              Blueprint für den Test wählen
            </h2>
            {!isInitialLoading && blueprints.length > 0 && (
              <span className="text-[12.5px] font-bold text-muted">
                {plural(blueprints.length, 'Blueprint', 'Blueprints')}
              </span>
            )}
          </div>
          <p className="mt-2.5 max-w-[640px] text-[13.5px] leading-relaxed text-muted">
            Jeder Blueprint hat sein eigenes lokales Labor. Testfälle, Variante B und gespeicherte
            Läufe bleiben in diesem Browser und ändern deine Blueprints nicht.
          </p>
        </div>

        <div className="mt-6">
          {isInitialLoading && (
            <div
              className="grid gap-5 md:grid-cols-2 wide:grid-cols-3"
              aria-busy="true"
              aria-label="Blueprints werden geladen"
            >
              {[0, 1, 2].map((item) => (
                <div
                  key={item}
                  className="animate-pulse rounded-[26px] border border-line bg-cream p-6"
                >
                  <div className="flex items-center justify-between">
                    <div className="h-6 w-24 rounded-full bg-paper" />
                    <div className="h-3 w-14 rounded bg-paper" />
                  </div>
                  <div className="mt-5 h-8 w-4/5 rounded-lg bg-paper" />
                  <div className="mt-3 space-y-2">
                    <div className="h-3.5 w-full rounded bg-paper" />
                    <div className="h-3.5 w-11/12 rounded bg-paper" />
                    <div className="h-3.5 w-2/3 rounded bg-paper" />
                  </div>
                  <div className="mt-6 h-11 w-full rounded-xl bg-paper" />
                </div>
              ))}
            </div>
          )}

          {error && blueprints.length === 0 && !loading && (
            <div className="rounded-[28px] border border-red-200 bg-red-50/70 px-6 py-12 text-center">
              <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl border border-red-100 bg-red-100 text-red-700">
                <CloudOff size={24} strokeWidth={2} />
              </div>
              <h3 className="mt-4 font-display text-[32px] leading-tight">
                Blueprints konnten nicht geladen werden
              </h3>
              <p role="alert" className="mx-auto mt-2 max-w-lg text-sm leading-relaxed text-red-900/75">
                {error}
              </p>
              <div className="mt-6 flex flex-wrap justify-center gap-2">
                <button
                  type="button"
                  onClick={onRefresh}
                  className="inline-flex h-11 items-center gap-2 rounded-full bg-ink px-5 text-[12.5px] font-bold text-cream transition hover:bg-ink-2"
                >
                  <RefreshCw size={15} strokeWidth={2.2} />
                  Erneut versuchen
                </button>
                <button
                  type="button"
                  onClick={onOpenLibrary}
                  className="inline-flex h-11 items-center gap-2 rounded-full border border-line bg-cream px-5 text-[12.5px] font-bold text-ink transition hover:border-ink/25"
                >
                  Zur Bibliothek
                </button>
              </div>
            </div>
          )}

          {!isInitialLoading && !error && blueprints.length === 0 && (
            <div className="blueprint-grid-faint rounded-[28px] border border-dashed border-ink/20 bg-cream/60 px-6 py-16 text-center">
              <div className="mx-auto grid h-16 w-16 place-items-center rounded-[22px] border border-ink/10 bg-cream text-ink shadow-card">
                <TestTubes size={27} strokeWidth={1.9} />
              </div>
              <h3 className="mt-5 font-display text-[34px] leading-tight">
                Noch kein Blueprint für das Labor.
              </h3>
              <p className="mx-auto mt-2.5 max-w-md text-sm leading-relaxed text-muted">
                Entwirf zuerst einen Blueprint oder hol dir eine Vorlage. Danach kannst du ihn hier
                mit einer Variante B vergleichen.
              </p>
              <button
                type="button"
                onClick={onOpenLibrary}
                className="mt-6 inline-flex h-12 items-center gap-2.5 rounded-full bg-ink px-6 text-[13px] font-bold text-cream transition hover:bg-ink-2"
              >
                Zur Bibliothek
                <ArrowUpRight size={16} strokeWidth={2.3} />
              </button>
            </div>
          )}

          {blueprints.length > 0 && (
            <div className="grid gap-5 md:grid-cols-2 wide:grid-cols-3">
              {summaries.map(({ blueprint, index, testCases, runs, aggregate }) => {
                const { data } = blueprint;
                const style = categoryStyle(data.category);
                const rawExcerpt = data.blocks.task || data.blocks.role || data.blocks.context;
                const excerptText = rawExcerpt
                  ? excerpt(rawExcerpt, 150)
                  : 'Noch keine Aufgabe hinterlegt. Ergänze den Blueprint im Editor.';
                const started = testCases > 0 || runs.length > 0;
                return (
                  <article
                    key={blueprint.id}
                    className="flex min-w-0 animate-fade-up flex-col rounded-[26px] border border-line bg-cream p-5 shadow-card transition duration-300 hover:-translate-y-1 hover:border-ink/20 hover:shadow-lift sm:p-6"
                    style={{ animationDelay: `${Math.min(index, 5) * 55}ms` }}
                  >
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
                      <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted/65">
                        LAB—{String(index + 1).padStart(2, '0')}
                      </span>
                    </div>

                    <h3 className="mt-4 break-words font-display text-[28px] leading-[1.07] tracking-[-0.01em] text-ink sm:text-[30px]">
                      {data.title}
                    </h3>
                    <p className="mt-2.5 line-clamp-3 text-[13px] leading-relaxed text-muted">
                      {excerptText}
                    </p>

                    <div className="mt-4 flex flex-1 flex-col justify-end gap-3">
                      {runs.length > 0 ? (
                        <div className="flex flex-wrap items-start gap-2">
                          <WinnerBadge winner={aggregate.leader ?? 'tie'} />
                          <span className="min-w-0 flex-1 basis-[150px] text-[11.5px] leading-snug text-muted">
                            {aggregate.leaderText}
                          </span>
                        </div>
                      ) : (
                        <p className="rounded-xl border border-line/70 bg-paper/45 px-3 py-2.5 text-[11.5px] leading-relaxed text-muted">
                          {testCases > 0
                            ? `${plural(testCases, 'Testfall', 'Testfälle')} vorbereitet. Der erste Lauf wartet.`
                            : 'Noch keine Testfälle. Lege im Labor den ersten Fall an.'}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-line/80 pt-3.5 text-[11.5px] font-semibold text-muted">
                        <span className="inline-flex items-center gap-1.5">
                          <ListChecks size={14} strokeWidth={2.1} />
                          {plural(testCases, 'Testfall', 'Testfälle')}
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <Trophy size={14} strokeWidth={2.1} />
                          {plural(runs.length, 'Lauf', 'Läufe')}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => onOpenLab(blueprint.id)}
                        aria-label={`${data.title}: Labor öffnen`}
                        className="group/cta flex h-11 w-full items-center justify-between gap-2 rounded-xl bg-ink px-4 text-[12.5px] font-bold text-cream transition duration-200 hover:bg-ink-2"
                      >
                        <span className="min-w-0 truncate text-left">
                          {started ? 'Labor öffnen' : 'Labor starten'}
                        </span>
                        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-white/[0.08] text-lime transition duration-200 group-hover/cta:bg-lime group-hover/cta:text-ink">
                          <ArrowUpRight size={15} strokeWidth={2.3} />
                        </span>
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {recentRuns.length > 0 && (
        <section className="mt-12" aria-labelledby="lab-recent-heading">
          <p className="font-mono text-[9.5px] font-medium uppercase tracking-[0.24em] text-muted">
            Zuletzt
          </p>
          <div className="mt-2 flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h2
              id="lab-recent-heading"
              className="font-display text-[34px] leading-none tracking-[-0.01em] sm:text-[38px]"
            >
              Letzte Läufe
            </h2>
            <span className="text-[12.5px] font-bold text-muted">
              {plural(recentRuns.length, 'Lauf', 'Läufe')}
            </span>
          </div>
          <p className="mt-2.5 max-w-[620px] text-[13px] leading-relaxed text-muted">
            Die neuesten Ergebnisse aus allen lokalen Laboren. Öffne einen Blueprint, um weitere
            Fälle zu testen.
          </p>
          <div className="mt-5 divide-y divide-line/70 overflow-hidden rounded-[26px] border border-line bg-cream shadow-card">
            {recentRuns.map(({ run, blueprintId, blueprintTitle }) => (
              <div
                key={run.id}
                className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3.5 sm:flex-nowrap sm:px-6"
              >
                <WinnerBadge winner={run.winner} />
                <div className="min-w-0 flex-1 basis-[170px]">
                  <p className="break-words text-[12.5px] font-bold text-ink">{run.testCaseName}</p>
                  <p className="mt-0.5 truncate text-[11px] text-muted">
                    {blueprintTitle} · A {run.totalA} : {run.totalB} B
                  </p>
                </div>
                <span
                  className="hidden shrink-0 text-[11px] text-muted sm:inline"
                  title={`Gespeichert: ${formatDateTime(run.createdAt)}`}
                >
                  {formatRelative(run.createdAt)}
                </span>
                <button
                  type="button"
                  onClick={() => onOpenLab(blueprintId)}
                  aria-label={`${blueprintTitle}: Lauf im Labor öffnen`}
                  className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-line bg-cream px-3.5 text-[11.5px] font-bold text-ink/70 transition hover:border-ink/25 hover:text-ink"
                >
                  Öffnen
                  <ArrowUpRight size={13} strokeWidth={2.2} />
                </button>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
