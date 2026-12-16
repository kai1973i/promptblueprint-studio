import {
  ArrowUpRight,
  FlaskConical,
  GitBranch,
  LayoutTemplate,
  Library,
  Plus,
  Settings,
  TestTubes,
  X,
} from 'lucide-react';
import type { Blueprint, StorageMode, UserInfo } from '../types';
import { TEMPLATES } from '../data/templates';
import type { Route } from '../lib/router';
import { paths } from '../lib/router';
import { categoryStyle, cx } from '../lib/utils';
import { Logo } from './Logo';

interface SidebarProps {
  route: Route;
  blueprints: Blueprint[];
  mode: StorageMode;
  user?: UserInfo;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onNavigate: (path: string) => void;
  onOpenSettings: () => void;
}

interface SidebarContentProps {
  route: Route;
  blueprints: Blueprint[];
  mode: StorageMode;
  user?: UserInfo;
  onNavigate: (path: string) => void;
  onOpenSettings: () => void;
}

function SidebarContent({
  route,
  blueprints,
  mode,
  user,
  onNavigate,
  onOpenSettings,
}: SidebarContentProps) {
  const recent = [...blueprints].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 3);
  const isLibraryActive = route.name === 'library';
  const isTemplatesActive =
    route.name === 'templates' || (route.name === 'new' && Boolean(route.templateId));
  const isNewActive = route.name === 'new' && !route.templateId;
  const isLabActive = route.name === 'lab';

  return (
    <div className="relative flex h-full flex-col overflow-y-auto px-5 pb-5 pt-6 scroll-slim">
      <button
        type="button"
        onClick={() => onNavigate(paths.library)}
        className="w-fit rounded-2xl text-left"
        aria-label="Zur Bibliothek"
      >
        <Logo />
      </button>

      <nav className="mt-10" aria-label="Hauptnavigation">
        <p className="px-3.5 font-mono text-[9.5px] font-medium uppercase tracking-[0.24em] text-cream/35">
          Studio
        </p>
        <div className="mt-3 space-y-1.5">
          <button
            type="button"
            onClick={() => onNavigate(paths.library)}
            aria-current={isLibraryActive ? 'page' : undefined}
            className={cx(
              'flex w-full items-center gap-3 rounded-2xl px-3.5 py-3 text-sm font-semibold transition duration-200',
              isLibraryActive
                ? 'bg-lime text-ink shadow-[0_12px_28px_-14px_rgba(216,243,107,0.65)]'
                : 'text-cream/65 hover:bg-white/[0.06] hover:text-cream',
            )}
          >
            <Library size={18} strokeWidth={2.1} />
            <span className="flex-1 text-left">Bibliothek</span>
            <span
              className={cx(
                'rounded-full px-2 py-0.5 font-mono text-[10.5px] font-medium',
                isLibraryActive ? 'bg-ink/10 text-ink/80' : 'bg-white/[0.08] text-cream/55',
              )}
            >
              {blueprints.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate(paths.templates)}
            aria-current={isTemplatesActive ? 'page' : undefined}
            className={cx(
              'flex w-full items-center gap-3 rounded-2xl px-3.5 py-3 text-sm font-semibold transition duration-200',
              isTemplatesActive
                ? 'bg-lime text-ink shadow-[0_12px_28px_-14px_rgba(216,243,107,0.65)]'
                : 'text-cream/65 hover:bg-white/[0.06] hover:text-cream',
            )}
          >
            <LayoutTemplate size={18} strokeWidth={2.1} />
            <span className="flex-1 text-left">Vorlagen</span>
            <span
              className={cx(
                'rounded-full px-2 py-0.5 font-mono text-[10.5px] font-medium',
                isTemplatesActive ? 'bg-ink/10 text-ink/80' : 'bg-white/[0.08] text-cream/55',
              )}
            >
              {TEMPLATES.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate(paths.lab)}
            aria-current={isLabActive ? 'page' : undefined}
            className={cx(
              'flex w-full items-center gap-3 rounded-2xl px-3.5 py-3 text-sm font-semibold transition duration-200',
              isLabActive
                ? 'bg-lime text-ink shadow-[0_12px_28px_-14px_rgba(216,243,107,0.65)]'
                : 'text-cream/65 hover:bg-white/[0.06] hover:text-cream',
            )}
          >
            <TestTubes size={18} strokeWidth={2.1} />
            <span className="flex-1 text-left">Labor</span>
            <span
              className={cx(
                'rounded-full px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-[0.12em]',
                isLabActive ? 'bg-ink/10 text-ink/80' : 'bg-white/[0.08] text-cream/55',
              )}
            >
              Lokal
            </span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate(paths.new)}
            aria-current={isNewActive ? 'page' : undefined}
            className={cx(
              'flex w-full items-center gap-3 rounded-2xl px-3.5 py-3 text-sm font-semibold transition duration-200',
              isNewActive
                ? 'bg-lime text-ink shadow-[0_12px_28px_-14px_rgba(216,243,107,0.65)]'
                : 'text-cream/65 hover:bg-white/[0.06] hover:text-cream',
            )}
          >
            <Plus size={18} strokeWidth={2.2} />
            <span className="flex-1 text-left">Neuer Blueprint</span>
          </button>
        </div>
      </nav>

      <div className="mt-9">
        <div className="flex items-center justify-between px-3.5">
          <p className="font-mono text-[9.5px] font-medium uppercase tracking-[0.24em] text-cream/35">
            Zuletzt bearbeitet
          </p>
          {recent.length > 0 && (
            <span className="font-mono text-[10px] text-cream/25">{String(recent.length).padStart(2, '0')}</span>
          )}
        </div>
        <div className="mt-2.5 space-y-0.5">
          {recent.length === 0 && (
            <p className="px-3.5 py-2 text-xs leading-relaxed text-cream/35">
              Noch keine Blueprints. Dein erster Entwurf erscheint hier.
            </p>
          )}
          {recent.map((blueprint) => {
            const active =
              (route.name === 'fill' || route.name === 'edit' || route.name === 'lab') &&
              route.id === blueprint.id;
            return (
              <button
                key={blueprint.id}
                type="button"
                onClick={() => onNavigate(paths.fill(blueprint.id))}
                title={blueprint.data.title}
                className={cx(
                  'group flex w-full items-start gap-3 rounded-xl px-3.5 py-2.5 text-left transition',
                  active ? 'bg-white/[0.07]' : 'hover:bg-white/[0.05]',
                )}
              >
                <span
                  className={cx(
                    'mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full',
                    categoryStyle(blueprint.data.category).dot,
                  )}
                />
                <span className="min-w-0 flex-1">
                  <span
                    className={cx(
                      'line-clamp-2 block text-[13px] font-semibold leading-snug transition',
                      active ? 'text-cream' : 'text-cream/70 group-hover:text-cream',
                    )}
                  >
                    {blueprint.data.title}
                  </span>
                  <span className="mt-0.5 block truncate text-[11px] text-cream/35">
                    {blueprint.data.category}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="min-h-7 flex-1" />

      <div
        className={cx(
          'rounded-[22px] border p-4',
          mode === 'demo'
            ? 'border-[#ff5c2b]/25 bg-[#ff5c2b]/[0.08]'
            : 'border-white/10 bg-white/[0.04]',
        )}
      >
        <div className="flex items-center gap-2.5">
          {mode === 'demo' ? (
            <span className="grid h-7 w-7 place-items-center rounded-lg bg-[#ff5c2b]/20 text-[#ff9b78]">
              <FlaskConical size={15} strokeWidth={2.1} />
            </span>
          ) : (
            <span className="relative grid h-7 w-7 place-items-center rounded-lg bg-lime/15 text-lime">
              <GitBranch size={15} strokeWidth={2.1} />
            </span>
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate text-[12.5px] font-bold text-cream">
              {mode === 'demo' ? 'Demo-Modus' : 'GitHub Gist'}
            </p>
            <p className="truncate text-[10.5px] text-cream/45">
              {mode === 'demo'
                ? 'Nur in diesem Browser'
                : user
                  ? `Verbunden als @${user.login}`
                  : 'Mit deinem Konto verbunden'}
            </p>
          </div>
          <span
            className={cx(
              'h-2 w-2 shrink-0 rounded-full',
              mode === 'demo' ? 'bg-[#ff5c2b]' : 'bg-lime shadow-[0_0_0_3px_rgba(216,243,107,0.14)]',
            )}
          />
        </div>
        <p className="mt-3 text-[11.5px] leading-relaxed text-cream/50">
          {mode === 'demo'
            ? 'Teste alle Funktionen ohne Token. Deine Daten bleiben lokal.'
            : 'Jeder Blueprint liegt als eigener secret Gist in deinem Konto.'}
        </p>
        <button
          type="button"
          onClick={onOpenSettings}
          className="mt-3 flex w-full items-center justify-between rounded-xl bg-white/[0.06] px-3 py-2 text-[11.5px] font-semibold text-cream transition hover:bg-white/[0.11]"
        >
          {mode === 'demo' ? 'GitHub verbinden' : 'Speicher verwalten'}
          <ArrowUpRight size={14} strokeWidth={2.2} />
        </button>
      </div>

      <button
        type="button"
        onClick={onOpenSettings}
        className="mt-3 flex w-full items-center gap-3 rounded-2xl px-3.5 py-2.5 text-[13px] font-semibold text-cream/55 transition hover:bg-white/[0.06] hover:text-cream"
      >
        <Settings size={17} strokeWidth={2} />
        Einstellungen
        <span className="ml-auto font-mono text-[9.5px] uppercase tracking-[0.18em] text-cream/25">
          v1.0
        </span>
      </button>
    </div>
  );
}

export function Sidebar({
  route,
  blueprints,
  mode,
  user,
  mobileOpen,
  onCloseMobile,
  onNavigate,
  onOpenSettings,
}: SidebarProps) {
  return (
    <>
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[268px] overflow-hidden bg-ink text-cream lg:block">
        <div className="blueprint-grid pointer-events-none absolute inset-0 opacity-70" aria-hidden="true" />
        <div
          className="pointer-events-none absolute -left-24 top-[-80px] h-64 w-64 rounded-full bg-[#ff5c2b]/[0.12] blur-3xl"
          aria-hidden="true"
        />
        <div className="relative h-full">
          <SidebarContent
            route={route}
            blueprints={blueprints}
            mode={mode}
            user={user}
            onNavigate={onNavigate}
            onOpenSettings={onOpenSettings}
          />
        </div>
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-[70] lg:hidden">
          <div
            className="absolute inset-0 animate-fade-in bg-ink/60 backdrop-blur-sm"
            aria-hidden="true"
            onClick={onCloseMobile}
          />
          <aside className="relative flex h-full w-[290px] max-w-[86vw] animate-drawer-in flex-col overflow-hidden bg-ink text-cream shadow-lift">
            <div className="blueprint-grid pointer-events-none absolute inset-0 opacity-70" aria-hidden="true" />
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Menü schließen"
              className="absolute right-4 top-5 z-20 grid h-9 w-9 place-items-center rounded-full bg-white/[0.07] text-cream/70 transition hover:bg-white/[0.12] hover:text-cream"
            >
              <X size={17} />
            </button>
            <div className="relative h-full">
              <SidebarContent
                route={route}
                blueprints={blueprints}
                mode={mode}
                user={user}
                onNavigate={(path) => {
                  onCloseMobile();
                  onNavigate(path);
                }}
                onOpenSettings={() => {
                  onCloseMobile();
                  onOpenSettings();
                }}
              />
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
