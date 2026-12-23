import React from 'react';
import { CheckCircle2, ArrowUpRight } from 'lucide-react';
import { BrandWatermark } from './BrandLogo';
import { copy } from '../i18n';
import type { Lang } from '../types';

interface AboutProps {
  lang: Lang;
  onOpenQuote: () => void;
}

export const AboutAndAdvantages: React.FC<AboutProps> = ({ lang, onOpenQuote }) => {
  const t = copy[lang].about;

  return (
    <section id="about" className="bg-white text-[#0D141C] py-20 lg:py-28">
      <div className="max-w-[1440px] mx-auto px-6 md:px-14 lg:px-20">
        {/* DNPA-Inspired Overlapping Dark Architectural Card + Factory Visual */}
        <div className="grid grid-cols-1 lg:grid-cols-12 items-center gap-0">
          <div className="lg:col-span-6 relative z-10 bg-[#0D141C] text-white p-8 sm:p-12 lg:p-14 overflow-hidden">
            <BrandWatermark
              dark
              className="absolute -right-12 -bottom-12 w-64 h-64 opacity-70"
            />
            <div className="relative z-10">
              <p className="text-xs font-bold tracking-[0.22em] text-[#3FDBFD] uppercase mb-4">
                {t.eyebrow}
              </p>
              <h2 className="heading-display text-3xl sm:text-4xl uppercase mb-6">
                <span className="font-bold">{t.cardTitleBold}</span>{' '}
                <span className="font-light text-white/85">{t.cardTitleLight}</span>
              </h2>
              <p className="text-white/80 leading-relaxed mb-4 text-sm sm:text-base">
                {t.cardText1}
              </p>
              <p className="text-white/70 leading-relaxed text-sm sm:text-base mb-8">
                {t.cardText2}
              </p>
              <button
                type="button"
                onClick={onOpenQuote}
                className="inline-flex items-center gap-2.5 px-6 py-3.5 border border-white/70 hover:border-[#00B8D9] hover:bg-[#00B8D9] hover:text-[#0D141C] text-xs font-bold uppercase tracking-[0.14em] transition-colors cursor-pointer"
              >
                <span>{copy[lang].hero.btnQuote}</span>
                <ArrowUpRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="lg:col-span-7 lg:-ml-12 relative">
            <div className="aspect-[16/10] bg-[#121B26] overflow-hidden border border-[#E5E9EF]">
              <img
                src="/images/factory-production.jpg"
                alt="PoligrafPlast modern flexographic facility and laboratory"
                className="w-full h-full object-cover hover:scale-[1.03] transition-transform duration-700"
              />
            </div>
            <div className="hidden sm:flex absolute bottom-0 right-0 bg-[#00B8D9] text-[#0D141C] px-6 py-4 font-bold text-xs uppercase tracking-[0.16em]">
              DNIPRO • FLEXO PRINTING • QC LAB
            </div>
          </div>
        </div>

        {/* 6 Core PoligrafPlast Advantages */}
        <div className="mt-20">
          <div className="flex items-center gap-4 mb-10">
            <span className="w-10 h-[2px] bg-[#2A92A9]" />
            <h3 className="text-xl sm:text-2xl font-bold uppercase tracking-wider text-[#0D141C]">
              {t.offerTitle}
            </h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 border-t border-l border-[#E4E9EF]">
            {t.advantages.map((adv, i) => (
              <div
                key={i}
                className="p-8 border-r border-b border-[#E4E9EF] hover:bg-[#F3F6F9] transition-colors group"
              >
                <div className="flex items-start gap-4">
                  <div className="w-10 h-10 rounded-full border border-[#2A92A9]/40 group-hover:border-[#00B8D9] group-hover:bg-[#00B8D9]/10 flex items-center justify-center shrink-0 transition-colors">
                    <CheckCircle2 className="w-5 h-5 text-[#2A92A9]" />
                  </div>
                  <div>
                    <h4 className="font-bold text-base text-[#0D141C] mb-2">{adv.title}</h4>
                    <p className="text-sm text-[#5B6674] leading-relaxed">{adv.desc}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Minimalist Editorial Quote Band (DNPA rhythm) */}
        <div className="mt-20 pt-14 border-t border-[#E4E9EF] max-w-4xl mx-auto text-center">
          <p className="text-xl sm:text-2xl font-light text-[#1B2635] leading-relaxed italic">
            {t.quoteText}
          </p>
          <p className="mt-4 text-xs font-bold uppercase tracking-[0.22em] text-[#2A92A9]">
            — {t.quoteAuthor}
          </p>
        </div>
      </div>
    </section>
  );
};
