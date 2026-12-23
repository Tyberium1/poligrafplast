import React, { useState } from 'react';
import { Plus, X } from 'lucide-react';
import { tField } from '../i18n';
import { useSiteCopy } from '../hooks/useContent';
import type { FaqItem, Lang, SiteSettings } from '../types';

interface FaqProps {
  lang: Lang;
  settings: SiteSettings;
  faqs: FaqItem[];
}

export const FaqSection: React.FC<FaqProps> = ({ lang, settings, faqs }) => {
  const [openId, setOpenId] = useState<number | null>(faqs[0]?.id ?? null);
  const t = useSiteCopy(lang, settings).faq;

  return (
    <section id="faq" className="bg-[#F3F6F9] text-[#0D141C] py-20 lg:py-24">
      <div className="max-w-[1140px] mx-auto px-6 md:px-14">
        <h2 className="heading-display text-3xl sm:text-4xl uppercase mb-12">
          <span className="font-bold">{t.titleBold}</span>{' '}
          <span className="font-light text-[#2A3748]">{t.titleLight}</span>
        </h2>

        <div className="divide-y divide-[#D7DFE9] border-t border-b border-[#D7DFE9]">
          {faqs.map((faq) => {
            const isOpen = openId === faq.id;
            return (
              <div key={faq.id} className="py-5 sm:py-6">
                <button
                  type="button"
                  onClick={() => setOpenId(isOpen ? null : faq.id)}
                  className="w-full flex items-center justify-between gap-6 text-left group cursor-pointer"
                >
                  <span className="text-base sm:text-lg font-bold text-[#0D141C] group-hover:text-[#2A92A9] transition-colors">
                    {tField(faq, 'question', lang)}
                  </span>
                  <span
                    className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 transition-all duration-200 ${
                      isOpen
                        ? 'bg-[#00B8D9] text-[#0D141C]'
                        : 'border border-[#CBD5E1] text-[#0D141C] group-hover:border-[#00B8D9]'
                    }`}
                  >
                    {isOpen ? <X className="w-5 h-5" /> : <Plus className="w-5 h-5" />}
                  </span>
                </button>
                <div className={`pp-accordion-body ${isOpen ? 'is-open' : ''}`}>
                  <div>
                    <div className="pt-4 pr-14 text-sm sm:text-base text-[#475569] leading-relaxed">
                      {tField(faq, 'answer', lang)}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
