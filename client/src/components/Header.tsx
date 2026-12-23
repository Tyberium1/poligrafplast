import React, { useState, useEffect } from 'react';
import { Menu, X, Phone, Shield, Calculator } from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { copy } from '../i18n';
import { useEscapeKey } from '../hooks/useScrollReveal';
import type { Lang, SiteSettings } from '../types';

interface HeaderProps {
  lang: Lang;
  setLang: (l: Lang) => void;
  settings: SiteSettings;
  onOpenQuote: () => void;
  onOpenAdmin: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  lang,
  setLang,
  settings,
  onOpenQuote,
  onOpenAdmin,
}) => {
  const [scrolled, setScrolled] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  useEscapeKey(drawerOpen, () => setDrawerOpen(false));
  const t = copy[lang].nav;
  const phone = settings.phone || '+38 068 397-74-82';
  const phoneHref = `tel:${phone.replace(/[^+\d]/g, '')}`;

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const navItems = [
    { href: '#catalog', label: t.products },
    { href: '#calculator', label: t.calculator, highlight: true },
    { href: '#production', label: t.production },
    { href: '#about', label: t.about },
    { href: '#faq', label: t.faq },
    { href: '#contacts', label: t.contacts },
  ];

  return (
    <>
      <header
        className={`fixed top-0 left-0 right-0 z-50 h-20 transition-all duration-300 border-b border-white/15 no-print ${
          scrolled ? 'bg-[#0D141C]/95 backdrop-blur-md shadow-lg shadow-black/30' : 'bg-[#0D141C]/75 backdrop-blur-sm'
        }`}
      >
        <div className="h-full max-w-[1600px] mx-auto flex items-center justify-between pl-5 md:pl-8 pr-0">
          {/* Logo */}
          <a href="#hero" className="shrink-0" aria-label="PoligrafPlast Home">
            <BrandLogo size="sm" />
          </a>

          {/* Desktop Navigation */}
          <nav className="hidden xl:flex items-center gap-7 ml-8">
            {navItems.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className={`text-[13px] font-medium tracking-wide transition-colors flex items-center gap-1.5 ${
                  item.highlight
                    ? 'text-[#3FDBFD] hover:text-white'
                    : 'text-white/85 hover:text-[#3FDBFD]'
                }`}
              >
                {item.highlight && <Calculator className="w-3.5 h-3.5" />}
                {item.label}
              </a>
            ))}
          </nav>

          {/* Right Controls + Flush Architectural CTA Block */}
          <div className="flex items-center h-full ml-auto">
            {/* Language Switcher */}
            <div className="hidden sm:flex items-center gap-1 mr-4 lg:mr-6 text-xs font-bold tracking-wider">
              <button
                type="button"
                onClick={() => setLang('uk')}
                className={`px-2 py-1 transition-colors cursor-pointer ${
                  lang === 'uk' ? 'text-[#3FDBFD] border-b-2 border-[#00B8D9]' : 'text-white/55 hover:text-white'
                }`}
              >
                UA
              </button>
              <span className="text-white/25">/</span>
              <button
                type="button"
                onClick={() => setLang('ru')}
                className={`px-2 py-1 transition-colors cursor-pointer ${
                  lang === 'ru' ? 'text-[#3FDBFD] border-b-2 border-[#00B8D9]' : 'text-white/55 hover:text-white'
                }`}
              >
                RU
              </button>
            </div>

            {/* Phone */}
            <a
              href={phoneHref}
              className="hidden md:flex items-center gap-2 text-sm font-medium text-white hover:text-[#3FDBFD] transition-colors mr-5"
            >
              <Phone className="w-3.5 h-3.5 text-[#00B8D9]" />
              <span>{phone}</span>
            </a>

            {/* Admin Portal Button */}
            <button
              type="button"
              onClick={onOpenAdmin}
              title="Admin Panel"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 mr-4 border border-white/20 text-[11px] uppercase tracking-wider text-white/80 hover:border-[#00B8D9] hover:text-[#3FDBFD] transition-colors cursor-pointer"
            >
              <Shield className="w-3.5 h-3.5" />
              <span>{t.admin}</span>
            </button>

            {/* Flush Top-Right Architectural White CTA (DNPA signature -> PoligrafPlast Cyan Sweep) */}
            <button
              type="button"
              onClick={onOpenQuote}
              className="pp-header-cta hidden md:flex items-center justify-center h-full px-7 lg:px-9 bg-white text-[#0D141C] text-xs font-bold tracking-[0.14em] uppercase border-l border-white/15 cursor-pointer shrink-0"
            >
              {t.cta}
            </button>

            {/* Mobile / Tablet Hamburger */}
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open menu"
              className="xl:hidden flex items-center justify-center w-16 h-full border-l border-white/15 text-[#3FDBFD] hover:bg-white/5 transition-colors cursor-pointer"
            >
              <Menu className="w-6 h-6" />
            </button>
          </div>
        </div>
      </header>

      {/* Slide-out Architectural Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-[60] flex justify-end no-print">
          <div
            className="absolute inset-0 bg-black/70 backdrop-blur-xs"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="relative w-full max-w-sm bg-[#0D141C] border-l border-white/15 h-full flex flex-col justify-between p-8 overflow-y-auto">
            <div>
              <div className="flex items-center justify-between pb-6 border-b border-white/10">
                <BrandLogo size="sm" />
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  aria-label="Close menu"
                  className="w-10 h-10 rounded-full border border-white/20 flex items-center justify-center text-white hover:border-[#00B8D9] hover:text-[#3FDBFD] cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="flex items-center gap-3 py-5 border-b border-white/10">
                <button
                  type="button"
                  onClick={() => setLang('uk')}
                  className={`px-3 py-1.5 text-xs font-bold uppercase tracking-wider border cursor-pointer ${
                    lang === 'uk'
                      ? 'bg-[#00B8D9] border-[#00B8D9] text-[#0D141C]'
                      : 'border-white/20 text-white/70'
                  }`}
                >
                  Українська (UA)
                </button>
                <button
                  type="button"
                  onClick={() => setLang('ru')}
                  className={`px-3 py-1.5 text-xs font-bold uppercase tracking-wider border cursor-pointer ${
                    lang === 'ru'
                      ? 'bg-[#00B8D9] border-[#00B8D9] text-[#0D141C]'
                      : 'border-white/20 text-white/70'
                  }`}
                >
                  Русский (RU)
                </button>
              </div>

              <nav className="flex flex-col gap-1 mt-6">
                {navItems.map((item) => (
                  <a
                    key={item.href}
                    href={item.href}
                    onClick={() => setDrawerOpen(false)}
                    className={`py-3.5 text-base font-medium border-b border-white/10 flex items-center justify-between transition-colors ${
                      item.highlight ? 'text-[#3FDBFD]' : 'text-white/90 hover:text-[#3FDBFD]'
                    }`}
                  >
                    <span>{item.label}</span>
                    {item.highlight && <Calculator className="w-4 h-4" />}
                  </a>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    setDrawerOpen(false);
                    onOpenAdmin();
                  }}
                  className="py-3.5 text-left text-base font-medium text-white/75 hover:text-[#3FDBFD] border-b border-white/10 flex items-center justify-between cursor-pointer"
                >
                  <span>{t.admin} Panel</span>
                  <Shield className="w-4 h-4" />
                </button>
              </nav>
            </div>

            <div className="pt-8 space-y-4">
              <a
                href={phoneHref}
                className="flex items-center gap-3 text-lg font-bold text-white hover:text-[#3FDBFD]"
              >
                <Phone className="w-5 h-5 text-[#00B8D9]" />
                {phone}
              </a>
              <button
                type="button"
                onClick={() => {
                  setDrawerOpen(false);
                  onOpenQuote();
                }}
                className="w-full py-4 bg-[#00B8D9] hover:bg-[#2A92A9] text-[#0D141C] hover:text-white font-bold text-xs tracking-[0.16em] uppercase transition-colors cursor-pointer"
              >
                {t.cta}
              </button>
            </div>
          </aside>
        </div>
      )}
    </>
  );
};
