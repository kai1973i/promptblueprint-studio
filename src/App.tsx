import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  FileQuestion,
  Loader2,
  Menu,
  RefreshCw,
  Settings2,
  TriangleAlert,
} from 'lucide-react';
import type {
  AppSettings,
  Blueprint,
  BlueprintData,
  PromptBackend,
  SaveBlueprintInput,
  ToastKind,
} from './types';
import { getTemplate, templateToData } from './data/templates';
import { Dashboard } from './components/Dashboard';
import { Editor } from './components/Editor';
import { FillView } from './components/FillView';
import { LabOverview } from './components/LabOverview';
import { LabView } from './components/LabView';
import { Logo } from './components/Logo';
import { Modal } from './components/Modal';
import { SettingsDialog } from './components/SettingsDialog';
import { Sidebar } from './components/Sidebar';
import { TemplateGallery } from './components/TemplateGallery';
import { Toasts, type ToastItem } from './components/Toasts';
import { errorMessage } from './lib/errors';
import { downloadBlueprintJson, uniqueImportTitle } from './lib/exportImport';
import { deleteLabRecord } from './lib/lab';
import { parseRoute, paths, type Route } from './lib/router';
import { clearFillValues, createBackend, loadSettings, persistSettings } from './lib/storage';

function routeKeyOf(route: Route): string {
  if (route.name === 'new') {
    if (route.copyId) return `new-copy-${route.copyId}`;
    if (route.templateId) return `new-template-${route.templateId}`;
    return 'new-blank';
  }
  if (route.name === 'library') return 'library';
  if (route.name === 'templates') return 'templates';
  if (route.name === 'lab') return route.id ? `lab-${route.id}` : 'lab-overview';
  return `${route.name}-${route.id}`;
}

export default function App() {
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [route, setRoute] = useState<Route>(() => parseRoute(window.location.hash));
  const [blueprints, setBlueprints] = useState<Blueprint[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [problems, setProblems] = useState<string[]>([]);

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [editorDirty, setEditorDirty] = useState(false);
  const [pendingPath, setPendingPath] = useState<string | null>(null);
  const [pendingSettings, setPendingSettings] = useState<AppSettings | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const toastIdRef = useRef(0);
  const loadRequestRef = useRef(0);
  const backend = useMemo(() => createBackend(settings), [settings]);

  const pushToast = useCallback((message: string, kind: ToastKind = 'info') => {
    toastIdRef.current += 1;
    const id = toastIdRef.current;
    setToasts((previous) => [...previous.slice(-2), { id, kind, message }]);
    window.setTimeout(
      () => {
        setToasts((previous) => previous.filter((toast) => toast.id !== id));
      },
      kind === 'error' ? 6500 : 4200,
    );
  }, []);

  const dismissToast = useCallback((id: number) => {
    setToasts((previous) => previous.filter((toast) => toast.id !== id));
  }, []);

  const loadBlueprints = useCallback(
    async (activeBackend: PromptBackend, clearFirst = false) => {
      loadRequestRef.current += 1;
      const requestId = loadRequestRef.current;
      if (clearFirst) {
        setBlueprints([]);
        setProblems([]);
      }
      setLoading(true);
      setError(null);
      try {
        const result = await activeBackend.list();
        if (requestId !== loadRequestRef.current) return;
        setBlueprints(result.blueprints);
        setProblems(result.problems);
      } catch (caught) {
        if (requestId !== loadRequestRef.current) return;
        setError(errorMessage(caught));
      } finally {
        if (requestId === loadRequestRef.current) setLoading(false);
      }
    },
    [],
  );

  useEffect(() => {
    void loadBlueprints(backend, true);
  }, [backend, loadBlueprints]);

  // Hash routing
  useEffect(() => {
    if (!window.location.hash || window.location.hash === '#' || window.location.hash === '#/') {
      window.history.replaceState(null, '', `#${paths.library}`);
    }
    const handleHashChange = () => {
      setRoute(parseRoute(window.location.hash));
      setMobileOpen(false);
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  // Lock body scroll while the mobile drawer is open.
  useEffect(() => {
    if (!mobileOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, [mobileOpen]);

  const routeKey = routeKeyOf(route);
  const previousRouteKeyRef = useRef(routeKey);
  useEffect(() => {
    if (previousRouteKeyRef.current !== routeKey) {
      previousRouteKeyRef.current = routeKey;
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, [routeKey]);

  const targetId =
    route.name === 'edit' || route.name === 'fill'
      ? route.id
      : route.name === 'lab'
        ? route.id ?? null
        : route.name === 'new' && route.copyId
          ? route.copyId
          : null;
  const activeBlueprint = targetId
    ? blueprints.find((blueprint) => blueprint.id === targetId)
    : undefined;

  const selectedTemplateId = route.name === 'new' ? route.templateId : undefined;

  useEffect(() => {
    const label =
      route.name === 'library'
        ? 'Bibliothek'
        : route.name === 'templates'
          ? 'Vorlagen'
          : route.name === 'lab'
            ? activeBlueprint
              ? `Labor · ${activeBlueprint.data.title}`
              : 'Labor'
            : route.name === 'new'
              ? selectedTemplateId
                ? 'Vorlage anpassen'
                : 'Neuer Blueprint'
              : activeBlueprint?.data.title ??
                (route.name === 'fill' ? 'Blueprint ausfüllen' : 'Blueprint bearbeiten');
    document.title = `${label} · PromptBlueprint Studio`;
  }, [route.name, selectedTemplateId, activeBlueprint?.data.title]);

  const handleSave = useCallback(
    async (input: SaveBlueprintInput): Promise<Blueprint> => {
      const saved = await backend.save(input);
      setBlueprints((previous) => {
        const existing = previous.find((item) => item.id === saved.id);
        const merged: Blueprint = existing
          ? {
              ...existing,
              ...saved,
              revisionCount: Math.max(saved.revisionCount || 1, existing.revisionCount + 1),
              ownerLogin: saved.ownerLogin ?? existing.ownerLogin,
              htmlUrl: saved.htmlUrl ?? existing.htmlUrl,
              createdAt: saved.createdAt || existing.createdAt,
            }
          : saved;
        const next = existing
          ? previous.map((item) => (item.id === saved.id ? merged : item))
          : [merged, ...previous];
        return next.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      });
      return saved;
    },
    [backend],
  );

  const handleDelete = useCallback(
    async (id: string) => {
      await backend.remove(id);
      clearFillValues(id);
      deleteLabRecord(id);
      setBlueprints((previous) => previous.filter((item) => item.id !== id));
      pushToast('Blueprint gelöscht.', 'success');
    },
    [backend, pushToast],
  );

  const handleExport = useCallback(
    (blueprint: Blueprint) => {
      downloadBlueprintJson(blueprint.data);
      pushToast(`„${blueprint.data.title}“ wurde als JSON-Datei exportiert.`, 'success');
    },
    [pushToast],
  );

  const handleImport = useCallback(
    async (data: BlueprintData): Promise<Blueprint> => {
      const title = uniqueImportTitle(
        data.title,
        blueprints.map((blueprint) => blueprint.data.title),
      );
      const saved = await backend.save({ data: { ...data, title } });
      setBlueprints((previous) => {
        const without = previous.filter((item) => item.id !== saved.id);
        return [saved, ...without].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      });
      pushToast(`„${saved.data.title}“ wurde importiert.`, 'success');
      return saved;
    },
    [backend, blueprints, pushToast],
  );

  const handleRestored = useCallback((updated: Blueprint) => {
    setBlueprints((previous) => {
      const existing = previous.find((item) => item.id === updated.id);
      if (!existing) return previous;
      const merged: Blueprint = {
        ...existing,
        ...updated,
        ownerLogin: updated.ownerLogin ?? existing.ownerLogin,
        htmlUrl: updated.htmlUrl ?? existing.htmlUrl,
        createdAt: updated.createdAt || existing.createdAt,
      };
      return previous
        .map((item) => (item.id === updated.id ? merged : item))
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    });
  }, []);

  const handleRefresh = useCallback(() => {
    void loadBlueprints(backend, false);
  }, [backend, loadBlueprints]);

  const navigate = useCallback(
    (path: string, force = false) => {
      if (!force && editorDirty) {
        setMobileOpen(false);
        setPendingPath(path);
        return;
      }
      setMobileOpen(false);
      const targetHash = `#${path}`;
      if (window.location.hash === targetHash) {
        setRoute(parseRoute(targetHash));
        window.scrollTo({ top: 0, behavior: 'auto' });
        return;
      }
      window.location.hash = path;
    },
    [editorDirty],
  );

  const handleNewSaved = useCallback((blueprint: Blueprint) => {
    const nextPath = paths.edit(blueprint.id);
    window.history.replaceState(null, '', `#${nextPath}`);
    setEditorDirty(false);
    setPendingPath(null);
    setRoute({ name: 'edit', id: blueprint.id });
  }, []);

  const applySettingsNow = useCallback(
    (next: AppSettings) => {
      persistSettings(next);
      setLoading(true);
      setError(null);
      setProblems([]);
      setBlueprints([]);
      setSettings(next);
      setSettingsOpen(false);
      setPendingSettings(null);
      setEditorDirty(false);
      setPendingPath(null);
      setMobileOpen(false);
      const libraryHash = `#${paths.library}`;
      if (window.location.hash !== libraryHash) {
        window.history.replaceState(null, '', libraryHash);
      }
      setRoute({ name: 'library' });
      window.scrollTo({ top: 0, behavior: 'auto' });
      pushToast(
        next.mode === 'gist'
          ? 'Mit GitHub verbunden. Deine Blueprints werden geladen.'
          : 'Demo-Modus aktiv. Deine Daten bleiben in diesem Browser.',
        'info',
      );
    },
    [pushToast],
  );

  const handleApplySettings = useCallback(
    (next: AppSettings) => {
      const sameMode = next.mode === settings.mode;
      const sameToken = (next.token ?? '') === (settings.token ?? '');
      if (sameMode && (next.mode === 'demo' || sameToken)) {
        setSettingsOpen(false);
        return;
      }
      if (editorDirty) {
        setSettingsOpen(false);
        setPendingSettings(next);
        return;
      }
      applySettingsNow(next);
    },
    [settings, editorDirty, applySettingsNow],
  );

  const openSettings = useCallback(() => {
    setMobileOpen(false);
    setSettingsOpen(true);
  }, []);

  const handleDiscardAndLeave = () => {
    if (!pendingPath) return;
    const target = pendingPath;
    setPendingPath(null);
    setEditorDirty(false);
    navigate(target, true);
  };

  const cancelSettingsSwitch = () => {
    setPendingSettings(null);
    setSettingsOpen(true);
  };

  const confirmSettingsSwitch = () => {
    if (!pendingSettings) return;
    applySettingsNow(pendingSettings);
  };

  const renderUnavailable = () => {
    const hasError = Boolean(error);
    return (
      <div className="mx-auto grid min-h-[74dvh] w-full max-w-2xl place-items-center px-4 py-10 sm:px-7">
        <div className="w-full rounded-[28px] border border-line bg-cream p-7 text-center shadow-card sm:p-10">
          <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl border border-ink/10 bg-paper text-ink">
            <FileQuestion size={24} strokeWidth={1.9} />
          </div>
          <p className="mt-5 font-mono text-[9.5px] font-medium uppercase tracking-[0.22em] text-muted">
            Blueprint nicht verfügbar
          </p>
          <h1 className="mt-2 font-display text-[36px] leading-[1.02] sm:text-[42px]">
            {hasError ? 'Blueprint konnte nicht geladen werden' : 'Blueprint nicht gefunden'}
          </h1>
          <p className="mx-auto mt-3 max-w-md text-[13.5px] leading-relaxed text-muted">
            {hasError
              ? 'Die Bibliothek konnte nicht aus dem gewählten Speicher geladen werden. Prüfe deine Verbindung oder die Einstellungen.'
              : 'Dieser Blueprint existiert nicht mehr, wurde gelöscht oder liegt in einem anderen Speicher. Im Demo-Modus gibt es andere Einträge als in deinem GitHub-Konto.'}
          </p>
          {hasError && (
            <p
              role="alert"
              className="mx-auto mt-4 max-w-md rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-left text-[12.5px] leading-relaxed text-red-900"
            >
              {error}
            </p>
          )}
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            <button
              type="button"
              onClick={() => navigate(paths.library, true)}
              className="inline-flex h-11 items-center gap-2 rounded-full bg-ink px-5 text-[12.5px] font-bold text-cream transition hover:bg-ink-2"
            >
              <ArrowLeft size={15} strokeWidth={2.2} />
              Zur Bibliothek
            </button>
            <button
              type="button"
              onClick={handleRefresh}
              disabled={loading}
              className="inline-flex h-11 items-center gap-2 rounded-full border border-line bg-cream px-5 text-[12.5px] font-bold text-ink transition hover:border-ink/25 disabled:opacity-60"
            >
              <RefreshCw size={14} strokeWidth={2.2} className={loading ? 'animate-spin' : ''} />
              Neu laden
            </button>
            {hasError && (
              <button
                type="button"
                onClick={openSettings}
                className="inline-flex h-11 items-center gap-2 rounded-full border border-line bg-cream px-5 text-[12.5px] font-bold text-ink transition hover:border-ink/25"
              >
                <Settings2 size={14} strokeWidth={2.2} />
                Einstellungen
              </button>
            )}
          </div>
        </div>
      </div>
    );
  };

  const renderPage = () => {
    if (route.name === 'library') {
      return (
        <Dashboard
          blueprints={blueprints}
          loading={loading}
          error={error}
          problems={problems}
          mode={settings.mode}
          user={settings.user}
          onRefresh={handleRefresh}
          onNew={() => navigate(paths.new)}
          onFill={(id) => navigate(paths.fill(id))}
          onEdit={(id) => navigate(paths.edit(id))}
          onDuplicate={(id) => navigate(paths.copy(id))}
          onExport={handleExport}
          onImport={handleImport}
          onOpenTemplates={() => navigate(paths.templates)}
          onDelete={handleDelete}
          onOpenSettings={openSettings}
        />
      );
    }

    if (route.name === 'templates') {
      return (
        <TemplateGallery onUseTemplate={(templateId) => navigate(paths.template(templateId))} />
      );
    }

    if (route.name === 'lab' && !route.id) {
      return (
        <LabOverview
          blueprints={blueprints}
          loading={loading}
          error={error}
          onOpenLab={(id) => navigate(paths.labFor(id))}
          onOpenLibrary={() => navigate(paths.library)}
          onRefresh={handleRefresh}
        />
      );
    }

    if (route.name === 'new' && route.templateId && !getTemplate(route.templateId)) {
      return (
        <div className="mx-auto grid min-h-[74dvh] w-full max-w-2xl place-items-center px-4 py-10 sm:px-7">
          <div className="w-full rounded-[28px] border border-line bg-cream p-7 text-center shadow-card sm:p-10">
            <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl border border-ink/10 bg-paper text-ink">
              <FileQuestion size={24} strokeWidth={1.9} />
            </div>
            <p className="mt-5 font-mono text-[9.5px] font-medium uppercase tracking-[0.22em] text-muted">
              Vorlage nicht verfügbar
            </p>
            <h1 className="mt-2 font-display text-[36px] leading-[1.02] sm:text-[42px]">
              Vorlage nicht gefunden
            </h1>
            <p className="mx-auto mt-3 max-w-md text-[13.5px] leading-relaxed text-muted">
              Diese Vorlage gibt es nicht. Öffne die Vorlagen-Galerie und wähle eine andere
              Vorlage.
            </p>
            <button
              type="button"
              onClick={() => navigate(paths.templates, true)}
              className="mt-6 inline-flex h-11 items-center gap-2 rounded-full bg-ink px-5 text-[12.5px] font-bold text-cream transition hover:bg-ink-2"
            >
              <ArrowLeft size={15} strokeWidth={2.2} />
              Zur Vorlagen-Galerie
            </button>
          </div>
        </div>
      );
    }

    if (targetId !== null && !activeBlueprint) {
      if (loading) {
        return (
          <div className="grid min-h-[70dvh] place-items-center px-4">
            <div className="text-center">
              <div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-ink text-lime">
                <Loader2 size={20} className="animate-spin" />
              </div>
              <p className="mt-4 font-mono text-[10px] font-medium uppercase tracking-[0.2em] text-muted">
                Blueprint wird geladen
              </p>
            </div>
          </div>
        );
      }
      return renderUnavailable();
    }

    const editorCommon = {
      mode: settings.mode,
      backend,
      onSave: handleSave,
      onNewSaved: handleNewSaved,
      onRestored: handleRestored,
      onNavigate: (path: string) => navigate(path),
      onDirtyChange: setEditorDirty,
      onToast: pushToast,
    };

    if (route.name === 'new') {
      const template = route.templateId ? getTemplate(route.templateId) : undefined;
      return (
        <Editor
          key={routeKey}
          {...editorCommon}
          copySource={route.copyId ? activeBlueprint : undefined}
          template={template ? templateToData(template) : undefined}
        />
      );
    }

    if (route.name === 'edit' && activeBlueprint) {
      return <Editor key={routeKey} {...editorCommon} existing={activeBlueprint} />;
    }

    if (route.name === 'fill' && activeBlueprint) {
      return (
        <FillView
          key={routeKey}
          blueprint={activeBlueprint}
          mode={settings.mode}
          backend={backend}
          onBack={() => navigate(paths.library)}
          onEdit={(id) => navigate(paths.edit(id))}
          onOpenLab={(id) => navigate(paths.labFor(id))}
          onRestored={handleRestored}
          onToast={pushToast}
        />
      );
    }

    if (route.name === 'lab' && activeBlueprint) {
      return (
        <LabView
          key={routeKey}
          blueprint={activeBlueprint}
          backend={backend}
          onBack={() => navigate(paths.library)}
          onToast={pushToast}
        />
      );
    }

    return null;
  };

  return (
    <div className="min-h-dvh bg-paper text-ink">
      <Sidebar
        route={route}
        blueprints={blueprints}
        mode={settings.mode}
        user={settings.user}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
        onNavigate={navigate}
        onOpenSettings={openSettings}
      />

      <div className="min-h-dvh lg:pl-[268px]">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-white/10 bg-ink px-4 lg:hidden">
          <button
            type="button"
            onClick={() => navigate(paths.library)}
            className="rounded-2xl text-left"
            aria-label="Zur Bibliothek"
          >
            <Logo />
          </button>
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Menü öffnen"
            className="grid h-10 w-10 place-items-center rounded-xl border border-white/10 bg-white/[0.05] text-cream transition hover:bg-white/[0.1]"
          >
            <Menu size={19} strokeWidth={2.1} />
          </button>
        </header>

        <main>{renderPage()}</main>
      </div>

      <SettingsDialog
        open={settingsOpen}
        settings={settings}
        onClose={() => setSettingsOpen(false)}
        onApply={handleApplySettings}
      />

      <Modal
        open={pendingPath !== null}
        onClose={() => setPendingPath(null)}
        labelledBy="discard-dialog-title"
        className="max-w-md"
      >
        <div className="p-6 sm:p-7">
          <div className="grid h-12 w-12 place-items-center rounded-2xl border border-amber-200 bg-amber-50 text-amber-800">
            <TriangleAlert size={20} strokeWidth={2.1} />
          </div>
          <h2 id="discard-dialog-title" className="mt-5 font-display text-[32px] leading-none">
            Ungespeicherte Änderungen?
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-muted">
            Dein Blueprint hat Änderungen, die noch nicht gespeichert sind. Wenn du die Seite
            jetzt verlässt, gehen sie verloren.
          </p>
          <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={() => setPendingPath(null)}
              className="inline-flex h-11 items-center justify-center rounded-full border border-line bg-cream px-5 text-[12.5px] font-bold text-ink transition hover:border-ink/25"
            >
              Weiter bearbeiten
            </button>
            <button
              type="button"
              onClick={handleDiscardAndLeave}
              className="inline-flex h-11 items-center justify-center rounded-full bg-[#b42318] px-5 text-[12.5px] font-bold text-white transition hover:bg-[#991b12]"
            >
              Verwerfen &amp; verlassen
            </button>
          </div>
        </div>
      </Modal>

      <Modal
        open={pendingSettings !== null}
        onClose={cancelSettingsSwitch}
        labelledBy="switch-dialog-title"
        className="max-w-md"
      >
        <div className="p-6 sm:p-7">
          <div className="grid h-12 w-12 place-items-center rounded-2xl border border-amber-200 bg-amber-50 text-amber-800">
            <TriangleAlert size={20} strokeWidth={2.1} />
          </div>
          <h2 id="switch-dialog-title" className="mt-5 font-display text-[32px] leading-none">
            Speicher wechseln?
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-muted">
            Du hast ungespeicherte Änderungen an einem Blueprint. Beim Wechsel des Speichers
            werden sie verworfen. Bereits gespeicherte Blueprints bleiben erhalten.
          </p>
          <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={cancelSettingsSwitch}
              className="inline-flex h-11 items-center justify-center rounded-full border border-line bg-cream px-5 text-[12.5px] font-bold text-ink transition hover:border-ink/25"
            >
              Abbrechen
            </button>
            <button
              type="button"
              onClick={confirmSettingsSwitch}
              className="inline-flex h-11 items-center justify-center rounded-full bg-[#b42318] px-5 text-[12.5px] font-bold text-white transition hover:bg-[#991b12]"
            >
              Wechseln &amp; verwerfen
            </button>
          </div>
        </div>
      </Modal>

      <Toasts toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
