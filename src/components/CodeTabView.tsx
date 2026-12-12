import { useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Code2,
  Copy,
  Download,
  FileCode2,
  FolderGit2,
  Loader2,
  Lock,
  Search,
} from 'lucide-react';
import { createZipBlob, type ZipEntryInput } from '../lib/zipExport';

// Root & Config files
import packageJsonCode from '../../package.json?raw';
import tsconfigCode from '../../tsconfig.json?raw';
import viteConfigCode from '../../vite.config.ts?raw';
import indexHtmlCode from '../../index.html?raw';
import eslintConfigCode from '../../eslint.config.mjs?raw';
import gitignoreCode from '../../.gitignore?raw';
import envExampleCode from '../../.env.example?raw';
import metadataJsonCode from '../../metadata.json?raw';
import firestoreRulesCode from '../../firestore.rules?raw';
import blueprintCode from '../../firebase-blueprint.json?raw';
import firebaseAppletConfigCode from '../../firebase-applet-config.json?raw';

// Core App files
import mainTsxCode from '../main.tsx?raw';
import indexCssCode from '../index.css?raw';
import appCode from '../App.tsx?raw';
import workspaceTypesCode from '../types/workspace.ts?raw';

// Lib files
import appearanceLibCode from '../lib/appearance.ts?raw';
import firebaseLibCode from '../lib/firebase.ts?raw';
import firestoreServiceCode from '../lib/firestoreService.ts?raw';
import googleCalendarCode from '../lib/googleCalendar.ts?raw';
import timeFormatCode from '../lib/timeFormat.ts?raw';
import visitorDemoCode from '../lib/visitorDemo.ts?raw';
import workspaceContextCode from '../lib/workspaceContext.tsx?raw';
import zipExportCode from '../lib/zipExport.ts?raw';

// Component files
import accessModeModalCode from './AccessModeModal.tsx?raw';
import authGateCode from './AuthGate.tsx?raw';
import backgroundPickerCode from './BackgroundPicker.tsx?raw';
import calendarViewCode from './CalendarView.tsx?raw';
import codeTabViewCode from './CodeTabView.tsx?raw';
import colorWheelCode from './ColorWheel.tsx?raw';
import confirmDialogCode from './ConfirmDialog.tsx?raw';
import errorBoundaryCode from './ErrorBoundary.tsx?raw';
import googleSignInButtonCode from './GoogleSignInButton.tsx?raw';
import livePhtClockCode from './LivePhtClock.tsx?raw';
import liveTimerBarCode from './LiveTimerBar.tsx?raw';
import liveWallpaperCode from './LiveWallpaper.tsx?raw';
import projectsViewCode from './ProjectsView.tsx?raw';
import tasksViewCode from './TasksView.tsx?raw';
import timeLogViewCode from './TimeLogView.tsx?raw';
import todayViewCode from './TodayView.tsx?raw';
import workspaceModalsCode from './WorkspaceModals.tsx?raw';

interface CodeFileEntry {
  id: string;
  label: string;
  path: string;
  content: string;
}

const CODE_FILES: CodeFileEntry[] = [
  { id: 'app', label: 'App.tsx', path: 'src/App.tsx', content: appCode },
  { id: 'main', label: 'main.tsx', path: 'src/main.tsx', content: mainTsxCode },
  { id: 'index-css', label: 'index.css', path: 'src/index.css', content: indexCssCode },
  { id: 'types', label: 'workspace.ts', path: 'src/types/workspace.ts', content: workspaceTypesCode },

  { id: 'access-modal', label: 'AccessModeModal.tsx', path: 'src/components/AccessModeModal.tsx', content: accessModeModalCode },
  { id: 'auth-gate', label: 'AuthGate.tsx', path: 'src/components/AuthGate.tsx', content: authGateCode },
  { id: 'background-picker', label: 'BackgroundPicker.tsx', path: 'src/components/BackgroundPicker.tsx', content: backgroundPickerCode },
  { id: 'calendar', label: 'CalendarView.tsx', path: 'src/components/CalendarView.tsx', content: calendarViewCode },
  { id: 'code-tab', label: 'CodeTabView.tsx', path: 'src/components/CodeTabView.tsx', content: codeTabViewCode },
  { id: 'color-wheel', label: 'ColorWheel.tsx', path: 'src/components/ColorWheel.tsx', content: colorWheelCode },
  { id: 'confirm-dialog', label: 'ConfirmDialog.tsx', path: 'src/components/ConfirmDialog.tsx', content: confirmDialogCode },
  { id: 'error-boundary', label: 'ErrorBoundary.tsx', path: 'src/components/ErrorBoundary.tsx', content: errorBoundaryCode },
  { id: 'google-signin-btn', label: 'GoogleSignInButton.tsx', path: 'src/components/GoogleSignInButton.tsx', content: googleSignInButtonCode },
  { id: 'pht-clock', label: 'LivePhtClock.tsx', path: 'src/components/LivePhtClock.tsx', content: livePhtClockCode },
  { id: 'timerbar', label: 'LiveTimerBar.tsx', path: 'src/components/LiveTimerBar.tsx', content: liveTimerBarCode },
  { id: 'wallpaper', label: 'LiveWallpaper.tsx', path: 'src/components/LiveWallpaper.tsx', content: liveWallpaperCode },
  { id: 'projects', label: 'ProjectsView.tsx', path: 'src/components/ProjectsView.tsx', content: projectsViewCode },
  { id: 'tasks', label: 'TasksView.tsx', path: 'src/components/TasksView.tsx', content: tasksViewCode },
  { id: 'timelog', label: 'TimeLogView.tsx', path: 'src/components/TimeLogView.tsx', content: timeLogViewCode },
  { id: 'today', label: 'TodayView.tsx', path: 'src/components/TodayView.tsx', content: todayViewCode },
  { id: 'modals', label: 'WorkspaceModals.tsx', path: 'src/components/WorkspaceModals.tsx', content: workspaceModalsCode },

  { id: 'appearance', label: 'appearance.ts', path: 'src/lib/appearance.ts', content: appearanceLibCode },
  { id: 'firebase', label: 'firebase.ts', path: 'src/lib/firebase.ts', content: firebaseLibCode },
  { id: 'firestore-service', label: 'firestoreService.ts', path: 'src/lib/firestoreService.ts', content: firestoreServiceCode },
  { id: 'google-calendar', label: 'googleCalendar.ts', path: 'src/lib/googleCalendar.ts', content: googleCalendarCode },
  { id: 'time-format', label: 'timeFormat.ts', path: 'src/lib/timeFormat.ts', content: timeFormatCode },
  { id: 'visitor-demo', label: 'visitorDemo.ts', path: 'src/lib/visitorDemo.ts', content: visitorDemoCode },
  { id: 'workspace-context', label: 'workspaceContext.tsx', path: 'src/lib/workspaceContext.tsx', content: workspaceContextCode },
  { id: 'zip-export', label: 'zipExport.ts', path: 'src/lib/zipExport.ts', content: zipExportCode },

  { id: 'package-json', label: 'package.json', path: 'package.json', content: packageJsonCode },
  { id: 'index-html', label: 'index.html', path: 'index.html', content: indexHtmlCode },
  { id: 'vite-config', label: 'vite.config.ts', path: 'vite.config.ts', content: viteConfigCode },
  { id: 'tsconfig', label: 'tsconfig.json', path: 'tsconfig.json', content: tsconfigCode },
  { id: 'eslint-config', label: 'eslint.config.mjs', path: 'eslint.config.mjs', content: eslintConfigCode },
  { id: 'gitignore', label: '.gitignore', path: '.gitignore', content: gitignoreCode },
  { id: 'env-example', label: '.env.example', path: '.env.example', content: envExampleCode },
  { id: 'metadata', label: 'metadata.json', path: 'metadata.json', content: metadataJsonCode },
  { id: 'rules', label: 'firestore.rules', path: 'firestore.rules', content: firestoreRulesCode },
  { id: 'blueprint', label: 'firebase-blueprint.json', path: 'firebase-blueprint.json', content: blueprintCode },
  { id: 'firebase-config', label: 'firebase-applet-config.json', path: 'firebase-applet-config.json', content: firebaseAppletConfigCode },
];

const README_CONTENT = `# Cadence Workspace

Productivity, PHT clock, live timer, Google Calendar sync, and Firebase-backed task tracker with customizable themes and Visitor / Owner / Employee access modes.

## Local Development

\`\`\`bash
npm install --legacy-peer-deps
npm run dev
\`\`\`

## Production Build

\`\`\`bash
npm run build
\`\`\`

The production bundle is output to \`dist/\`.
`;

interface CodeTabViewProps {
  onNotify: (msg: string) => void;
}

export function CodeTabView({ onNotify }: CodeTabViewProps) {
  const [selectedId, setSelectedId] = useState<string>(CODE_FILES[0].id);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [isZipping, setIsZipping] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const [query, setQuery] = useState('');

  const filteredFiles = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return CODE_FILES;
    return CODE_FILES.filter(
      (f) => f.label.toLowerCase().includes(q) || f.path.toLowerCase().includes(q)
    );
  }, [query]);

  const activeFile = CODE_FILES.find((f) => f.id === selectedId) || CODE_FILES[0];

  const allFilesBundle = useMemo(
    () =>
      CODE_FILES.map(
        (f) =>
          `// ==========================================\n// FILE: ${f.path}\n// ==========================================\n${f.content}`
      ).join('\n\n'),
    []
  );

  const copyText = async (text: string, key: string, successMessage: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      onNotify(successMessage);
      window.setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      onNotify('Clipboard copy was blocked. Click inside the code box and press Ctrl+A then Ctrl+C.');
    }
  };

  const handleDownloadZip = async () => {
    if (isZipping) return;
    setIsZipping(true);
    try {
      const entries: ZipEntryInput[] = [
        { path: 'README.md', data: README_CONTENT },
        ...CODE_FILES.map((file) => ({
          path: file.path,
          data: file.content,
        })),
      ];

      try {
        const assetUrl = `${import.meta.env.BASE_URL}assets/aistudio/image_af7d5031.png`;
        const res = await fetch(assetUrl);
        if (res.ok) {
          const buf = await res.arrayBuffer();
          entries.push({
            path: 'public/assets/aistudio/image_af7d5031.png',
            data: new Uint8Array(buf),
          });
        }
      } catch {
        // Proceed without binary asset if unavailable
      }

      const blob = createZipBlob(entries);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'cadence-workspace.zip';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.setTimeout(() => URL.revokeObjectURL(url), 4000);
      onNotify(`Downloaded cadence-workspace.zip (${entries.length} files).`);
    } catch {
      onNotify('Could not generate the ZIP archive. You can copy individual files instead.');
    } finally {
      setIsZipping(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="cadence-surface border border-slate-200/80 dark:border-slate-700/80 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Code2 className="w-5 h-5 text-blue-600 dark:text-[#39ff14]" />
            <h2 className="text-lg font-semibold font-display text-slate-900 dark:text-slate-100 cadence-neon-text">
              Owner Source Code &amp; Export
            </h2>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider rounded bg-emerald-500/15 text-emerald-600 dark:text-[#39ff14] border border-emerald-500/30">
              <Lock className="w-2.5 h-2.5" />
              Owner Only
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Visible only when signed in as the workspace owner. Visitors and employees cannot see or open this tab.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleDownloadZip()}
            disabled={isZipping}
            className="h-9 px-4 inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-950 bg-[#39ff14] hover:bg-[#32e612] disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
          >
            {isZipping ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Building ZIP...</span>
              </>
            ) : (
              <>
                <Download className="w-3.5 h-3.5" />
                <span>Download Project ZIP</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() =>
              void copyText(activeFile.content, activeFile.id, `Copied ${activeFile.label} to clipboard.`)
            }
            className="h-9 px-3.5 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100 bg-slate-200/70 dark:bg-slate-800/80 hover:bg-slate-300/70 dark:hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap"
          >
            {copiedKey === activeFile.id ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-500" />
                <span>Copied {activeFile.label}</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>Copy {activeFile.label}</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() =>
              void copyText(allFilesBundle, 'all', 'Copied all app files to clipboard.')
            }
            className="h-9 px-3.5 inline-flex items-center gap-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap"
          >
            {copiedKey === 'all' ? (
              <>
                <Check className="w-3.5 h-3.5" />
                <span>Copied All Files</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>Copy All Files</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Collapsible GitHub & Firebase Guide */}
      <div className="cadence-surface border border-slate-200/80 dark:border-slate-700/80 rounded-xl overflow-hidden">
        <button
          type="button"
          onClick={() => setShowGuide((v) => !v)}
          className="w-full px-5 py-3 flex items-center justify-between text-left hover:bg-slate-200/30 dark:hover:bg-slate-800/40 transition-colors"
        >
          <span className="inline-flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-slate-100">
            <FolderGit2 className="w-4 h-4 text-blue-600 dark:text-[#39ff14]" />
            GitHub &amp; Vercel Deployment Reminder
          </span>
          {showGuide ? (
            <ChevronUp className="w-4 h-4 text-slate-500" />
          ) : (
            <ChevronDown className="w-4 h-4 text-slate-500" />
          )}
        </button>

        {showGuide && (
          <div className="px-5 pb-4 pt-1 border-t border-slate-200/70 dark:border-slate-800/80 text-xs text-slate-600 dark:text-slate-300 space-y-1.5">
            <p>
              Unzip <code className="px-1 py-0.5 rounded bg-slate-200/70 dark:bg-slate-800 font-mono text-[11px]">cadence-workspace.zip</code> and upload the extracted files &amp; folders (<code className="font-mono text-[11px]">src</code>, <code className="font-mono text-[11px]">public</code>, <code className="font-mono text-[11px]">package.json</code>, etc.) to your GitHub repo.
            </p>
            <p>
              In Vercel, use Vite preset with Install Command <code className="px-1 py-0.5 rounded bg-slate-200/70 dark:bg-slate-800 font-mono text-[11px]">npm install --legacy-peer-deps</code>, and add your live domain in Firebase Console → Authentication → Settings → Authorized domains.
            </p>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div className="lg:col-span-4 xl:col-span-3 cadence-surface border border-slate-200/80 dark:border-slate-700/80 rounded-xl p-2 space-y-1.5">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={`Filter ${CODE_FILES.length} files...`}
              aria-label="Filter source files"
              className="w-full h-8 pl-8 pr-2.5 text-xs rounded-lg bg-slate-100/80 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-700/80 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
            />
          </div>

          <div className="space-y-1 max-h-[540px] overflow-y-auto pr-0.5">
            {filteredFiles.map((file) => {
              const active = file.id === activeFile.id;
              const lines = file.content.split('\n').length;
              return (
                <button
                  key={file.id}
                  type="button"
                  onClick={() => setSelectedId(file.id)}
                  className={`w-full px-3 py-2 rounded-lg text-left flex items-center justify-between gap-2 transition-colors ${
                    active
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-slate-200/50 dark:hover:bg-slate-800/60'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <FileCode2 className="w-3.5 h-3.5 shrink-0 opacity-80" />
                    <div className="min-w-0">
                      <p className="text-xs font-mono font-semibold truncate">{file.label}</p>
                      <p
                        className={`text-[10px] font-mono truncate ${
                          active ? 'text-blue-100' : 'text-slate-400 dark:text-slate-500'
                        }`}
                      >
                        {file.path}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`text-[10px] font-mono tabular-nums shrink-0 ${
                      active ? 'text-blue-100' : 'text-slate-400'
                    }`}
                  >
                    {lines}L
                  </span>
                </button>
              );
            })}
            {filteredFiles.length === 0 && (
              <p className="text-xs text-slate-400 text-center py-6">No matching files.</p>
            )}
          </div>
        </div>

        <div className="lg:col-span-8 xl:col-span-9 rounded-xl border border-slate-200/80 dark:border-slate-700/80 bg-slate-950 text-slate-100 overflow-hidden shadow-sm">
          <div className="px-4 py-2.5 border-b border-slate-800 flex items-center justify-between gap-3">
            <span className="text-xs font-mono text-slate-300 truncate">{activeFile.path}</span>
            <span className="text-[11px] font-mono text-slate-400 shrink-0">
              {activeFile.content.split('\n').length} lines
            </span>
          </div>
          <textarea
            readOnly
            value={activeFile.content}
            aria-label={`Source code for ${activeFile.path}`}
            onFocus={(e) => e.currentTarget.select()}
            className="w-full h-[560px] p-4 bg-slate-950 text-slate-100 font-mono text-xs leading-relaxed resize-y focus:outline-none"
          />
        </div>
      </div>
    </div>
  );
}
