import { useEffect, useRef, useState } from 'react';
import type { AppTheme } from '../types/workspace';

interface LiveWallpaperProps {
  theme: AppTheme;
  backgroundColor: string;
  backdropTextColor?: string;
  wallpaperEnabled: boolean;
  rainEnabled: boolean;
  wallpaperOpacity: number;
}

interface JapaneseColumn {
  x: number;
  y: number;
  speed: number;
  fontSize: number;
  trailLen: number;
  alpha: number;
  chars: string[];
  tick: number;
}

interface BokehOrb {
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
  alpha: number;
}

// Authentic Japanese Hiragana, Katakana & Kanji characters
const JAPANESE_GLYPHS =
  'あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをんほほどわばけぴれてぞづわぜおつがもうょぴアイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワヲン日月火水木金土風雨雪光星夜夢空海山花東京静心時道';

const JAPANESE_BOKEH_SRC = `${import.meta.env.BASE_URL}assets/aistudio/image_af7d5031.png`;

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const cleaned = hex.replace('#', '').trim();
  const full =
    cleaned.length === 3
      ? cleaned
          .split('')
          .map((c) => c + c)
          .join('')
      : cleaned.length >= 6
        ? cleaned.slice(0, 6)
        : '38BDF8';
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) {
    return { r: 56, g: 189, b: 248 };
  }
  return { r, g, b };
}

function randomJapaneseChar(): string {
  return JAPANESE_GLYPHS[Math.floor(Math.random() * JAPANESE_GLYPHS.length)] || 'あ';
}

export function LiveWallpaper({
  theme,
  backgroundColor,
  backdropTextColor = '#38BDF8',
  wallpaperEnabled,
  rainEnabled,
  wallpaperOpacity,
}: LiveWallpaperProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [imageFailed, setImageFailed] = useState(false);
  const [parallax, setParallax] = useState({ x: 0, y: 0 });

  const resolvedBaseBg =
    backgroundColor && backgroundColor !== 'default'
      ? backgroundColor
      : theme === 'dark'
        ? '#050914'
        : '#EFF6FF';

  const resolvedJapaneseColor =
    backdropTextColor && backdropTextColor !== 'default' && backdropTextColor.startsWith('#')
      ? backdropTextColor
      : theme === 'dark'
        ? '#38BDF8'
        : '#0284C7';

  // Subtle pointer depth parallax
  useEffect(() => {
    if (!wallpaperEnabled) return;
    const handleMove = (e: PointerEvent) => {
      const nx = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * -10;
      const ny = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * -8;
      setParallax({ x: nx, y: ny });
    };
    window.addEventListener('pointermove', handleMove, { passive: true });
    return () => window.removeEventListener('pointermove', handleMove);
  }, [wallpaperEnabled]);

  // Live animated Japanese digital rain & bokeh orbs in the user's chosen text color
  useEffect(() => {
    if (!wallpaperEnabled || !rainEnabled) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) return;

    const { r, g, b } = hexToRgb(resolvedJapaneseColor);

    let animId = 0;
    let width = window.innerWidth;
    let height = window.innerHeight;
    let columns: JapaneseColumn[] = [];
    let orbs: BokehOrb[] = [];

    const initScene = () => {
      const colCount = Math.min(44, Math.max(18, Math.floor(width / 34)));
      columns = Array.from({ length: colCount }, (_, idx) => {
        const fontSize = idx % 3 === 0 ? 22 : idx % 2 === 0 ? 18 : 15;
        const trailLen = 10 + Math.floor(Math.random() * 12);
        return {
          x: (idx / colCount) * width + (Math.random() * 18 - 9),
          y: Math.random() * height,
          speed: 0.9 + Math.random() * 1.9,
          fontSize,
          trailLen,
          alpha: 0.35 + Math.random() * 0.5,
          chars: Array.from({ length: trailLen }, randomJapaneseChar),
          tick: 0,
        };
      });

      orbs = Array.from({ length: 18 }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        r: 14 + Math.random() * 34,
        vx: (Math.random() - 0.5) * 0.16,
        vy: -0.15 - Math.random() * 0.2,
        alpha: 0.04 + Math.random() * 0.09,
      }));
    };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      initScene();
    };

    resize();
    window.addEventListener('resize', resize);

    const step = () => {
      if (document.hidden) {
        animId = window.requestAnimationFrame(step);
        return;
      }

      ctx.clearRect(0, 0, width, height);

      // Soft out-of-focus bokeh circles tinted with the Japanese text color
      for (let i = 0; i < orbs.length; i += 1) {
        const orb = orbs[i];
        orb.x += orb.vx;
        orb.y += orb.vy;
        if (orb.y < -orb.r * 2) {
          orb.y = height + orb.r * 2;
          orb.x = Math.random() * width;
        }
        const grad = ctx.createRadialGradient(orb.x, orb.y, 0, orb.x, orb.y, orb.r);
        grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${orb.alpha})`);
        grad.addColorStop(0.7, `rgba(${r}, ${g}, ${b}, ${(orb.alpha * 0.45).toFixed(3)})`);
        grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(orb.x, orb.y, orb.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Vertical falling Japanese columns
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';

      for (let i = 0; i < columns.length; i += 1) {
        const col = columns[i];
        col.y += col.speed;
        col.tick += 1;

        if (col.tick % 9 === 0) {
          const mutateIdx = Math.floor(Math.random() * col.chars.length);
          col.chars[mutateIdx] = randomJapaneseChar();
        }

        const stepY = col.fontSize * 1.18;
        if (col.y - col.trailLen * stepY > height + 30) {
          col.y = -Math.random() * 140;
          col.x = Math.random() * width;
        }

        ctx.font = `600 ${col.fontSize}px "Noto Sans JP", "Hiragino Kaku Gothic ProN", sans-serif`;

        for (let j = 0; j < col.chars.length; j += 1) {
          const charY = col.y - j * stepY;
          if (charY < -col.fontSize || charY > height + col.fontSize) continue;

          const fade = 1 - j / col.chars.length;
          if (j === 0) {
            // Crisp bright lead Japanese glyph with soft glow
            ctx.shadowColor = `rgba(${r}, ${g}, ${b}, 0.85)`;
            ctx.shadowBlur = 12;
            ctx.fillStyle =
              theme === 'dark'
                ? `rgba(255, 255, 255, ${(0.88 * col.alpha).toFixed(2)})`
                : `rgba(${r}, ${g}, ${b}, ${(0.95 * col.alpha).toFixed(2)})`;
          } else {
            ctx.shadowBlur = j < 3 ? 6 : 0;
            ctx.shadowColor = `rgba(${r}, ${g}, ${b}, 0.55)`;
            ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${(fade * col.alpha * 0.82).toFixed(2)})`;
          }

          ctx.fillText(col.chars[j], col.x, charY);
        }
        ctx.shadowBlur = 0;
      }

      animId = window.requestAnimationFrame(step);
    };

    animId = window.requestAnimationFrame(step);
    return () => {
      window.cancelAnimationFrame(animId);
      window.removeEventListener('resize', resize);
    };
  }, [wallpaperEnabled, rainEnabled, resolvedJapaneseColor, theme]);

  const photoAlpha = Math.min(1, Math.max(0, wallpaperOpacity / 100));

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-0 overflow-hidden pointer-events-none transition-colors duration-300"
      style={{ backgroundColor: resolvedBaseBg }}
    >
      {wallpaperEnabled && (
        <div
          className="absolute inset-0 transition-opacity duration-300"
          style={{ opacity: photoAlpha }}
        >
          {/* Recolorable Japanese bokeh photo layer (watermark strip cropped off cleanly) */}
          <div
            className="absolute inset-[-3%] overflow-hidden"
            style={{
              isolation: 'isolate',
              transform: `translate3d(${parallax.x}px, ${parallax.y}px, 0)`,
              transition: 'transform 280ms cubic-bezier(0.16, 1, 0.3, 1)',
            }}
          >
            {!imageFailed ? (
              <img
                src={JAPANESE_BOKEH_SRC}
                alt="Japanese character digital rain bokeh backdrop"
                referrerPolicy="no-referrer"
                onError={() => setImageFailed(true)}
                className="w-full h-full object-cover object-top select-none"
                style={{
                  transform: 'scale(1.16) translateY(-3%)',
                  transformOrigin: 'top center',
                  clipPath: 'inset(0 0 11% 0)',
                  filter: 'grayscale(100%) contrast(132%) brightness(1.06)',
                }}
              />
            ) : (
              <div
                className="w-full h-full"
                style={{
                  background:
                    'radial-gradient(circle at 22% 40%, rgba(255,255,255,0.22), transparent 50%), linear-gradient(180deg, #020617 0%, #090d16 100%)',
                }}
              />
            )}

            {/* Dynamic colorization of the Japanese script & bokeh lights */}
            <div
              className="absolute inset-0 mix-blend-multiply transition-colors duration-300"
              style={{ backgroundColor: resolvedJapaneseColor }}
            />
          </div>

          {/* Theme readability scrim + optional Background Color Wheel blend */}
          <div
            className="absolute inset-0 transition-colors duration-300"
            style={{
              background:
                theme === 'dark'
                  ? 'linear-gradient(180deg, rgba(4, 8, 18, 0.32) 0%, rgba(4, 8, 18, 0.48) 100%)'
                  : 'linear-gradient(180deg, rgba(248, 250, 252, 0.62) 0%, rgba(241, 245, 249, 0.68) 100%)',
            }}
          />

          {backgroundColor && backgroundColor !== 'default' && (
            <div
              className="absolute inset-0 mix-blend-color opacity-40 transition-colors duration-300"
              style={{ backgroundColor }}
            />
          )}

          {/* Live animated Japanese character rain & bokeh canvas */}
          {rainEnabled && (
            <canvas
              ref={canvasRef}
              className="absolute inset-0 w-full h-full pointer-events-none"
            />
          )}
        </div>
      )}
    </div>
  );
}
