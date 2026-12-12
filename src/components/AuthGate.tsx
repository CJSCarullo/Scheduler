import { Calendar, CheckSquare, Clock, Eye, Lock, Moon, Sun } from 'lucide-react';
import type { AppTheme } from '../types/workspace';
import { LivePhtClock } from './LivePhtClock';
import { LiveWallpaper } from './LiveWallpaper';

interface AuthGateProps {
  onOpenAccessModal: () => void;
  onEnterVisitor: () => void;
  theme: AppTheme;
  backdropTextColor?: string;
  onToggleTheme: () => void;
}

export function AuthGate({
  onOpenAccessModal,
  onEnterVisitor,
  theme,
  backdropTextColor = '#38BDF8',
  onToggleTheme,
}: AuthGateProps) {
  return (
    <div className="relative min-h-screen text-slate-900 dark:text-slate-100 flex flex-col">
      <LiveWallpaper
        theme={theme}
        backgroundColor={theme === 'dark' ? '#050914' : '#EFF6FF'}
        backdropTextColor={backdropTextColor}
        wallpaperEnabled
        rainEnabled
        wallpaperOpacity={86}
      />

      <div className="relative z-10 flex flex-col min-h-screen">
        <header className="w-full max-w-6xl mx-auto px-6 py-4 mt-3 cadence-surface border border-slate-200/80 dark:border-slate-700/80 rounded-xl flex items-center justify-between gap-6">
          <span className="text-lg font-bold tracking-tight font-display whitespace-nowrap shrink-0">
            Cadence
          </span>
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300">
            <a href="#workflow" className="hover:text-slate-900 dark:hover:text-slate-100 whitespace-nowrap shrink-0">
              Tasks
            </a>
            <a href="#workflow" className="hover:text-slate-900 dark:hover:text-slate-100 whitespace-nowrap shrink-0">
              Time Tracking
            </a>
            <a href="#workflow" className="hover:text-slate-900 dark:hover:text-slate-100 whitespace-nowrap shrink-0">
              Google Calendar
            </a>
          </nav>
          <div className="flex items-center gap-2.5 shrink-0">
            <div className="hidden sm:block">
              <LivePhtClock compact />
            </div>
            <button
              type="button"
              onClick={onOpenAccessModal}
              className="h-9 px-3.5 inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-950 bg-[#39ff14] hover:bg-[#32e612] rounded-lg transition-colors whitespace-nowrap"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>Log In</span>
            </button>
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className="p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800 rounded-lg transition-colors"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </header>

        <main
          id="workflow"
          className="flex-1 w-full max-w-6xl mx-auto px-6 py-10 lg:py-14 grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch"
        >
          <div className="lg:col-span-6 cadence-surface border border-slate-200/80 dark:border-slate-700/80 rounded-xl p-7 flex flex-col justify-center">
            <p className="text-sm font-medium text-blue-600 dark:text-cyan-400">
              Productivity · Time Tracking · Google Calendar
            </p>
            <h1
              className="mt-3 text-4xl sm:text-5xl font-bold tracking-tight font-display text-slate-900 dark:text-slate-50 leading-tight"
              style={{ textWrap: 'balance' }}
            >
              Turn daily tasks into scheduled, tracked focus.
            </h1>
            <p className="mt-5 text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
              Manage priorities, assign teammates, run live timers, customize your Japanese digital-rain backdrop and text colors, and sync directly with Google Calendar in Philippine Time (PHT).
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <button
                type="button"
                onClick={onOpenAccessModal}
                className="h-[44px] px-5 inline-flex items-center gap-2 text-sm font-semibold text-zinc-950 bg-[#39ff14] hover:bg-[#32e612] rounded-lg transition-colors whitespace-nowrap"
              >
                <Lock className="w-4 h-4" />
                <span>Log In (Owner &amp; Employees)</span>
              </button>

              <button
                type="button"
                onClick={onEnterVisitor}
                className="h-[44px] px-5 inline-flex items-center gap-2 text-sm font-semibold text-slate-800 dark:text-slate-100 cadence-surface-subtle hover:bg-slate-200/70 dark:hover:bg-slate-800/80 border border-slate-300 dark:border-slate-600 rounded-lg transition-colors whitespace-nowrap"
              >
                <Eye className="w-4 h-4 text-[#22c55e] dark:text-[#39ff14]" />
                <span>Visitors</span>
              </button>
            </div>

            <p className="mt-3 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Owners and employees can sign in with Google or an owner-created employee password. Visitors can explore and add temporary items that revert on refresh.
            </p>

            <div className="mt-8 pt-6 border-t border-slate-200/70 dark:border-slate-800/80 grid grid-cols-1 sm:grid-cols-3 gap-6">
              <div>
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                  <CheckSquare className="w-4 h-4 text-blue-600 dark:text-cyan-400 shrink-0" />
                  <span>Task &amp; People</span>
                </div>
                <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  Edit tasks inline, assign people, and manage projects effortlessly.
                </p>
              </div>
              <div>
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                  <Clock className="w-4 h-4 text-blue-600 dark:text-cyan-400 shrink-0" />
                  <span>PHT Clock &amp; Timer</span>
                </div>
                <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  Always-on Philippine Time clock, stopwatch, Pomodoro, and countdowns.
                </p>
              </div>
              <div>
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                  <Calendar className="w-4 h-4 text-blue-600 dark:text-cyan-400 shrink-0" />
                  <span>Google Calendar</span>
                </div>
                <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  View your real schedule, invite guests, and book task time blocks.
                </p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 flex items-stretch">
            <div className="w-full cadence-surface border border-slate-200/80 dark:border-slate-700/80 rounded-xl p-6 flex flex-col justify-between gap-6">
              <div>
                <div className="flex items-center justify-between border-b border-slate-200/70 dark:border-slate-800/80 pb-4">
                  <div>
                    <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      Active Focus Session
                    </p>
                    <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">
                      Finalize Q4 sprint roadmap and deliverables
                    </p>
                  </div>
                  <span className="font-mono tabular-nums text-lg font-semibold text-blue-600 dark:text-cyan-400">
                    00:42:18
                  </span>
                </div>

                <div className="mt-5 space-y-3">
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Daily Schedule &amp; Task Queue (PHT)
                  </p>
                  <div className="cadence-surface-subtle border border-slate-200/80 dark:border-slate-700/80 rounded-lg divide-y divide-slate-200/70 dark:divide-slate-800/80">
                    <div className="px-4 py-3 flex items-center justify-between gap-4">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                          Architecture Sync
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          Google Calendar · Primary
                        </p>
                      </div>
                      <span className="font-mono tabular-nums text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        09:30 AM – 10:15 AM
                      </span>
                    </div>
                    <div className="px-4 py-3 flex items-center justify-between gap-4">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                          Prepare Northwind review deck
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          Client Advisory · Urgent · Billable
                        </p>
                      </div>
                      <span className="font-mono tabular-nums text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        1h 00m est
                      </span>
                    </div>
                    <div className="px-4 py-3 flex items-center justify-between gap-4">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                          Audit weekly analytics &amp; feedback
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          Product Launch · Medium
                        </p>
                      </div>
                      <span className="font-mono tabular-nums text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        0h 45m est
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-4 pt-4 border-t border-slate-200/70 dark:border-slate-800/80">
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Daily Goal</p>
                  <p className="mt-1 font-mono tabular-nums text-base font-semibold text-slate-900 dark:text-slate-100">
                    4.5 / 6.0h
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Billable</p>
                  <p className="mt-1 font-mono tabular-nums text-base font-semibold text-slate-900 dark:text-slate-100">
                    $360.00
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Completed</p>
                  <p className="mt-1 font-mono tabular-nums text-base font-semibold text-slate-900 dark:text-slate-100">
                    5 / 7 tasks
                  </p>
                </div>
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
