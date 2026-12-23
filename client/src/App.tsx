import { useState, useEffect, useCallback } from 'react';
import { Header } from './components/Header';
import { Hero } from './components/Hero';
import { AboutAndAdvantages } from './components/AboutAndAdvantages';
import { ProductCatalog } from './components/ProductCatalog';
import { FilmCalculator } from './components/FilmCalculator';
import { ProductionSection } from './components/ProductionSection';
import { IndustriesAndTestimonials } from './components/IndustriesAndTestimonials';
import { UrgentQuoteBanner } from './components/UrgentQuoteBanner';
import { FaqSection } from './components/FaqSection';
import { ContactsAndFooter } from './components/ContactsAndFooter';
import { CallbackWidget } from './components/CallbackWidget';
import { LeadModal } from './components/LeadModal';
import { AdminLayout } from './components/admin/AdminLayout';
import { useScrollProgress } from './hooks/useScrollReveal';
import { api } from './api';
import type { BootstrapData, CalcPrefill, CalcSnapshot, Lang } from './types';

// Hidden secret URL for Admin Panel (invisible to normal visitors; /admin stays unexposed!)
const SECRET_ADMIN_PATH = '/pp-manage-9x4k';

function isPathAdmin() {
  const p = window.location.pathname.replace(/\/+$/, '');
  return p === SECRET_ADMIN_PATH || p.startsWith(`${SECRET_ADMIN_PATH}/`);
}

export default function App() {
  const [isAdminRoute, setIsAdminRoute] = useState<boolean>(isPathAdmin());
  const [lang, setLang] = useState<Lang>('uk');
  const [data, setData] = useState<BootstrapData>({
    settings: {},
    materials: [],
    products: [],
    faqs: [],
  });

  const [quoteModalOpen, setQuoteModalOpen] = useState(false);
  const [attachedCalc, setAttachedCalc] = useState<CalcSnapshot | null>(null);
  const [modalProductName, setModalProductName] = useState<string>('');
  const [calcPrefill, setCalcPrefill] = useState<CalcPrefill | null>(null);
  const scrollProgress = useScrollProgress();

  const fetchBootstrap = useCallback(async () => {
    try {
      const res = await api.bootstrap();
      setData(res);
    } catch (err) {
      console.error('Failed to load bootstrap data:', err);
    }
  }, []);

  useEffect(() => {
    fetchBootstrap();
  }, [fetchBootstrap]);

  useEffect(() => {
    const onPop = () => setIsAdminRoute(isPathAdmin());
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  // Hidden owner shortcut: Ctrl + Shift + Alt + A opens the secret Admin route
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.shiftKey && e.altKey && (e.key === 'A' || e.key === 'a' || e.key === 'Ф' || e.key === 'ф')) {
        e.preventDefault();
        window.history.pushState({}, '', SECRET_ADMIN_PATH);
        setIsAdminRoute(true);
        window.scrollTo(0, 0);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const navigateHome = () => {
    window.history.pushState({}, '', '/');
    setIsAdminRoute(false);
    fetchBootstrap();
    window.scrollTo(0, 0);
  };

  const openPlainQuote = () => {
    setAttachedCalc(null);
    setModalProductName('');
    setQuoteModalOpen(true);
  };

  const openProductQuote = (productName: string) => {
    setAttachedCalc(null);
    setModalProductName(productName);
    setQuoteModalOpen(true);
  };

  const openCalcQuote = (snapshot: CalcSnapshot, productName?: string) => {
    setAttachedCalc(snapshot);
    setModalProductName(productName || '');
    setQuoteModalOpen(true);
  };

  if (isAdminRoute) {
    return <AdminLayout onBackToSite={navigateHome} />;
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#080D13]">
      <div
        className="pp-scroll-progress no-print"
        style={{ width: '100%', transform: `scaleX(${scrollProgress})` }}
      />
      <Header
        lang={lang}
        setLang={setLang}
        settings={data.settings}
        onOpenQuote={openPlainQuote}
      />

      <main className="flex-1">
        <Hero lang={lang} settings={data.settings} onOpenQuote={openPlainQuote} />

        <AboutAndAdvantages lang={lang} settings={data.settings} onOpenQuote={openPlainQuote} />

        <ProductCatalog
          lang={lang}
          settings={data.settings}
          products={data.products}
          onPrefillCalculator={(pre) => setCalcPrefill({ ...pre })}
          onOrderProduct={openProductQuote}
        />

        <FilmCalculator
          lang={lang}
          materials={data.materials}
          settings={data.settings}
          prefill={calcPrefill}
          onOrderWithCalc={openCalcQuote}
        />

        <ProductionSection lang={lang} settings={data.settings} />

        <IndustriesAndTestimonials
          lang={lang}
          settings={data.settings}
          onPrefillCalculator={(pre) => setCalcPrefill({ ...pre })}
        />

        <UrgentQuoteBanner lang={lang} settings={data.settings} />

        <FaqSection lang={lang} settings={data.settings} faqs={data.faqs} />

        <ContactsAndFooter lang={lang} settings={data.settings} />
      </main>

      <CallbackWidget lang={lang} settings={data.settings} />

      <LeadModal
        open={quoteModalOpen}
        onClose={() => setQuoteModalOpen(false)}
        lang={lang}
        settings={data.settings}
        attachedCalc={attachedCalc}
        productName={modalProductName}
      />
    </div>
  );
}
