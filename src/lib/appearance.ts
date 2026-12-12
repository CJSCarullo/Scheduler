import type { AppTheme, FontPreset } from '../types/workspace';

export interface FontPresetMeta {
  id: FontPreset;
  label: string;
  sample: string;
  displayStack: string;
  sansStack: string;
  monoStack: string;
}

export const FONT_PRESETS: FontPresetMeta[] = [
  {
    id: 'jakarta',
    label: 'Modern Sans (Plus Jakarta)',
    sample: 'Clean & balanced',
    displayStack: "'Plus Jakarta Sans', system-ui, -apple-system, sans-serif",
    sansStack: "'DM Sans', system-ui, -apple-system, sans-serif",
    monoStack: "'JetBrains Mono', ui-monospace, monospace",
  },
  {
    id: 'outfit',
    label: 'Geometric (Outfit)',
    sample: 'Smooth & rounded',
    displayStack: "'Outfit', system-ui, -apple-system, sans-serif",
    sansStack: "'Outfit', system-ui, -apple-system, sans-serif",
    monoStack: "'JetBrains Mono', ui-monospace, monospace",
  },
  {
    id: 'bricolage',
    label: 'Expressive (Bricolage)',
    sample: 'Editorial punch',
    displayStack: "'Bricolage Grotesque', system-ui, -apple-system, sans-serif",
    sansStack: "'DM Sans', system-ui, -apple-system, sans-serif",
    monoStack: "'JetBrains Mono', ui-monospace, monospace",
  },
  {
    id: 'manrope',
    label: 'Studio Crisp (Manrope)',
    sample: 'Sharp & minimal',
    displayStack: "'Manrope', system-ui, -apple-system, sans-serif",
    sansStack: "'Manrope', system-ui, -apple-system, sans-serif",
    monoStack: "'JetBrains Mono', ui-monospace, monospace",
  },
  {
    id: 'serif',
    label: 'Editorial Serif (Playfair)',
    sample: 'Classic literary',
    displayStack: "'Playfair Display', Georgia, serif",
    sansStack: "'Source Serif 4', Georgia, serif",
    monoStack: "'JetBrains Mono', ui-monospace, monospace",
  },
  {
    id: 'orbitron',
    label: 'Neon Cyber (Orbitron)',
    sample: 'Futuristic Tokyo',
    displayStack: "'Orbitron', system-ui, sans-serif",
    sansStack: "'DM Sans', system-ui, sans-serif",
    monoStack: "'Space Mono', ui-monospace, monospace",
  },
  {
    id: 'jp',
    label: 'Japanese Sans (Noto JP)',
    sample: '日本語・モダン',
    displayStack: "'Noto Sans JP', 'Plus Jakarta Sans', system-ui, sans-serif",
    sansStack: "'Noto Sans JP', 'DM Sans', system-ui, sans-serif",
    monoStack: "'JetBrains Mono', 'Noto Sans JP', ui-monospace, monospace",
  },
  {
    id: 'mono',
    label: 'Developer Mono (JetBrains)',
    sample: 'Precision code',
    displayStack: "'JetBrains Mono', ui-monospace, monospace",
    sansStack: "'JetBrains Mono', ui-monospace, monospace",
    monoStack: "'JetBrains Mono', ui-monospace, monospace",
  },
];

export const NEON_COLOR_SWATCHES: { label: string; hex: string }[] = [
  { label: 'Default', hex: 'default' },
  { label: 'Electric Cyan', hex: '#00F5FF' },
  { label: 'Tokyo Pink', hex: '#FF2A85' },
  { label: 'Laser Violet', hex: '#C084FC' },
  { label: 'Acid Lime', hex: '#39FF14' },
  { label: 'Neon Amber', hex: '#FFB800' },
  { label: 'Ice White', hex: '#F8FAFC' },
  { label: 'Deep Ink', hex: '#0F172A' },
];

export const JAPANESE_BACKDROP_SWATCHES: { label: string; hex: string }[] = [
  { label: 'Ice Blue', hex: '#38BDF8' },
  { label: 'Cyber Cyan', hex: '#00F5FF' },
  { label: 'Sakura Pink', hex: '#FF2A85' },
  { label: 'Matcha Neon', hex: '#39FF14' },
  { label: 'Gold Amber', hex: '#FFB800' },
  { label: 'Violet Glow', hex: '#C084FC' },
  { label: 'Crimson', hex: '#FF3B5C' },
  { label: 'Pure White', hex: '#F8FAFC' },
];

export function applyAppearanceToDocument(options: {
  theme: AppTheme;
  fontPreset?: FontPreset;
  textColor?: string;
  neonEnabled?: boolean;
  surfaceOpacity?: number;
}): void {
  const root = document.documentElement;
  if (options.theme === 'dark') {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }

  const fontMeta =
    FONT_PRESETS.find((f) => f.id === options.fontPreset) || FONT_PRESETS[0];
  root.style.setProperty('--font-display', fontMeta.displayStack);
  root.style.setProperty('--font-sans', fontMeta.sansStack);
  root.style.setProperty('--font-mono', fontMeta.monoStack);

  const surfacePct = Math.min(100, Math.max(20, options.surfaceOpacity ?? 76));
  const surfaceAlpha = (surfacePct / 100).toFixed(2);
  const subtleAlpha = Math.max(0.16, (surfacePct / 100) * 0.78).toFixed(2);
  root.style.setProperty('--cadence-surface-alpha', surfaceAlpha);
  root.style.setProperty('--cadence-surface-subtle-alpha', subtleAlpha);

  const rawText = options.textColor && options.textColor !== 'default' ? options.textColor : '';
  if (rawText) {
    root.style.setProperty('--cadence-text-color', rawText);
    root.style.setProperty('--cadence-accent', rawText);
    if (options.neonEnabled) {
      root.style.setProperty(
        '--cadence-neon-glow',
        `0 0 8px ${rawText}cc, 0 0 20px ${rawText}66`
      );
    } else {
      root.style.setProperty('--cadence-neon-glow', 'none');
    }
  } else {
    root.style.removeProperty('--cadence-text-color');
    root.style.setProperty('--cadence-accent', '#2563EB');
    if (options.neonEnabled) {
      const fallbackNeon = options.theme === 'dark' ? '#38BDF8' : '#2563EB';
      root.style.setProperty(
        '--cadence-neon-glow',
        `0 0 8px ${fallbackNeon}aa, 0 0 18px ${fallbackNeon}55`
      );
    } else {
      root.style.setProperty('--cadence-neon-glow', 'none');
    }
  }
}
