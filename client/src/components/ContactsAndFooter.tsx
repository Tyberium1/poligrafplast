import React from 'react';
import { Mail, Phone, MapPin, Clock, ArrowUp, Calculator, Shield } from 'lucide-react';
import { BrandLogo, BrandWatermark } from './BrandLogo';
import { copy } from '../i18n';
import type { Lang, SiteSettings } from '../types';

interface ContactsFooterProps {
  lang: Lang;
  settings: SiteSettings;
  onOpenAdmin: () => void;
}

export const ContactsAndFooter: React.FC<ContactsFooterProps> = ({
  lang,
  settings,
  onOpenAdmin,
}) => {
  const tc = copy[lang].contacts;
  const tf = copy[lang].footer;
  const nav = copy[lang].nav;

  const phone = settings.phone || '+38 068 397-74-82';
  const email = settings.email || 'poligrafof@gmail.com';
  const address =
    lang === 'uk'
      ? settings.address_uk || 'вул. Набережна Заводська 82, м. Дніпро, 49000, Україна'
      : settings.address_ru || 'ул. Набережная Заводская 82, г. Днепр, 49000, Украина';
  const hours =
    lang === 'uk'
      ? settings.work_hours_uk || 'Пн–Пт: 08:30 – 17:30'
      : settings.work_hours_ru || 'Пн–Пт: 08:30 – 17:30';

  const scrollToTop = () => window.scrollTo({ top: 0, behavior: 'smooth' });

  return (
    <>
      {/* DNPA-Inspired Staggered White Contact Cards with Subtle P Watermarks */}
      <section id="contacts" className="bg-[#F3F6F9] text-[#0D141C] pt-10 pb-24">
        <div className="max-w-[1440px] mx-auto px-6 md:px-14 lg:px-20">
          <h2 className="heading-display text-3xl sm:text-4xl uppercase mb-12">
            <span className="font-light text-[#2A3748]">{tc.titleLight}</span>{' '}
            <span className="font-bold">{tc.titleBold}</span>
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {/* Email Card */}
            <a
              href={`mailto:${email}`}
              className="relative bg-white p-8 border border-[#E2E8F0] hover:border-[#00B8D9] transition-colors overflow-hidden group flex items-center gap-5"
            >
              <BrandWatermark dark={false} className="absolute -right-8 -top-8 w-36 h-36" />
              <div className="w-14 h-14 rounded-full border border-[#00B8D9]/40 group-hover:bg-[#00B8D9] group-hover:text-white flex items-center justify-center text-[#2A92A9] shrink-0 transition-colors">
                <Mail className="w-5 h-5" />
              </div>
              <div className="relative z-10">
                <div className="text-xs text-[#64748B] mb-1">{tc.emailLabel}</div>
                <div className="text-base sm:text-lg font-bold text-[#0D141C] break-all">
                  {email}
                </div>
              </div>
            </a>

            {/* Phone Card */}
            <a
              href={`tel:${phone.replace(/[^+\d]/g, '')}`}
              className="relative bg-white p-8 border border-[#E2E8F0] hover:border-[#00B8D9] transition-colors overflow-hidden group flex items-center gap-5 lg:translate-y-4"
            >
              <BrandWatermark dark={false} className="absolute -right-8 -top-8 w-36 h-36" />
              <div className="w-14 h-14 rounded-full border border-[#00B8D9]/40 group-hover:bg-[#00B8D9] group-hover:text-white flex items-center justify-center text-[#2A92A9] shrink-0 transition-colors">
                <Phone className="w-5 h-5" />
              </div>
              <div className="relative z-10">
                <div className="text-xs text-[#64748B] mb-1">{tc.phoneLabel}</div>
                <div className="text-base sm:text-lg font-bold text-[#0D141C] font-mono">
                  {phone}
                </div>
              </div>
            </a>

            {/* Address Card */}
            <a
              href={`https://maps.google.com/?q=${encodeURIComponent(address)}`}
              target="_blank"
              rel="noreferrer"
              className="relative bg-white p-8 border border-[#E2E8F0] hover:border-[#00B8D9] transition-colors overflow-hidden group flex items-center gap-5"
            >
              <BrandWatermark dark={false} className="absolute -right-8 -top-8 w-36 h-36" />
              <div className="w-14 h-14 rounded-full border border-[#00B8D9]/40 group-hover:bg-[#00B8D9] group-hover:text-white flex items-center justify-center text-[#2A92A9] shrink-0 transition-colors">
                <MapPin className="w-5 h-5" />
              </div>
              <div className="relative z-10">
                <div className="text-xs text-[#64748B] mb-1">{tc.addressLabel}</div>
                <div className="text-sm sm:text-base font-bold text-[#0D141C] leading-snug">
                  {address}
                </div>
              </div>
            </a>

            {/* Working Hours */}
            <div className="relative bg-white p-8 border border-[#E2E8F0] overflow-hidden flex items-center gap-5">
              <BrandWatermark dark={false} className="absolute -right-8 -top-8 w-36 h-36" />
              <div className="w-14 h-14 rounded-full border border-[#00B8D9]/40 flex items-center justify-center text-[#2A92A9] shrink-0">
                <Clock className="w-5 h-5" />
              </div>
              <div className="relative z-10">
                <div className="text-xs text-[#64748B] mb-1">{tc.hoursLabel}</div>
                <div className="text-base font-bold text-[#0D141C]">{hours}</div>
              </div>
            </div>

            {/* Quick Calculator Promo Card */}
            <a
              href="#calculator"
              className="md:col-span-2 relative bg-[#0D141C] text-white p-8 border border-[#0D141C] hover:border-[#00B8D9] transition-colors overflow-hidden flex flex-wrap items-center justify-between gap-4 lg:translate-y-4"
            >
              <BrandWatermark dark className="absolute -right-6 -bottom-10 w-44 h-44" />
              <div className="relative z-10 flex items-center gap-4">
                <div className="w-14 h-14 rounded-full bg-[#00B8D9]/15 border border-[#00B8D9] flex items-center justify-center text-[#3FDBFD] shrink-0">
                  <Calculator className="w-6 h-6" />
                </div>
                <div>
                  <div className="text-lg font-bold">{tc.calcCardTitle}</div>
                  <div className="text-xs text-white/65 mt-0.5 font-mono">
                    P = (L × Δ × b × ρ) / 1 000 000 • BOPP / LDPE / HDPE / PA / PET
                  </div>
                </div>
              </div>
              <span className="relative z-10 px-5 py-3 bg-[#00B8D9] text-[#0D141C] text-xs font-bold uppercase tracking-wider">
                {tc.calcCardBtn}
              </span>
            </a>
          </div>
        </div>
      </section>

      {/* Architectural Dark Footer (DNPA layout + PoligrafPlast Brand Identity) */}
      <footer className="bg-[#0D141C] text-white border-t border-white/10 no-print">
        <div className="max-w-[1440px] mx-auto px-6 md:px-14 lg:px-20 py-14">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-10 items-start">
            {/* Brand */}
            <div className="md:col-span-5">
              <BrandLogo
                size="md"
                subtitle={
                  lang === 'uk'
                    ? 'ВИРОБНИК ГНУЧКОЇ УПАКОВКИ З ФЛЕКСОДРУКОМ'
                    : 'ПРОИЗВОДИТЕЛЬ ГИБКОЙ УПАКОВКИ С ФЛЕКСОПЕЧАТЬЮ'
                }
              />
              <p className="mt-6 text-xs text-white/50 max-w-sm leading-relaxed">
                © {new Date().getFullYear()} POLIGRAFPLAST. {tf.rights}
              </p>
            </div>

            {/* Contacts */}
            <div className="md:col-span-4 space-y-2.5 text-sm">
              <div className="w-16 h-[2px] bg-[#2A92A9] mb-4" />
              <div className="text-xs font-bold uppercase tracking-[0.2em] text-white/80 mb-3">
                {tf.contactsTitle}
              </div>
              <a
                href={`mailto:${email}`}
                className="block text-white/75 hover:text-[#3FDBFD] transition-colors"
              >
                {email}
              </a>
              <a
                href={`tel:${phone.replace(/[^+\d]/g, '')}`}
                className="block font-mono text-white/90 hover:text-[#3FDBFD] transition-colors"
              >
                {phone}
              </a>
              <p className="text-white/60 text-xs leading-relaxed pt-1">{address}</p>
              <p className="text-white/50 text-xs">{hours}</p>
            </div>

            {/* Links + Vertical Scroll-to-Top Button (DNPA Signature) */}
            <div className="md:col-span-3 flex justify-between items-start gap-6">
              <div className="space-y-2 text-sm">
                <div className="text-xs font-bold uppercase tracking-[0.2em] text-white/80 mb-3">
                  {tf.linksTitle}
                </div>
                <a href="#catalog" className="block text-white/70 hover:text-[#3FDBFD]">
                  {nav.products}
                </a>
                <a href="#calculator" className="block text-[#3FDBFD] hover:text-white">
                  {nav.calculator}
                </a>
                <a href="#production" className="block text-white/70 hover:text-[#3FDBFD]">
                  {nav.production}
                </a>
                <a href="#about" className="block text-white/70 hover:text-[#3FDBFD]">
                  {nav.about}
                </a>
                <a href="#faq" className="block text-white/70 hover:text-[#3FDBFD]">
                  {nav.faq}
                </a>
                <button
                  type="button"
                  onClick={onOpenAdmin}
                  className="inline-flex items-center gap-1.5 pt-2 text-xs text-white/55 hover:text-[#3FDBFD] cursor-pointer"
                >
                  <Shield className="w-3.5 h-3.5" />
                  <span>Admin Panel</span>
                </button>
              </div>

              {/* Vertical "нагору" + Circular Cyan Button */}
              <button
                type="button"
                onClick={scrollToTop}
                className="flex flex-col items-center gap-3 group cursor-pointer"
                aria-label="Scroll to top"
              >
                <span className="text-[11px] uppercase tracking-[0.2em] text-white/55 group-hover:text-[#3FDBFD] [writing-mode:vertical-rl] rotate-180">
                  {tf.scrollTop}
                </span>
                <span className="w-11 h-11 rounded-full bg-[#00B8D9] group-hover:bg-[#3FDBFD] text-[#0D141C] flex items-center justify-center transition-colors">
                  <ArrowUp className="w-5 h-5" />
                </span>
              </button>
            </div>
          </div>
        </div>
      </footer>
    </>
  );
};
