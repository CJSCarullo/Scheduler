import { useState } from 'react';
import { createPortal } from 'react-dom';
import {
  CloudRain,
  Image,
  Moon,
  Palette,
  RotateCcw,
  Sparkles,
  Sun,
  Type,
  X,
} from 'lucide-react';
import {
  FONT_PRESETS,
  JAPANESE_BACKDROP_SWATCHES,
  NEON_COLOR_SWATCHES,
} from '../lib/appearance';
import type { AppTheme, FontPreset } from '../types/workspace';
import { ColorWheel } from './ColorWheel';

export interface AppearanceState {
  theme: AppTheme;
  backgroundColor: string;
  fontPreset: FontPreset;
  textColor: string;
  backdropTextColor: string;
  neonEnabled: boolean;
  wallpaperEnabled: boolean;
  rainEnabled: boolean;
  wallpaperOpacity: number;
  surfaceOpacity: number;
}

interface AppearanceControlsProps {
  value: AppearanceState;
  onChange: (patch: Partial<AppearanceState>) => void;
  compact?: boolean;
}

export function AppearanceControlsPanel({
  value,
  onChange,
  compact = false,
}: AppearanceControlsProps) {
  const [activeSection, setActiveSection] = useState<'backdrop' | 'typography'>('backdrop');
  const currentJapaneseHex =
    value.backdropTextColor && value.backdropTextColor.startsWith('#')
      ? value.backdropTextColor
      : '#38BDF8';

  return (
    <div className="space-y-4">
      {/* Light / Dark Mode Switch */}
      <div>
        <span className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
          Theme Mode
        </span>
        <div className="flex items-center p-1 bg-slate-100 dark:bg-slate-800/80 rounded-lg">
          <button
            type="button"
            onClick={() => onChange({ theme: 'light' })}
            className={`flex-1 py-1.5 px-2 inline-flex items-center justify-center gap-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              value.theme === 'light'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            <Sun className="w-3.5 h-3.5" />
            Light Mode
          </button>
          <button
            type="button"
            onClick={() => onChange({ theme: 'dark' })}
            className={`flex-1 py-1.5 px-2 inline-flex items-center justify-center gap-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              value.theme === 'dark'
                ? 'bg-slate-900 text-slate-100 shadow-xs'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            <Moon className="w-3.5 h-3.5" />
            Dark Mode
          </button>
        </div>
      </div>

      {compact && (
        <div className="flex items-center p-1 bg-slate-100 dark:bg-slate-800/80 rounded-lg">
          <button
            type="button"
            onClick={() => setActiveSection('backdrop')}
            className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors ${
              activeSection === 'backdrop'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Backdrop &amp; Color
          </button>
          <button
            type="button"
            onClick={() => setActiveSection('typography')}
            className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors ${
              activeSection === 'typography'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Fonts &amp; UI Text
          </button>
        </div>
      )}

      {(!compact || activeSection === 'backdrop') && (
        <div className="space-y-4">
          {/* Japanese Backdrop Controls */}
          <div className="space-y-3 p-3 rounded-lg bg-slate-50/95 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-medium text-slate-800 dark:text-slate-200">
                <Image className="w-3.5 h-3.5 text-blue-600 dark:text-cyan-400" />
                <span>Japanese Script Backdrop</span>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={value.wallpaperEnabled}
                onClick={() => onChange({ wallpaperEnabled: !value.wallpaperEnabled })}
                className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors ${
                  value.wallpaperEnabled
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                {value.wallpaperEnabled ? 'Active' : 'Off'}
              </button>
            </div>

            {value.wallpaperEnabled && (
              <>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                    <CloudRain className="w-3.5 h-3.5 text-cyan-500" />
                    <span>Live Japanese Character Rain</span>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={value.rainEnabled}
                    onClick={() => onChange({ rainEnabled: !value.rainEnabled })}
                    className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors ${
                      value.rainEnabled
                        ? 'bg-cyan-600 text-white'
                        : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {value.rainEnabled ? 'Animated' : 'Still'}
                  </button>
                </div>

                {/* Japanese Background Text Color Picker */}
                <div className="pt-2 border-t border-slate-200/80 dark:border-slate-800 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-700 dark:text-slate-200">
                      Japanese Backdrop Text Color
                    </span>
                    <span className="font-mono tabular-nums text-[11px] text-slate-500 dark:text-slate-400">
                      {currentJapaneseHex}
                    </span>
                  </div>

                  <div className="grid grid-cols-4 gap-1.5">
                    {JAPANESE_BACKDROP_SWATCHES.map((swatch) => {
                      const active = currentJapaneseHex.toUpperCase() === swatch.hex.toUpperCase();
                      return (
                        <button
                          key={swatch.hex}
                          type="button"
                          title={swatch.label}
                          onClick={() => onChange({ backdropTextColor: swatch.hex })}
                          className={`p-1.5 rounded-md border text-[10px] flex flex-col items-center gap-1 transition-colors ${
                            active
                              ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/50 font-semibold text-slate-900 dark:text-slate-100'
                              : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          <span
                            className="w-full h-3 rounded-xs border border-slate-300/60 dark:border-slate-700"
                            style={{ backgroundColor: swatch.hex }}
                          />
                          <span className="truncate w-full text-center">
                            {swatch.label.split(' ')[0]}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <label className="flex items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer pt-1">
                    <span>Custom Japanese text color</span>
                    <input
                      type="color"
                      value={currentJapaneseHex}
                      aria-label="Custom Japanese backdrop text color"
                      onChange={(e) =>
                        onChange({ backdropTextColor: e.target.value.toUpperCase() })
                      }
                      className="w-8 h-7 rounded border border-slate-200 dark:border-slate-700 cursor-pointer bg-transparent"
                    />
                  </label>
                </div>

                <div>
                  <div className="flex items-center justify-between text-[11px] text-slate-600 dark:text-slate-300 mb-1">
                    <span>Backdrop Intensity</span>
                    <span className="font-mono tabular-nums">{value.wallpaperOpacity}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={value.wallpaperOpacity}
                    aria-label="Live wallpaper opacity"
                    onChange={(e) => onChange({ wallpaperOpacity: Number(e.target.value) })}
                    className="w-full accent-blue-600 cursor-pointer"
                  />
                </div>
              </>
            )}

            <div>
              <div className="flex items-center justify-between text-[11px] text-slate-600 dark:text-slate-300 mb-1">
                <span>Card Transparency (Glass)</span>
                <span className="font-mono tabular-nums">{value.surfaceOpacity}% solid</span>
              </div>
              <input
                type="range"
                min={20}
                max={100}
                value={value.surfaceOpacity}
                aria-label="Card transparency"
                onChange={(e) => onChange({ surfaceOpacity: Number(e.target.value) })}
                className="w-full accent-blue-600 cursor-pointer"
              />
            </div>
          </div>

          {/* Interactive Background Color Wheel */}
          <div className="p-3 rounded-lg bg-slate-50/95 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-800 dark:text-slate-200">
                Background Color Wheel
              </span>
              {value.backgroundColor !== 'default' && (
                <button
                  type="button"
                  onClick={() => onChange({ backgroundColor: 'default' })}
                  className="inline-flex items-center gap-1 text-[11px] text-blue-600 dark:text-cyan-400 hover:underline"
                >
                  <RotateCcw className="w-3 h-3" />
                  Reset
                </button>
              )}
            </div>

            <ColorWheel
              size={compact ? 120 : 136}
              value={
                value.backgroundColor && value.backgroundColor.startsWith('#')
                  ? value.backgroundColor
                  : value.theme === 'dark'
                    ? '#050914'
                    : '#EFF6FF'
              }
              onChange={(hex) => onChange({ backgroundColor: hex })}
            />
          </div>
        </div>
      )}

      {(!compact || activeSection === 'typography') && (
        <div className="space-y-4">
          {/* Font Family Picker */}
          <div>
            <label className="flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
              <Type className="w-3.5 h-3.5" />
              <span>Workspace Font</span>
            </label>
            <div className="grid grid-cols-1 gap-1.5 max-h-44 overflow-y-auto pr-0.5">
              {FONT_PRESETS.map((font) => {
                const active = value.fontPreset === font.id;
                return (
                  <button
                    key={font.id}
                    type="button"
                    onClick={() => onChange({ fontPreset: font.id })}
                    style={{ fontFamily: font.displayStack }}
                    className={`w-full px-3 py-2 rounded-lg border text-left flex items-center justify-between gap-2 transition-colors ${
                      active
                        ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/50 text-blue-700 dark:text-cyan-300'
                        : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    <span className="text-xs font-semibold truncate">{font.label}</span>
                    <span className="text-[11px] opacity-75 shrink-0">{font.sample}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Neon Glow & UI Text Color */}
          <div className="p-3 rounded-lg bg-slate-50/95 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-medium text-slate-800 dark:text-slate-200">
                <Sparkles className="w-3.5 h-3.5 text-cyan-500" />
                <span>Neon UI Text Glow</span>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={value.neonEnabled}
                onClick={() => onChange({ neonEnabled: !value.neonEnabled })}
                className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors ${
                  value.neonEnabled
                    ? 'bg-cyan-500 text-slate-950 shadow-sm'
                    : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                {value.neonEnabled ? 'Neon On' : 'Normal'}
              </button>
            </div>

            <div>
              <span className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-2">
                UI Text &amp; Accent Color
              </span>
              <div className="grid grid-cols-4 gap-1.5">
                {NEON_COLOR_SWATCHES.map((swatch) => {
                  const active = (value.textColor || 'default') === swatch.hex;
                  return (
                    <button
                      key={swatch.hex}
                      type="button"
                      title={swatch.label}
                      onClick={() => onChange({ textColor: swatch.hex })}
                      className={`p-1.5 rounded-md border text-[10px] flex flex-col items-center gap-1 transition-colors ${
                        active
                          ? 'border-blue-600 bg-blue-50/60 dark:bg-blue-950/40 font-semibold text-slate-900 dark:text-slate-100'
                          : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      <span
                        className="w-full h-3.5 rounded-xs border border-slate-300/60 dark:border-slate-700"
                        style={{
                          backgroundColor:
                            swatch.hex === 'default'
                              ? value.theme === 'dark'
                                ? '#E2E8F0'
                                : '#1E293B'
                              : swatch.hex,
                        }}
                      />
                      <span className="truncate w-full text-center">
                        {swatch.label.split(' ')[0]}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="mt-2.5 flex items-center justify-between gap-2">
                <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
                  <input
                    type="color"
                    value={
                      value.textColor && value.textColor.startsWith('#')
                        ? value.textColor
                        : '#00F5FF'
                    }
                    onChange={(e) => onChange({ textColor: e.target.value.toUpperCase() })}
                    className="w-7 h-7 rounded border border-slate-200 dark:border-slate-700 cursor-pointer bg-transparent"
                  />
                  <span>Custom UI text color</span>
                </label>

                {value.textColor !== 'default' && (
                  <button
                    type="button"
                    onClick={() => onChange({ textColor: 'default' })}
                    className="text-[11px] text-blue-600 dark:text-cyan-400 hover:underline"
                  >
                    Default
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

interface BackgroundPickerProps {
  appearance: AppearanceState;
  onChange: (patch: Partial<AppearanceState>) => void;
}

export function BackgroundPicker({ appearance, onChange }: BackgroundPickerProps) {
  const [open, setOpen] = useState(false);

  return (
    <div className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        title="Customize Japanese backdrop, color wheel, fonts, and neon"
        aria-label="Customize appearance"
        aria-expanded={open}
        className="h-9 px-3 text-slate-700 dark:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700/80 rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
      >
        <Palette className="w-4 h-4 cadence-neon-text shrink-0" />
        <span className="hidden xl:inline text-xs font-medium">Theme &amp; Backdrop</span>
        <span className="hidden sm:inline xl:hidden text-xs font-medium">Theme</span>
      </button>

      {open &&
        createPortal(
          <>
            <div
              className="fixed inset-0 z-[60] bg-slate-950/20"
              onClick={() => setOpen(false)}
            />
            <div
              role="dialog"
              aria-label="Appearance Studio"
              className="fixed top-16 right-4 sm:right-6 z-[70] w-80 max-w-[calc(100vw-2rem)] bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border border-slate-200 dark:border-slate-700 rounded-xl p-4 shadow-2xl max-h-[82vh] overflow-y-auto space-y-3"
            >
              <div className="flex items-center justify-between pb-2 border-b border-slate-200/70 dark:border-slate-800">
                <span className="text-xs font-semibold font-display text-slate-900 dark:text-slate-100 cadence-neon-text">
                  Appearance Studio
                </span>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close appearance studio"
                  className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              <AppearanceControlsPanel value={appearance} onChange={onChange} compact />
            </div>
          </>,
          document.body
        )}
    </div>
  );
}
