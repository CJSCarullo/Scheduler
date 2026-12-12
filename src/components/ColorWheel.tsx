import { useCallback, useEffect, useMemo, useRef } from 'react';

interface ColorWheelProps {
  value: string;
  onChange: (hex: string) => void;
  size?: number;
  label?: string;
}

function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}

function hslToHex(h: number, s: number, l: number): string {
  const sNorm = clamp(s, 0, 100) / 100;
  const lNorm = clamp(l, 0, 100) / 100;
  const c = (1 - Math.abs(2 * lNorm - 1)) * sNorm;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = lNorm - c / 2;

  let r = 0;
  let g = 0;
  let b = 0;
  if (h >= 0 && h < 60) {
    r = c;
    g = x;
  } else if (h >= 60 && h < 120) {
    r = x;
    g = c;
  } else if (h >= 120 && h < 180) {
    g = c;
    b = x;
  } else if (h >= 180 && h < 240) {
    g = x;
    b = c;
  } else if (h >= 240 && h < 300) {
    r = x;
    b = c;
  } else {
    r = c;
    b = x;
  }

  const toHex = (v: number) =>
    Math.round((v + m) * 255)
      .toString(16)
      .padStart(2, '0');

  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
}

function hexToHsl(hex: string): { h: number; s: number; l: number } {
  const cleaned = hex.replace('#', '').trim();
  const full =
    cleaned.length === 3
      ? cleaned
          .split('')
          .map((c) => c + c)
          .join('')
      : cleaned.length >= 6
        ? cleaned.slice(0, 6)
        : '1E293B';

  const r = parseInt(full.slice(0, 2), 16) / 255;
  const g = parseInt(full.slice(2, 4), 16) / 255;
  const b = parseInt(full.slice(4, 6), 16) / 255;

  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) {
    return { h: 215, s: 55, l: 50 };
  }

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;

  if (max === min) {
    return { h: 0, s: 0, l: Math.round(l * 100) };
  }

  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  switch (max) {
    case r:
      h = (g - b) / d + (g < b ? 6 : 0);
      break;
    case g:
      h = (b - r) / d + 2;
      break;
    default:
      h = (r - g) / d + 4;
      break;
  }
  h /= 6;

  return {
    h: Math.round(h * 360),
    s: Math.round(s * 100),
    l: Math.round(l * 100),
  };
}

export function ColorWheel({ value, onChange, size = 148, label }: ColorWheelProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const draggingRef = useRef(false);

  const normalizedHex = value && value.startsWith('#') ? value : '#0F172A';
  const hsl = useMemo(() => hexToHsl(normalizedHex), [normalizedHex]);

  // Draw the HSL hue/saturation wheel whenever lightness changes
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const cx = size / 2;
    const cy = size / 2;
    const radius = size / 2 - 2;

    ctx.clearRect(0, 0, size, size);

    // Draw hue slices around the circle
    for (let angle = 0; angle < 360; angle += 1) {
      const startAngle = ((angle - 1) * Math.PI) / 180;
      const endAngle = ((angle + 1.5) * Math.PI) / 180;
      const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
      grad.addColorStop(0, `hsl(${angle}, 0%, ${clamp(hsl.l, 12, 92)}%)`);
      grad.addColorStop(1, `hsl(${angle}, 100%, ${clamp(hsl.l, 12, 92)}%)`);

      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, radius, startAngle, endAngle);
      ctx.closePath();
      ctx.fillStyle = grad;
      ctx.fill();
    }

    // Subtle crisp outer ring
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }, [size, hsl.l]);

  const pickColorFromPointer = useCallback(
    (clientX: number, clientY: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const radius = rect.width / 2 - 2;

      const dx = clientX - cx;
      const dy = clientY - cy;
      const dist = Math.min(radius, Math.hypot(dx, dy));
      let angleDeg = (Math.atan2(dy, dx) * 180) / Math.PI;
      if (angleDeg < 0) angleDeg += 360;

      const sat = Math.round((dist / radius) * 100);
      const nextLight = hsl.l < 8 ? 18 : hsl.l > 94 ? 85 : hsl.l;
      onChange(hslToHex(angleDeg, sat, nextLight));
    },
    [hsl.l, onChange]
  );

  // Indicator reticle position
  const radius = size / 2 - 2;
  const dist = (hsl.s / 100) * radius;
  const rad = (hsl.h * Math.PI) / 180;
  const indicatorX = size / 2 + Math.cos(rad) * dist;
  const indicatorY = size / 2 + Math.sin(rad) * dist;

  return (
    <div className="space-y-2.5">
      {label && (
        <div className="flex items-center justify-between text-xs">
          <span className="font-medium text-slate-700 dark:text-slate-200">{label}</span>
          <span className="font-mono tabular-nums text-[11px] text-slate-500 dark:text-slate-400">
            {normalizedHex}
          </span>
        </div>
      )}

      <div className="flex items-center gap-4">
        <div
          className="relative shrink-0 select-none touch-none"
          style={{ width: size, height: size }}
        >
          <canvas
            ref={canvasRef}
            style={{ width: size, height: size }}
            className="rounded-full cursor-crosshair block"
            onPointerDown={(e) => {
              draggingRef.current = true;
              e.currentTarget.setPointerCapture(e.pointerId);
              pickColorFromPointer(e.clientX, e.clientY);
            }}
            onPointerMove={(e) => {
              if (!draggingRef.current) return;
              pickColorFromPointer(e.clientX, e.clientY);
            }}
            onPointerUp={(e) => {
              draggingRef.current = false;
              if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                e.currentTarget.releasePointerCapture(e.pointerId);
              }
            }}
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute w-3.5 h-3.5 -ml-1.75 -mt-1.75 rounded-full border-2 border-white shadow-md"
            style={{
              left: `${indicatorX}px`,
              top: `${indicatorY}px`,
              backgroundColor: normalizedHex,
            }}
          />
        </div>

        <div className="flex-1 min-w-0 space-y-2.5">
          <div>
            <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 mb-1">
              <span>Brightness</span>
              <span className="font-mono tabular-nums">{hsl.l}%</span>
            </div>
            <input
              type="range"
              min={6}
              max={95}
              value={hsl.l}
              aria-label="Color brightness"
              onChange={(e) => {
                const nextL = Number(e.target.value);
                onChange(hslToHex(hsl.h, hsl.s, nextL));
              }}
              className="w-full accent-blue-600 cursor-pointer"
            />
          </div>

          <div className="flex items-center gap-2">
            <span
              className="w-7 h-7 rounded-md border border-slate-300 dark:border-slate-700 shrink-0"
              style={{ backgroundColor: normalizedHex }}
            />
            <input
              type="text"
              value={normalizedHex}
              maxLength={7}
              aria-label="Hex color code"
              onChange={(e) => {
                const val = e.target.value.trim();
                if (/^#[0-9a-fA-F]{6}$/.test(val) || /^#[0-9a-fA-F]{3}$/.test(val)) {
                  onChange(val.toUpperCase());
                }
              }}
              className="w-full px-2 py-1 text-xs font-mono uppercase bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-md text-slate-900 dark:text-slate-100"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
