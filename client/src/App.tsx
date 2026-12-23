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

function isPathAdmin() {
  return window.location.pathname.startsWith('/admin');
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

  const navigateAdmin = () => {
    window.history.pushState({}, '', '/admin');
    setIsAdminRoute(true);
    window.scrollTo(0, 0);
  };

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
    <div className="min-h-screen flex flex-col bg-[#0D141C]">
      <div
        className="pp-scroll-progress no-print"
        style={{ width: '100%', transform: `scaleX(${scrollProgress})` }}
      />
      <Header
        lang={lang}
        setLang={setLang}
        settings={data.settings}
        onOpenQuote={openPlainQuote}
        onOpenAdmin={navigateAdmin}
      />

      <main className="flex-1">
        <Hero lang={lang} settings={data.settings} onOpenQuote={openPlainQuote} />

        <AboutAndAdvantages lang={lang} onOpenQuote={openPlainQuote} />

        <ProductCatalog
          lang={lang}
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

        <ProductionSection lang={lang} />

        <IndustriesAndTestimonials
          lang={lang}
          onPrefillCalculator={(pre) => setCalcPrefill({ ...pre })}
        />

        <UrgentQuoteBanner lang={lang} />

        <FaqSection lang={lang} faqs={data.faqs} />

        <ContactsAndFooter
          lang={lang}
          settings={data.settings}
          onOpenAdmin={navigateAdmin}
        />
      </main>

      <CallbackWidget lang={lang} />

      <LeadModal
        open={quoteModalOpen}
        onClose={() => setQuoteModalOpen(false)}
        lang={lang}
        attachedCalc={attachedCalc}
        productName={modalProductName}
      />
    </div>
  );
}
