import React, { useState } from 'react';
import { Calculator, Layers, Ruler, Package, X, ArrowRight } from 'lucide-react';
import { tField } from '../i18n';
import { useSiteCopy, handleFoilCardMove } from '../hooks/useContent';
import { useEscapeKey, useScrollReveal } from '../hooks/useScrollReveal';
import type { CalcPrefill, Lang, Product, SiteSettings } from '../types';

interface ProductCatalogProps {
  lang: Lang;
  settings: SiteSettings;
  products: Product[];
  onPrefillCalculator: (prefill: CalcPrefill) => void;
  onOrderProduct: (productName: string) => void;
}

const CATEGORIES = ['all', 'pouches', 'rolls', 'food', 'nonfood'] as const;

export const ProductCatalog: React.FC<ProductCatalogProps> = ({
  lang,
  settings,
  products,
  onPrefillCalculator,
  onOrderProduct,
}) => {
  const [activeCat, setActiveCat] = useState<(typeof CATEGORIES)[number]>('all');
  const [selected, setSelected] = useState<Product | null>(null);
  const reveal = useScrollReveal();
  useEscapeKey(selected !== null, () => setSelected(null));
  const t = useSiteCopy(lang, settings).catalog;

  const filtered =
    activeCat === 'all' ? products : products.filter((p) => p.category === activeCat);

  const handleCalcJump = (product: Product) => {
    setSelected(null);
    onPrefillCalculator({
      materialCode: product.default_material_code || 'BOPP',
      thicknessUm: product.default_thickness || 25,
      widthM: product.default_width || 0.42,
      productName: tField(product, 'title', lang),
    });
    const el = document.getElementById('calculator');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <section id="catalog" className="bg-[#F2F6FA] text-[#0D141C] py-24 lg:py-32">
      <div
        ref={reveal.ref}
        className={`max-w-[1440px] mx-auto px-6 md:px-14 lg:px-20 pp-reveal ${
          reveal.visible ? 'is-visible' : ''
        }`}
      >
        {/* Editorial Split-Weight Heading */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-14">
          <div>
            <h2 className="heading-display text-3xl sm:text-4xl lg:text-[48px] uppercase text-[#0D141C]">
              <span className="font-bold">{t.titleBold}</span>{' '}
              <span className="font-light text-[#2A3748]">{t.titleLight}</span>
            </h2>
            <p className="mt-4 text-[#5B6674] max-w-2xl text-sm sm:text-base leading-relaxed">
              {t.subtitle}
            </p>
          </div>

          {/* Filter Tabs */}
          <div className="flex flex-wrap gap-2">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setActiveCat(cat)}
                className={`px-4 py-2.5 text-xs font-bold uppercase tracking-wider border transition-all duration-200 cursor-pointer ${
                  activeCat === cat
                    ? 'bg-[#0D141C] text-[#3FDBFD] border-[#0D141C] shadow-md'
                    : 'bg-white text-[#334155] border-[#D7DFE9] hover:border-[#2A92A9] hover:text-[#2A92A9]'
                }`}
              >
                {t.tabs[cat]}
              </button>
            ))}
          </div>
        </div>

        {/* Luxury Asymmetric Architectural Grid with Foil Spotlight */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-7">
          {filtered.map((product, index) => {
            const colSpan =
              filtered.length >= 4 && index % 4 === 0
                ? 'lg:col-span-7'
                : filtered.length >= 4 && index % 4 === 1
                ? 'lg:col-span-5'
                : filtered.length >= 4 && index % 4 === 2
                ? 'lg:col-span-5'
                : 'lg:col-span-7';

            const title = tField(product, 'title', lang);
            const subtitle = tField(product, 'subtitle', lang);
            const badge = tField(product, 'badge', lang);

            return (
              <article
                key={product.id}
                onMouseMove={handleFoilCardMove}
                className={`${colSpan} pp-foil-card pp-product-card bg-white border border-[#DFE6EF] group flex flex-col justify-between overflow-hidden`}
              >
                <div>
                  <div
                    onClick={() => setSelected(product)}
                    className="pp-product-card__sheen relative h-64 sm:h-76 bg-[#0D141C] overflow-hidden cursor-pointer"
                  >
                    <img
                      src={product.image_url}
                      alt={title}
                      className="w-full h-full object-cover group-hover:scale-[1.06] transition-transform duration-700 ease-out"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#080D13]/90 via-[#080D13]/20 to-transparent" />

                    {badge && (
                      <span className="absolute top-4 left-4 px-3.5 py-1.5 bg-[#00B8D9] text-[#0D141C] text-[11px] font-bold uppercase tracking-wider shadow-lg">
                        {badge}
                      </span>
                    )}

                    <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between text-xs text-white/95">
                      <span className="font-mono bg-[#080D13]/80 backdrop-blur-xs px-3 py-1 border border-white/15">
                        {product.materials_spec}
                      </span>
                      <span className="font-mono bg-[#080D13]/80 backdrop-blur-xs px-3 py-1 border border-white/15 text-[#3FDBFD]">
                        {product.thickness_range}
                      </span>
                    </div>
                  </div>

                  <div className="p-6 sm:p-8 relative z-10">
                    <h3
                      onClick={() => setSelected(product)}
                      className="text-xl sm:text-[22px] font-bold text-[#0D141C] group-hover:text-[#2A92A9] transition-colors cursor-pointer"
                    >
                      {title}
                    </h3>
                    <p className="mt-2.5 text-sm text-[#5E6C7E] leading-relaxed">{subtitle}</p>
                  </div>
                </div>

                <div className="px-6 sm:px-8 pb-6 pt-4 border-t border-[#EDF1F6] flex flex-wrap items-center justify-between gap-3 relative z-10">
                  <button
                    type="button"
                    onClick={() => handleCalcJump(product)}
                    className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#2A92A9] hover:text-[#0D141C] transition-colors cursor-pointer"
                  >
                    <Calculator className="w-4 h-4" />
                    <span>{t.calcBtn}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSelected(product)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#475569] hover:text-[#0D141C] group/btn cursor-pointer"
                  >
                    <span>{t.detailsBtn}</span>
                    <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover/btn:translate-x-1" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </div>

      {/* Product Specification Modal */}
      {selected && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
          onClick={() => setSelected(null)}
        >
          <div
            className="bg-white text-[#0D141C] max-w-3xl w-full overflow-hidden border border-[#CBD5E1] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="grid grid-cols-1 md:grid-cols-12">
              <div className="md:col-span-5 bg-[#0D141C] relative min-h-[240px]">
                <img
                  src={selected.image_url}
                  alt={tField(selected, 'title', lang)}
                  className="w-full h-full object-cover"
                />
                {tField(selected, 'badge', lang) && (
                  <span className="absolute top-4 left-4 px-3 py-1 bg-[#00B8D9] text-[#0D141C] text-xs font-bold uppercase">
                    {tField(selected, 'badge', lang)}
                  </span>
                )}
              </div>

              <div className="md:col-span-7 p-7 sm:p-8 relative">
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  className="absolute top-5 right-5 w-9 h-9 rounded-full border border-[#CBD5E1] flex items-center justify-center text-[#475569] hover:bg-[#00B8D9] hover:border-[#00B8D9] hover:text-white transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>

                <h3 className="text-2xl font-bold pr-10">{tField(selected, 'title', lang)}</h3>
                <p className="text-sm text-[#2A92A9] font-medium mt-1">
                  {tField(selected, 'subtitle', lang)}
                </p>
                <p className="text-sm text-[#475569] leading-relaxed mt-4">
                  {tField(selected, 'description', lang)}
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-6 pt-5 border-t border-[#E2E8F0]">
                  <div className="bg-[#F3F6F9] p-3">
                    <div className="flex items-center gap-1.5 text-[11px] uppercase text-[#64748B] font-bold">
                      <Layers className="w-3.5 h-3.5 text-[#2A92A9]" />
                      {t.materialsLabel}
                    </div>
                    <div className="font-mono text-xs font-semibold mt-1">{selected.materials_spec}</div>
                  </div>
                  <div className="bg-[#F3F6F9] p-3">
                    <div className="flex items-center gap-1.5 text-[11px] uppercase text-[#64748B] font-bold">
                      <Ruler className="w-3.5 h-3.5 text-[#2A92A9]" />
                      {t.thicknessLabel}
                    </div>
                    <div className="font-mono text-xs font-semibold mt-1">{selected.thickness_range}</div>
                  </div>
                  <div className="bg-[#F3F6F9] p-3">
                    <div className="flex items-center gap-1.5 text-[11px] uppercase text-[#64748B] font-bold">
                      <Package className="w-3.5 h-3.5 text-[#2A92A9]" />
                      {t.minOrder}
                    </div>
                    <div className="font-mono text-xs font-semibold mt-1">
                      {selected.min_order_kg} кг
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap gap-3 mt-7">
                  <button
                    type="button"
                    onClick={() => handleCalcJump(selected)}
                    className="pp-luxury-btn flex-1 inline-flex items-center justify-center gap-2 px-5 py-3.5 text-xs font-bold uppercase tracking-wider cursor-pointer"
                  >
                    <Calculator className="w-4 h-4" />
                    <span>{t.calcBtn}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const name = tField(selected, 'title', lang);
                      setSelected(null);
                      onOrderProduct(name);
                    }}
                    className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3.5 bg-[#0D141C] hover:bg-[#1E2C3A] text-white text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer"
                  >
                    <span>{t.orderBtn}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
