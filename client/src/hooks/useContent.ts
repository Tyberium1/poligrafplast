import React, { useEffect, useMemo, useState } from 'react';
import { copy } from '../i18n';
import type { Lang, SiteSettings } from '../types';

export type CopyShape = typeof copy.uk;

// Deep-merge DB overrides cleanly over default copy dictionary (so EVERY string on the site is CMS-editable)
function deepMerge<T>(base: T, override: unknown): T {
  if (override === undefined || override === null) return base;
  if (Array.isArray(base)) {
    if (!Array.isArray(override)) return base;
    return base.map((item, idx) =>
      override[idx] !== undefined ? deepMerge(item, override[idx]) : item
    ) as unknown as T;
  }
  if (typeof base === 'object' && base !== null && typeof override === 'object') {
    const out: Record<string, unknown> = { ...(base as Record<string, unknown>) };
    const ov = override as Record<string, unknown>;
    for (const key of Object.keys(out)) {
      if (ov[key] !== undefined && ov[key] !== '') {
        out[key] = deepMerge(out[key], ov[key]);
      }
    }
    return out as T;
  }
  return (typeof override === 'string' && override.length > 0 ? override : base) as T;
}

export function getMergedCopy(lang: Lang, settings: SiteSettings): CopyShape {
  const base = copy[lang] as CopyShape;
  const raw = lang === 'uk' ? settings.content_overrides_uk : settings.content_overrides_ru;
  if (!raw) return base;
  try {
    const parsed = JSON.parse(raw);
    return deepMerge(base, parsed);
  } catch {
    return base;
  }
}

export function useSiteCopy(lang: Lang, settings: SiteSettings): CopyShape {
  return useMemo(() => getMergedCopy(lang, settings), [lang, settings]);
}

// Smooth requestAnimationFrame counter for KPI numbers like "50 кг", "100%", "8+", "7 днів"
export function useAnimatedMetric(rawValue: string, start = true) {
  const match = String(rawValue).match(/^(\d+(?:[.,]\d+)?)(.*)$/);
  const targetNum = match ? Number(match[1].replace(',', '.')) : null;
  const suffix = match ? match[2] : '';

  const [display, setDisplay] = useState(rawValue);

  useEffect(() => {
    if (!start || targetNum === null || !Number.isFinite(targetNum)) {
      setDisplay(rawValue);
      return;
    }
    let raf = 0;
    const duration = 1150;
    const t0 = performance.now();

    const step = (now: number) => {
      const p = Math.min(1, (now - t0) / duration);
      // easeOutExpo
      const eased = p === 1 ? 1 : 1 - Math.pow(2, -10 * p);
      const val = Math.round(targetNum * eased);
      setDisplay(`${val}${suffix}`);
      if (p < 1) raf = requestAnimationFrame(step);
      else setDisplay(rawValue);
    };

    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [rawValue, targetNum, suffix, start]);

  return display;
}

// Mouse-position CSS custom properties for foil spotlight reflection cards
export function handleFoilCardMove(e: React.MouseEvent<HTMLElement>) {
  const rect = e.currentTarget.getBoundingClientRect();
  const x = ((e.clientX - rect.left) / rect.width) * 100;
  const y = ((e.clientY - rect.top) / rect.height) * 100;
  e.currentTarget.style.setProperty('--cx', `${x.toFixed(1)}%`);
  e.currentTarget.style.setProperty('--cy', `${y.toFixed(1)}%`);
}
