import React, { useState, useEffect, useMemo } from 'react';
import { Calculator, ArrowRight, ChevronDown } from 'lucide-react';
import { copy } from '../i18n';
import type { KpiStat, Lang, SiteSettings } from '../types';

interface HeroProps {
  lang: Lang;
  settings: SiteSettings;
  onOpenQuote: () => void;
}

export const Hero: React.FC<HeroProps> = ({ lang, settings, onOpenQuote }) => {
  const t = copy[lang].hero;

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
  }, [lang]);

  useEffect(() => {
    const current = phrases[phraseIdx % phrases.length] || '';
    const speed = deleting ? 32 : 58;

    const timer = window.setTimeout(() => {
      if (!deleting) {
        if (displayed.length < current.length) {
          setDisplayed(current.slice(0, displayed.length + 1));
        } else {
          window.setTimeout(() => setDeleting(true), 2000);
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

  return (
    <section
      id="hero"
      className="relative min-h-[92vh] pt-20 flex flex-col justify-between bg-[#0D141C] overflow-hidden"
    >
      {/* Background Flexographic Press Visual */}
      <div className="absolute inset-0">
        <img
          src="/images/hero-flexo.jpg"
          alt="PoligrafPlast flexographic printing rolls"
          className="w-full h-full object-cover object-center opacity-60 scale-[1.01]"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#0B1117] via-[#0B1117]/82 to-[#0B1117]/35" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0D141C] via-transparent to-[#0D141C]/50" />
      </div>

      {/* Architectural Hairline Grid Lines (DNPA inspired + SCSS Blueprint) */}
      <div className="pointer-events-none absolute inset-0 pp-hero-grid" />
      <div className="pointer-events-none absolute inset-0 max-w-[1600px] mx-auto">
        <div className="hidden md:block absolute top-0 bottom-0 right-[215px] lg:right-[235px] w-px bg-white/15" />
        <div className="hidden lg:block absolute top-0 bottom-0 left-12 w-px bg-white/10" />
      </div>

      {/* Main Hero Copy */}
      <div className="relative z-10 max-w-[1440px] w-full mx-auto px-6 md:px-14 lg:px-20 pt-16 md:pt-24 pb-12">
        <div className="max-w-4xl">
          <div className="inline-flex items-center gap-3 mb-6">
            <span className="w-10 h-[2px] bg-[#00B8D9]" />
            <span className="text-xs md:text-sm font-medium uppercase tracking-[0.22em] text-[#3FDBFD]">
              {lang === 'uk'
                ? settings.tagline_uk || 'ВИРОБНИК ГНУЧКОЇ УПАКОВКИ З ФЛЕКСОДРУКОМ'
                : settings.tagline_ru || 'ПРОИЗВОДИТЕЛЬ ГИБКОЙ УПАКОВКИ С ФЛЕКСОПЕЧАТЬЮ'}
            </span>
          </div>

          <p className="text-lg md:text-2xl font-light text-white/80 mb-2">{t.prefix}</p>

          <h1 className="heading-display text-3xl sm:text-5xl lg:text-[56px] font-bold uppercase text-white min-h-[3.5em] sm:min-h-[2.4em]">
            {displayed}
            <span className="inline-block w-[3px] h-[0.9em] bg-[#00B8D9] ml-1.5 align-middle cursor-blink" />
          </h1>

          {/* Architectural Horizontal Hairline */}
          <div className="w-full max-w-2xl h-px bg-white/20 my-7" />

          <p className="text-base md:text-lg text-white/75 font-light max-w-2xl leading-relaxed">
            {t.subtitle}
          </p>

          {/* Hero Dual CTA */}
          <div className="flex flex-wrap items-center gap-4 mt-9">
            <a
              href="#calculator"
              className="inline-flex items-center gap-3 px-7 py-4 bg-[#00B8D9] hover:bg-[#3FDBFD] text-[#0D141C] font-bold text-xs md:text-sm uppercase tracking-[0.12em] transition-all duration-200"
            >
              <Calculator className="w-4 h-4" />
              <span>{t.btnCalc}</span>
              <ArrowRight className="w-4 h-4" />
            </a>
            <button
              type="button"
              onClick={onOpenQuote}
              className="pp-outline-cta inline-flex items-center gap-3 px-7 py-4 border border-white/60 text-white font-medium text-xs md:text-sm uppercase tracking-[0.12em] cursor-pointer"
            >
              <span>{t.btnQuote}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Bottom KPI Circular Partial-Ring Badges (DNPA Signature Motif in Cyan) */}
      <div className="relative z-10 border-t border-white/15 bg-[#0D141C]/65 backdrop-blur-xs">
        <div className="max-w-[1440px] mx-auto px-6 md:px-14 lg:px-20 py-8 flex flex-wrap items-center justify-between gap-8">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-8 lg:gap-12 flex-1">
            {kpis.map((stat, idx) => (
              <div key={idx} className="flex items-center gap-4 group">
                <div className="relative w-16 h-16 md:w-20 md:h-20 shrink-0 flex items-center justify-center">
                  <svg className="absolute inset-0 w-full h-full -rotate-45" viewBox="0 0 80 80">
                    <circle
                      cx="40"
                      cy="40"
                      r="36"
                      fill="none"
                      stroke="rgba(255,255,255,0.16)"
                      strokeWidth="1.5"
                    />
                    <circle
                      cx="40"
                      cy="40"
                      r="36"
                      fill="none"
                      stroke="#00B8D9"
                      strokeWidth="2"
                      strokeDasharray="125 110"
                      className="transition-all duration-500 group-hover:stroke-[#3FDBFD]"
                    />
                  </svg>
                  <span className="text-lg md:text-2xl font-bold text-white tracking-tight">
                    {stat.value}
                  </span>
                </div>
                <span className="text-xs md:text-sm text-white/75 leading-snug max-w-[140px]">
                  {lang === 'uk' ? stat.label_uk : stat.label_ru}
                </span>
              </div>
            ))}
          </div>

          <a
            href="#about"
            className="hidden xl:flex flex-col items-center gap-1.5 text-[11px] uppercase tracking-[0.2em] text-white/50 hover:text-[#3FDBFD] transition-colors"
          >
            <span>{t.scrollHint}</span>
            <ChevronDown className="w-4 h-4 animate-bounce" />
          </a>
        </div>
      </div>
    </section>
  );
};
