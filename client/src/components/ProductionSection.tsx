import React, { useState, useMemo } from 'react';
import { Microscope, Factory, Users } from 'lucide-react';
import { useSiteCopy } from '../hooks/useContent';
import { useScrollReveal } from '../hooks/useScrollReveal';
import type { Lang, SiteSettings } from '../types';

interface ProductionProps {
  lang: Lang;
  settings: SiteSettings;
}

const DEFAULT_PILLARS = [
  {
    title_uk: 'Сучасне обладнання',
    title_ru: 'Современное оборудование',
    text_uk:
      'Парк друкарських машин провідних виробників, точне натягування полотна та стабільне суміщення кольорів.',
    text_ru:
      'Парк печатных машин ведущих производителей, точное натяжение полотна и стабильное совмещение цветов.',
  },
  {
    title_uk: 'Власна лабораторія',
    title_ru: 'Собственная лаборатория',
    text_uk:
      'Вхідний контроль сировини, тест на адгезію, розривне навантаження, міцність зварного шва та COF.',
    text_ru:
      'Входной контроль сырья, тест на адгезию, разрывную нагрузку, прочность сварного шва и COF.',
  },
  {
    title_uk: 'Команда професіоналів',
    title_ru: 'Команда профессионалов',
    text_uk:
      'Досвідчені технологи, дизайнери та оператори, які регулярно проходять профільні стажування.',
    text_ru:
      'Опытные технологи, дизайнеры и операторы, регулярно проходящие профильные стажировки.',
  },
];

const PILLAR_ICONS = [Factory, Microscope, Users];

export const ProductionSection: React.FC<ProductionProps> = ({ lang, settings }) => {
  const [activeStep, setActiveStep] = useState(0);
  const reveal = useScrollReveal();
  const t = useSiteCopy(lang, settings).production;

  const pillars = useMemo(() => {
    if (settings.production_pillars_json) {
      try {
        const parsed = JSON.parse(settings.production_pillars_json);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      } catch {
        // fallback
      }
    }
    return DEFAULT_PILLARS;
  }, [settings.production_pillars_json]);

  return (
    <section
      id="production"
      className="pp-grain bg-[#080D13] text-white py-24 lg:py-32 border-t border-white/10 overflow-hidden"
    >
      <div
        ref={reveal.ref}
        className={`relative z-10 max-w-[1440px] mx-auto px-6 md:px-14 lg:px-20 pp-reveal ${
          reveal.visible ? 'is-visible' : ''
        }`}
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-end mb-14">
          <div className="lg:col-span-7">
            <h2 className="heading-display text-3xl sm:text-4xl lg:text-[48px] uppercase">
              <span className="font-bold pp-text-gradient">{t.titleBold}</span>{' '}
              <span className="font-light text-white/75">{t.titleLight}</span>
            </h2>
          </div>
          <div className="lg:col-span-5">
            <p className="text-white/70 text-sm sm:text-base leading-relaxed">{t.subtitle}</p>
          </div>
        </div>

        {/* Glowing animated conveyor pulse rail */}
        <div className="pp-conveyor-rail mb-0" />

        {/* Interactive 5-Step Production Pipeline */}
        <div className="grid grid-cols-1 md:grid-cols-5 border border-white/12 bg-[#0D141C]/80">
          {t.steps.map((step, i) => {
            const active = activeStep === i;
            return (
              <button
                key={step.num}
                type="button"
                onClick={() => setActiveStep(i)}
                className={`text-left p-7 border-b md:border-b-0 md:border-r last:border-r-0 border-white/10 transition-all duration-300 cursor-pointer relative ${
                  active
                    ? 'bg-gradient-to-b from-[#162738] to-[#0E1824] shadow-[inset_0_2px_0_#3FDBFD]'
                    : 'hover:bg-white/[0.03]'
                }`}
              >
                <div
                  className={`font-mono text-3xl font-bold mb-4 transition-colors ${
                    active ? 'text-[#3FDBFD]' : 'text-white/20'
                  }`}
                >
                  {step.num}
                </div>
                <h3 className="font-bold text-base text-white mb-2.5">{step.title}</h3>
                <p className="text-xs text-white/65 leading-relaxed">{step.desc}</p>
              </button>
            );
          })}
        </div>

        {/* 3 PoligrafPlast Luxury Glass Pillars */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-10">
          {pillars.map((pillar: any, idx: number) => {
            const Icon = PILLAR_ICONS[idx % PILLAR_ICONS.length];
            return (
              <div key={idx} className="pp-luxury-glass p-8">
                <div className="w-12 h-12 rounded-full bg-[#00B8D9]/10 border border-[#00B8D9]/40 flex items-center justify-center text-[#3FDBFD] mb-6">
                  <Icon className="w-5 h-5" />
                </div>
                <h4 className="font-bold text-lg text-white mb-2.5">
                  {lang === 'uk' ? pillar.title_uk : pillar.title_ru}
                </h4>
                <p className="text-sm text-white/65 leading-relaxed">
                  {lang === 'uk' ? pillar.text_uk : pillar.text_ru}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
