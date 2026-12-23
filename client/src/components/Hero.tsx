import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Calculator, ArrowRight, ChevronDown, Sparkles } from 'lucide-react';
import { useSiteCopy, useAnimatedMetric } from '../hooks/useContent';
import type { KpiStat, Lang, SiteSettings } from '../types';

interface HeroProps {
  lang: Lang;
  settings: SiteSettings;
  onOpenQuote: () => void;
}

const KpiRingBadge: React.FC<{ stat: KpiStat; lang: Lang }> = ({ stat, lang }) => {
  const animatedVal = useAnimatedMetric(stat.value, true);
  return (
    <div className="flex items-center gap-4 group">
      <div className="relative w-16 h-16 md:w-20 md:h-20 shrink-0 flex items-center justify-center">
        <svg className="absolute inset-0 w-full h-full pp-kpi-ring" viewBox="0 0 80 80">
          <circle
            cx="40"
            cy="40"
            r="36"
            fill="none"
            stroke="rgba(255,255,255,0.12)"
            strokeWidth="1.25"
          />
          <circle
            cx="40"
            cy="40"
            r="36"
            fill="none"
            stroke="url(#kpiGrad)"
            strokeWidth="2.2"
            strokeDasharray="118 115"
            strokeLinecap="round"
          />
          <defs>
            <linearGradient id="kpiGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#3FDBFD" />
              <stop offset="100%" stopColor="#2A92A9" />
            </linearGradient>
          </defs>
        </svg>
        <span className="text-sm md:text-lg font-bold text-white tracking-tight font-mono text-center leading-tight px-2">
          {animatedVal}
        </span>
      </div>
      <span className="text-xs md:text-sm text-white/75 group-hover:text-white transition-colors leading-snug max-w-[148px]">
        {lang === 'uk' ? stat.label_uk : stat.label_ru}
      </span>
    </div>
  );
};

export const Hero: React.FC<HeroProps> = ({ lang, settings, onOpenQuote }) => {
  const t = useSiteCopy(lang, settings).hero;
  const heroRef = useRef<HTMLElement | null>(null);

  const phrases = useMemo<string[]>(() => {
    const raw = lang === 'uk' ? settings.hero_phrases_uk : settings.hero_phrases_ru;
    try {
      const parsed = JSON.parse(raw || '[]');
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    } catch {
      // fallback
    }
    return lang === 'uk'
      ? ['ГНУЧКУ УПАКОВКУ З ФЛЕКСОДРУКОМ', 'ФЛОУПАКИ ТА ДОЙ-ПАКИ', 'РУЛОННІ ПОЛІМЕРНІ ПЛІВКИ']
      : ['ГИБКУЮ УПАКОВКУ С ФЛЕКСОПЕЧАТЬЮ', 'ФЛОУПАКИ И ДОЙ-ПАКИ', 'РУЛОННЫЕ ПОЛИМЕРНЫЕ ПЛЁНКИ'];
  }, [lang, settings.hero_phrases_uk, settings.hero_phrases_ru]);

  const kpis = useMemo<KpiStat[]>(() => {
    try {
      const parsed = JSON.parse(settings.kpi_stats || '[]');
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    } catch {
      // fallback
    }
    return [
      { value: '50 кг', label_uk: 'Мінімальне замовлення', label_ru: 'Минимальный заказ' },
      { value: '100%', label_uk: 'Власна лабораторія', label_ru: 'Собственная лаборатория' },
      { value: '8+', label_uk: 'Кольорів флексодруку', label_ru: 'Цветов флексопечати' },
      { value: '7 днів', label_uk: 'Швидке виробництво', label_ru: 'Быстрое производство' },
    ];
  }, [settings.kpi_stats]);

  const [phraseIdx, setPhraseIdx] = useState(0);
  const [displayed, setDisplayed] = useState('');
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    setPhraseIdx(0);
    setDisplayed('');
    setDeleting(false);
  }, [lang, phrases]);

  useEffect(() => {
    const current = phrases[phraseIdx % phrases.length] || '';
    const speed = deleting ? 28 : 54;

    const timer = window.setTimeout(() => {
      if (!deleting) {
        if (displayed.length < current.length) {
          setDisplayed(current.slice(0, displayed.length + 1));
        } else {
          window.setTimeout(() => setDeleting(true), 2100);
        }
      } else {
        if (displayed.length > 0) {
          setDisplayed(current.slice(0, displayed.length - 1));
        } else {
          setDeleting(false);
          setPhraseIdx((i) => (i + 1) % phrases.length);
        }
      }
    }, speed);

    return () => window.clearTimeout(timer);
  }, [displayed, deleting, phraseIdx, phrases]);

  const handleMouseMove = (e: React.MouseEvent<HTMLElement>) => {
    const el = heroRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    el.style.setProperty('--mx', `${x.toFixed(1)}%`);
    el.style.setProperty('--my', `${y.toFixed(1)}%`);
  };

  return (
    <section
      id="hero"
      ref={heroRef}
      onMouseMove={handleMouseMove}
      className="pp-grain relative min-h-[96vh] pt-20 flex flex-col justify-between bg-[#080D13] overflow-hidden"
    >
      {/* Background Flexographic Press Visual with Luxury Depth */}
      <div className="absolute inset-0">
        <img
          src="/images/hero-flexo.jpg"
          alt="PoligrafPlast flexographic printing rolls"
          className="w-full h-full object-cover object-center opacity-55 scale-[1.03] transition-transform duration-1000"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#070B10] via-[#0A111A]/85 to-[#0A111A]/30" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#080D13] via-transparent to-[#080D13]/55" />
      </div>

      {/* Interactive Cursor Spotlight + Floating Ambient Cyan Orbs */}
      <div className="pp-hero-spotlight" />
      <div
        className="pp-hero-orb w-[440px] h-[440px] -top-24 right-[10%] bg-[#00B8D9]/20"
        aria-hidden="true"
      />
      <div
        className="pp-hero-orb w-[340px] h-[340px] bottom-20 left-[12%] bg-[#2A92A9]/15"
        style={{ animationDelay: '-6s' }}
        aria-hidden="true"
      />

      {/* Architectural Hairline Grid */}
      <div className="pointer-events-none absolute inset-0 pp-hero-grid" />
      <div className="pointer-events-none absolute inset-0 max-w-[1640px] mx-auto">
        <div className="hidden md:block absolute top-0 bottom-0 right-[228px] lg:right-[248px] w-px bg-gradient-to-b from-white/20 via-white/10 to-transparent" />
        <div className="hidden lg:block absolute top-0 bottom-0 left-12 w-px bg-gradient-to-b from-white/15 via-white/5 to-transparent" />
      </div>

      {/* Main Hero Copy */}
      <div className="relative z-10 max-w-[1440px] w-full mx-auto px-6 md:px-14 lg:px-20 pt-16 md:pt-24 pb-12">
        <div className="max-w-4xl">
          <div className="pp-hero-enter pp-hero-enter-1 inline-flex items-center gap-3 px-4 py-1.5 mb-7 bg-white/[0.04] border border-white/12 backdrop-blur-sm">
            <Sparkles className="w-3.5 h-3.5 text-[#3FDBFD]" />
            <span className="text-[11px] md:text-xs font-semibold uppercase tracking-[0.24em] text-[#9CECFF]">
              {lang === 'uk'
                ? settings.tagline_uk || 'ВИРОБНИК ГНУЧКОЇ УПАКОВКИ З ФЛЕКСОДРУКОМ'
                : settings.tagline_ru || 'ПРОИЗВОДИТЕЛЬ ГИБКОЙ УПАКОВКИ С ФЛЕКСОПЕЧАТЬЮ'}
            </span>
          </div>

          <p className="pp-hero-enter pp-hero-enter-2 text-lg md:text-2xl font-light text-white/75 mb-2">
            {t.prefix}
          </p>

          <h1 className="pp-hero-enter pp-hero-enter-3 heading-display text-3xl sm:text-5xl lg:text-[62px] font-bold uppercase min-h-[3.4em] sm:min-h-[2.3em]">
            <span className="pp-text-gradient">{displayed}</span>
            <span className="inline-block w-[3px] h-[0.88em] bg-[#3FDBFD] ml-2 align-middle cursor-blink shadow-[0_0_14px_#3FDBFD]" />
          </h1>

          {/* Glowing Architectural Hairline */}
          <div className="pp-hero-enter pp-hero-enter-4 w-full max-w-2xl h-px bg-gradient-to-r from-[#00B8D9]/70 via-white/20 to-transparent my-8" />

          <p className="pp-hero-enter pp-hero-enter-4 text-base md:text-lg text-white/75 font-light max-w-2xl leading-relaxed">
            {t.subtitle}
          </p>

          {/* Hero Dual CTA */}
          <div className="pp-hero-enter pp-hero-enter-5 flex flex-wrap items-center gap-4 mt-10">
            <a
              href="#calculator"
              className="pp-luxury-btn inline-flex items-center gap-3 px-8 py-4.5 font-bold text-xs md:text-sm uppercase tracking-[0.14em]"
            >
              <Calculator className="w-4 h-4" />
              <span>{t.btnCalc}</span>
              <ArrowRight className="w-4 h-4" />
            </a>
            <button
              type="button"
              onClick={onOpenQuote}
              className="pp-outline-cta inline-flex items-center gap-3 px-8 py-4.5 border border-white/45 bg-white/[0.03] backdrop-blur-xs text-white font-medium text-xs md:text-sm uppercase tracking-[0.14em] cursor-pointer"
            >
              <span>{t.btnQuote}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Bottom KPI Circular Animated-Count Badges */}
      <div className="relative z-10 border-t border-white/12 bg-[#080D13]/80 backdrop-blur-md">
        <div className="max-w-[1440px] mx-auto px-6 md:px-14 lg:px-20 py-8 flex flex-wrap items-center justify-between gap-8">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-8 lg:gap-12 flex-1">
            {kpis.map((stat, idx) => (
              <KpiRingBadge key={idx} stat={stat} lang={lang} />
            ))}
          </div>

          <a
            href="#about"
            className="hidden xl:flex flex-col items-center gap-1.5 text-[11px] uppercase tracking-[0.22em] text-white/45 hover:text-[#3FDBFD] transition-colors"
          >
            <span>{t.scrollHint}</span>
            <ChevronDown className="w-4 h-4 animate-bounce" />
          </a>
        </div>
      </div>
    </section>
  );
};
