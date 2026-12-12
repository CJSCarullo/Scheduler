import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowRight,
  Eye,
  EyeOff,
  FolderKanban,
  KeyRound,
  Lock,
  LogOut,
  UserCheck,
  X,
} from 'lucide-react';

interface AccessModeModalProps {
  open: boolean;
  onClose: () => void;
  signedInName?: string | null;
  signedInRole?: 'Owner' | 'Employee' | null;
  workspaceName?: string;
  isVisitorActive?: boolean;
  isSigningIn: boolean;
  error: string | null;
  onGoogleSignIn: () => Promise<void> | void;
  onPasswordSignIn: (identifier: string, password: string) => Promise<void> | void;
  onEnterVisitor: () => void;
  onSignOut: () => Promise<void> | void;
  onManageWorkspace?: () => void;
}

export function AccessModeModal({
  open,
  onClose,
  signedInName,
  signedInRole,
  workspaceName = 'Cadence',
  isVisitorActive = false,
  isSigningIn,
  error,
  onGoogleSignIn,
  onPasswordSignIn,
  onEnterVisitor,
  onSignOut,
  onManageWorkspace,
}: AccessModeModalProps) {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [submittingPassword, setSubmittingPassword] = useState(false);

  useEffect(() => {
    if (!open) return;
    setLocalError(null);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open || typeof document === 'undefined') return null;

  const displayError = localError || error;

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    if (!identifier.trim()) {
      setLocalError('Enter your employee email or username.');
      return;
    }
    if (!password) {
      setLocalError('Enter your password.');
      return;
    }
    setSubmittingPassword(true);
    try {
      await onPasswordSignIn(identifier.trim(), password);
      setPassword('');
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Sign-in failed.');
    } finally {
      setSubmittingPassword(false);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="choose-access-mode-title"
    >
      <div
        className="fixed inset-0"
        aria-hidden="true"
        onClick={onClose}
      />

      <div className="relative z-10 w-full max-w-[440px] max-h-[92vh] overflow-y-auto rounded-2xl bg-[#0e1013] border border-white/10 shadow-2xl text-zinc-100">
        {/* Modal Header */}
        <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Lock className="w-4 h-4 text-[#39ff14] shrink-0" />
            <h2
              id="choose-access-mode-title"
              className="text-base font-semibold tracking-tight text-white"
            >
              Choose Access Mode
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Choose Access Mode"
            className="w-8 h-8 rounded-lg bg-[#16191e] border border-white/15 flex items-center justify-center text-zinc-400 hover:text-white hover:border-white/30 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Active Account Status Card (matches signed-in screenshot) */}
          {signedInName && (
            <div className="rounded-xl border border-[#22c55e]/60 bg-[#0d2214]/90 px-4 py-3 space-y-2.5">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 min-w-0 text-sm text-zinc-200">
                  <UserCheck className="w-4 h-4 text-[#39ff14] shrink-0" />
                  <span className="truncate">
                    Signed in as <strong className="font-semibold text-white">{signedInName}</strong>
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => void onSignOut()}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-200 hover:text-white shrink-0"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Sign out</span>
                </button>
              </div>

              <div className="border-t border-[#22c55e]/25 pt-2.5 flex items-center justify-between gap-3 text-xs">
                <span className="text-zinc-300 truncate">
                  {signedInRole || 'Owner'} · Workspace: {workspaceName}
                </span>
                {onManageWorkspace && (
                  <button
                    type="button"
                    onClick={() => {
                      onManageWorkspace();
                      onClose();
                    }}
                    className="inline-flex items-center gap-1.5 font-medium text-[#39ff14] hover:text-[#6bff52] shrink-0"
                  >
                    <FolderKanban className="w-3.5 h-3.5" />
                    <span>Manage Workspace</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Visitor Option Card */}
          <button
            type="button"
            onClick={() => {
              onEnterVisitor();
              onClose();
            }}
            className={`w-full group text-left rounded-xl border p-4 flex items-center gap-3.5 transition-colors ${
              isVisitorActive
                ? 'border-[#39ff14]/60 bg-[#132216]'
                : 'border-white/10 hover:border-[#39ff14]/50 bg-[#14171b]'
            }`}
          >
            <div className="w-10 h-10 rounded-lg bg-[#102616] border border-[#22c55e]/30 flex items-center justify-center shrink-0">
              <Eye className="w-4 h-4 text-[#39ff14]" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold text-white">Visitor</span>
                {isVisitorActive && (
                  <span className="text-[11px] font-medium text-[#39ff14]">Active</span>
                )}
              </div>
              <p className="mt-1 text-xs text-zinc-400 leading-relaxed">
                Explore workspace tabs, add temporary tasks &amp; time logs, and preview the Color Wheel. Nothing saves—everything resets on refresh.
              </p>
            </div>
            <ArrowRight className="w-4 h-4 text-zinc-400 group-hover:text-[#39ff14] group-hover:translate-x-0.5 transition-all shrink-0" />
          </button>

          {/* Owner & Employee Login Card */}
          <div className="rounded-xl border border-white/10 bg-[#14171b] p-4 space-y-3.5">
            <div>
              <h3 className="text-sm font-semibold text-white">
                Owner &amp; Employee Login
              </h3>
              <p className="mt-1 text-xs text-zinc-400 leading-relaxed">
                Sign in with the owner Google account or an owner-created employee login. Public sign-up is disabled.
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                setLocalError(null);
                void onGoogleSignIn();
              }}
              disabled={isSigningIn || submittingPassword}
              className="w-full h-11 rounded-full bg-white hover:bg-zinc-100 text-zinc-900 text-sm font-medium inline-flex items-center justify-center gap-2.5 transition-colors disabled:opacity-60"
            >
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"
                />
              </svg>
              <span>{isSigningIn ? 'Signing in...' : 'Sign in with Google'}</span>
            </button>

            <div className="relative flex items-center py-0.5">
              <div className="flex-grow border-t border-white/10" />
              <span className="px-3 text-[11px] text-zinc-400 whitespace-nowrap">
                Or sign in with employee password
              </span>
              <div className="flex-grow border-t border-white/10" />
            </div>

            <form onSubmit={(e) => void handlePasswordSubmit(e)} className="space-y-2.5">
              <input
                type="text"
                autoComplete="username"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="Employee email or username"
                className="w-full h-10 px-3.5 rounded-lg bg-[#0d0f12] border border-white/15 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#39ff14]"
              />

              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Password"
                  className="w-full h-10 pl-3.5 pr-10 rounded-lg bg-[#0d0f12] border border-white/15 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#39ff14]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-zinc-500 hover:text-zinc-200"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>

              {displayError && (
                <p className="rounded-lg bg-red-950/60 border border-red-500/40 px-3 py-2 text-xs text-red-300 leading-relaxed">
                  {displayError}
                </p>
              )}

              <button
                type="submit"
                disabled={submittingPassword || isSigningIn}
                className="w-full h-11 rounded-lg bg-[#39ff14] hover:bg-[#32e612] text-zinc-950 text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
              >
                <KeyRound className="w-4 h-4" />
                <span>{submittingPassword ? 'Signing in...' : 'Sign in with Password'}</span>
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
