import React from 'react';
import { CheckCircle2, ArrowUpRight } from 'lucide-react';
import { BrandWatermark } from './BrandLogo';
import { useSiteCopy, handleFoilCardMove } from '../hooks/useContent';
import { useScrollReveal } from '../hooks/useScrollReveal';
import type { Lang, SiteSettings } from '../types';

interface AboutProps {
  lang: Lang;
  settings: SiteSettings;
  onOpenQuote: () => void;
}

export const AboutAndAdvantages: React.FC<AboutProps> = ({ lang, settings, onOpenQuote }) => {
  const siteCopy = useSiteCopy(lang, settings);
  const t = siteCopy.about;
  const revealTop = useScrollReveal();
  const revealGrid = useScrollReveal();

  return (
    <section id="about" className="bg-white text-[#0D141C] py-24 lg:py-32 overflow-hidden">
      <div className="max-w-[1440px] mx-auto px-6 md:px-14 lg:px-20">
        {/* Luxury Overlapping Dark Architectural Card + Factory Visual */}
        <div
          ref={revealTop.ref}
          className={`grid grid-cols-1 lg:grid-cols-12 items-center gap-0 pp-reveal ${
            revealTop.visible ? 'is-visible' : ''
          }`}
        >
          <div className="lg:col-span-6 relative z-10 bg-[#0A111A] text-white p-8 sm:p-12 lg:p-16 overflow-hidden shadow-2xl shadow-slate-900/30 border border-white/10">
            <BrandWatermark
              dark
              className="absolute -right-12 -bottom-12 w-72 h-72 opacity-65"
            />
            <div className="relative z-10">
              <div className="inline-flex items-center gap-3 mb-5">
                <span className="w-8 h-[2px] bg-[#00B8D9]" />
                <p className="text-xs font-bold tracking-[0.24em] text-[#3FDBFD] uppercase">
                  {t.eyebrow}
                </p>
              </div>
              <h2 className="heading-display text-3xl sm:text-4xl lg:text-[42px] uppercase mb-7">
                <span className="font-bold">{t.cardTitleBold}</span>{' '}
                <span className="font-light text-white/80">{t.cardTitleLight}</span>
              </h2>
              <p className="text-white/80 leading-relaxed mb-4 text-sm sm:text-base">
                {t.cardText1}
              </p>
              <p className="text-white/65 leading-relaxed text-sm sm:text-base mb-9">
                {t.cardText2}
              </p>
              <button
                type="button"
                onClick={onOpenQuote}
                className="pp-outline-cta inline-flex items-center gap-2.5 px-7 py-4 border border-white/60 text-xs font-bold uppercase tracking-[0.16em] cursor-pointer"
              >
                <span>{siteCopy.hero.btnQuote}</span>
                <ArrowUpRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="lg:col-span-7 lg:-ml-14 relative group">
            <div className="aspect-[16/10] bg-[#0D141C] overflow-hidden shadow-2xl shadow-slate-900/20 border border-[#E5E9EF]">
              <img
                src="/images/factory-production.jpg"
                alt="PoligrafPlast modern flexographic facility and laboratory"
                className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-1000 ease-out"
              />
            </div>
            <div className="hidden sm:flex absolute bottom-0 right-0 bg-[#0D141C] text-[#3FDBFD] border-t border-l border-[#00B8D9]/40 px-7 py-4 font-mono font-bold text-xs uppercase tracking-[0.2em]">
              DNIPRO • FLEXO PRINTING • QC LAB
            </div>
          </div>
        </div>

        {/* 6 Core PoligrafPlast Advantages with Foil Spotlight */}
        <div
          ref={revealGrid.ref}
          className={`mt-24 pp-reveal ${revealGrid.visible ? 'is-visible' : ''}`}
        >
          <div className="flex items-center gap-4 mb-10">
            <span className="w-12 h-[2px] bg-gradient-to-r from-[#2A92A9] to-[#00B8D9]" />
            <h3 className="text-xl sm:text-2xl font-bold uppercase tracking-[0.12em] text-[#0D141C]">
              {t.offerTitle}
            </h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {t.advantages.map((adv, i) => (
              <div
                key={i}
                onMouseMove={handleFoilCardMove}
                className="pp-foil-card p-8 bg-[#FAFBFD] border border-[#E2E8F0] group"
              >
                <div className="flex items-start gap-4 relative z-10">
                  <div className="w-11 h-11 rounded-full border border-[#2A92A9]/35 group-hover:border-[#00B8D9] group-hover:bg-[#00B8D9] group-hover:text-[#0D141C] text-[#2A92A9] flex items-center justify-center shrink-0 transition-all duration-300">
                    <CheckCircle2 className="w-5 h-5" />
                  </div>
                  <div>
                    <span className="font-mono text-[10px] font-bold tracking-widest text-[#2A92A9]/70">
                      0{i + 1}
                    </span>
                    <h4 className="font-bold text-base text-[#0D141C] mb-2 mt-0.5">{adv.title}</h4>
                    <p className="text-sm text-[#5B6674] leading-relaxed">{adv.desc}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Editorial Luxury Quote Divider */}
        <div className="mt-24 pt-16 border-t border-[#E4E9EF] max-w-4xl mx-auto text-center">
          <p className="text-xl sm:text-2xl lg:text-[26px] font-light text-[#15202E] leading-relaxed italic">
            {t.quoteText}
          </p>
          <p className="mt-5 text-xs font-bold uppercase tracking-[0.26em] text-[#2A92A9]">
            — {t.quoteAuthor}
          </p>
        </div>
      </div>
    </section>
  );
};
