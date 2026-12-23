import React, { useState } from 'react';
import { Microscope, Factory, Users } from 'lucide-react';
import { copy } from '../i18n';
import type { Lang } from '../types';

interface ProductionProps {
  lang: Lang;
}

export const ProductionSection: React.FC<ProductionProps> = ({ lang }) => {
  const [activeStep, setActiveStep] = useState(0);
  const t = copy[lang].production;

  const pillars = [
    {
      icon: Factory,
      title: lang === 'uk' ? 'Сучасне обладнання' : 'Современное оборудование',
      text:
        lang === 'uk'
          ? 'Парк друкарських машин провідних виробників, точне натягування полотна та стабільне суміщення кольорів.'
          : 'Парк печатных машин ведущих производителей, точное натяжение полотна и стабильное совмещение цветов.',
    },
    {
      icon: Microscope,
      title: lang === 'uk' ? 'Власна лабораторія' : 'Собственная лаборатория',
      text:
        lang === 'uk'
          ? 'Вхідний контроль сировини, тест на адгезію, розривне навантаження, міцність зварного шва та COF.'
          : 'Входной контроль сырья, тест на адгезию, разрывную нагрузку, прочность сварного шва и COF.',
    },
    {
      icon: Users,
      title: lang === 'uk' ? 'Команда професіоналів' : 'Команда профессионалов',
      text:
        lang === 'uk'
          ? 'Досвідчені технологи, дизайнери та оператори, які регулярно проходять профільні стажування.'
          : 'Опытные технологи, дизайнеры и операторы, регулярно проходящие профильные стажировки.',
    },
  ];

  return (
    <section id="production" className="bg-[#0D141C] text-white py-20 lg:py-28 border-t border-white/10">
      <div className="max-w-[1440px] mx-auto px-6 md:px-14 lg:px-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-end mb-14">
          <div className="lg:col-span-7">
            <h2 className="heading-display text-3xl sm:text-4xl lg:text-[44px] uppercase">
              <span className="font-bold">{t.titleBold}</span>{' '}
              <span className="font-light text-white/75">{t.titleLight}</span>
            </h2>
          </div>
          <div className="lg:col-span-5">
            <p className="text-white/70 text-sm sm:text-base leading-relaxed">{t.subtitle}</p>
          </div>
        </div>

        {/* Interactive 5-Step Production Pipeline */}
        <div className="grid grid-cols-1 md:grid-cols-5 border border-white/15">
          {t.steps.map((step, i) => {
            const active = activeStep === i;
            return (
              <button
                key={step.num}
                type="button"
                onClick={() => setActiveStep(i)}
                className={`text-left p-6 border-b md:border-b-0 md:border-r last:border-r-0 border-white/15 transition-all cursor-pointer ${
                  active ? 'bg-[#162331] border-t-2 border-t-[#00B8D9]' : 'hover:bg-white/[0.03]'
                }`}
              >
                <div
                  className={`font-mono text-2xl font-bold mb-3 ${
                    active ? 'text-[#3FDBFD]' : 'text-white/30'
                  }`}
                >
                  {step.num}
                </div>
                <h3 className="font-bold text-base text-white mb-2">{step.title}</h3>
                <p className="text-xs text-white/65 leading-relaxed">{step.desc}</p>
              </button>
            );
          })}
        </div>

        {/* 3 PoligrafPlast Core Pillars */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-10">
          {pillars.map((pillar, idx) => {
            const Icon = pillar.icon;
            return (
              <div
                key={idx}
                className="p-7 bg-[#121C27] border border-white/10 hover:border-[#2A92A9] transition-colors"
              >
                <div className="w-12 h-12 rounded-full border border-[#00B8D9]/40 flex items-center justify-center text-[#3FDBFD] mb-5">
                  <Icon className="w-5 h-5" />
                </div>
                <h4 className="font-bold text-lg text-white mb-2">{pillar.title}</h4>
                <p className="text-sm text-white/65 leading-relaxed">{pillar.text}</p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
