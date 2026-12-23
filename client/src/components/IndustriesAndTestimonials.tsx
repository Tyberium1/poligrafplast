import React, { useState, useMemo } from 'react';
import { ArrowLeft, ArrowRight, Quote, Maximize2, X, Calculator } from 'lucide-react';
import { useEscapeKey, useScrollReveal } from '../hooks/useScrollReveal';
import type { CalcPrefill, Lang, SiteSettings } from '../types';

interface Props {
  lang: Lang;
  settings: SiteSettings;
  onPrefillCalculator: (prefill: CalcPrefill) => void;
}

const INDUSTRIES = {
  uk: [
    'Молочна продукція',
    'Кава та чай',
    'Снеки та горіхи',
    'Кондитерські вироби',
    'Бакалія та крупи',
    'Заморожені напівфабрикати',
    'Соуси та спеції',
    'Побутова хімія',
    'Корми для тварин',
    'Гігієна та косметика',
  ],
  ru: [
    'Молочная продукция',
    'Кофе и чай',
    'Снеки и орехи',
    'Кондитерские изделия',
    'Бакалея и крупы',
    'Замороженные полуфабрикаты',
    'Соусы и специи',
    'Бытовая химия',
    'Корма для животных',
    'Гигиена и косметика',
  ],
};

const PORTFOLIO_SAMPLES = [
  {
    id: 'p1',
    img: '/images/cat-doypack.jpg',
    title_uk: 'Дой-пак із zip-lock та матовим лаком',
    title_ru: 'Дой-пак с zip-lock и матовым лаком',
    spec: 'PET 12 + MET-PET 12 + PE 70 • 94 мкм',
    prefill: { materialCode: 'PET', thicknessUm: 94, widthM: 0.36 },
  },
  {
    id: 'p2',
    img: '/images/cat-flowpack.jpg',
    title_uk: 'Рулонний флоупак з 8-колірним флексодруком',
    title_ru: 'Рулонный флоупак с 8-цветной флексопечатью',
    spec: 'BOPP 20 + BOPP Pearl 20 • 40 мкм',
    prefill: { materialCode: 'BOPP', thicknessUm: 40, widthM: 0.42 },
  },
  {
    id: 'p3',
    img: '/images/cat-sachet-grocery.jpg',
    title_uk: 'Бар’єрні саше та пакети для спецій і соусів',
    title_ru: 'Барьерные саше и пакеты для специй и соусов',
    spec: 'PET 12 + MET 12 + PE 50 • 74 мкм',
    prefill: { materialCode: 'MET_PET', thicknessUm: 74, widthM: 0.3 },
  },
  {
    id: 'p4',
    img: '/images/factory-production.jpg',
    title_uk: 'Лабораторний контроль та промислові рулони',
    title_ru: 'Лабораторный контроль и промышленные рулоны',
    spec: 'LDPE 70 мкм • Шпуля 76 мм',
    prefill: { materialCode: 'LDPE', thicknessUm: 70, widthM: 0.5 },
  },
];

const TESTIMONIALS = [
  {
    company_uk: 'ТОВ «Дніпро Кава Ростерс»',
    company_ru: 'ООО «Днепр Кофе Ростерс»',
    role_uk: 'Директор з виробництва • Співпраця з 2022 року',
    role_ru: 'Директор по производству • Сотрудничество с 2022 года',
    text_uk:
      'Перевели на PoligrafPlast лінійку кавових дой-паків 250 г і 1 кг. Ідеальне суміщення кольорів на матовому ламінаті, стабільна товщина шва та можливість друкувати тестові партії від 50 кг для нових сортів.',
    text_ru:
      'Перевели на PoligrafPlast линейку кофейных дой-паков 250 г и 1 кг. Идеальное совмещение цветов на матовом ламинате, стабильная прочность шва и возможность печатать тестовые партии от 50 кг для новых сортов.',
    badge: 'PET + MET + PE • 6 кольорів',
  },
  {
    company_uk: 'ТМ «Степовий Смак» (Бакалія та Снеки)',
    company_ru: 'ТМ «Степовий Смак» (Бакалея и Снеки)',
    role_uk: 'Керівник відділу закупівель • Постійний клієнт',
    role_ru: 'Руководитель отдела закупок • Постоянный клиент',
    text_uk:
      'Дуже цінуємо оперативну додрукарську підготовку та власну лабораторію на майданчику. Рулони заходять на наші горизонтальні фасувальні автомати без збоїв фотомітки та із заявленим коефіцієнтом ковзання.',
    text_ru:
      'Очень ценим оперативную допечатную подготовку и собственную лабораторию на площадке. Рулоны заходят на наши горизонтальные фасовочные автоматы без сбоев фотометки и с точным коэффициентом скольжения.',
    badge: 'BOPP 30 мкм • Рулони 420 мм',
  },
  {
    company_uk: 'АгроМол Сервіс (Молочна група)',
    company_ru: 'АгроМол Сервис (Молочная группа)',
    role_uk: 'Головний технолог • Дніпропетровська обл.',
    role_ru: 'Главный технолог • Днепропетровская обл.',
    text_uk:
      'Надійний виробник у Дніпрі: прозорий розрахунок ваги плівки, дотримання термінів навіть у піковий сезон та висока морозостійкість ПЕНЩ-плівки без розтріскування на швах.',
    text_ru:
      'Надёжный производитель в Днепре: прозрачный расчёт веса плёнки, соблюдение сроков даже в пиковый сезон и высокая морозостойкость ПЭНП-плёнки без растрескивания на швах.',
    badge: 'LDPE 75 мкм • Морозостійка',
  },
];

export const IndustriesAndTestimonials: React.FC<Props> = ({
  lang,
  settings,
  onPrefillCalculator,
}) => {
  const [slide, setSlide] = useState(0);
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  const reveal = useScrollReveal();

  useEscapeKey(lightboxIdx !== null, () => setLightboxIdx(null));

  const industries = useMemo<string[]>(() => {
    if (settings.industries_json) {
      try {
        const parsed = JSON.parse(settings.industries_json);
        if (parsed && Array.isArray(parsed[lang]) && parsed[lang].length > 0) return parsed[lang];
      } catch {
        // fallback
      }
    }
    return INDUSTRIES[lang];
  }, [settings.industries_json, lang]);

  const testimonials = useMemo(() => {
    if (settings.testimonials_json) {
      try {
        const parsed = JSON.parse(settings.testimonials_json);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      } catch {
        // fallback
      }
    }
    return TESTIMONIALS;
  }, [settings.testimonials_json]);

  const current = testimonials[slide % testimonials.length] || TESTIMONIALS[0];

  const handleJumpCalc = (sample: (typeof PORTFOLIO_SAMPLES)[number]) => {
    setLightboxIdx(null);
    onPrefillCalculator({
      ...sample.prefill,
      productName: lang === 'uk' ? sample.title_uk : sample.title_ru,
    });
    document.getElementById('calculator')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <section className="bg-[#0D141C] text-white border-t border-white/10">
      {/* Infinite Industry Marquee */}
      <div className="border-b border-white/10 py-5 bg-[#080D13]">
        <div className="pp-marquee">
          <div className="pp-marquee__track">
            {[...industries, ...industries].map((item, idx) => (
              <div
                key={idx}
                className="flex items-center gap-6 px-6 text-xs sm:text-sm font-medium uppercase tracking-[0.2em] text-white/65"
              >
                <span>{item}</span>
                <span className="w-1.5 h-1.5 rounded-full bg-[#00B8D9]" />
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Showcase Portfolio Grid (Refined tribute to PoligrafPlast /blank-3 gallery) + B2B Testimonials */}
      <div
        ref={reveal.ref}
        className={`max-w-[1440px] mx-auto px-6 md:px-14 lg:px-20 py-20 lg:py-24 pp-reveal ${
          reveal.visible ? 'is-visible' : ''
        }`}
      >
        {/* Portfolio Strip */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.22em] text-[#3FDBFD] mb-2">
              {lang === 'uk' ? 'ГАЛЕРЕЯ ВИРОБНИЦТВА' : 'ГАЛЕРЕЯ ПРОИЗВОДСТВА'}
            </p>
            <h2 className="heading-display text-2xl sm:text-3xl lg:text-4xl uppercase">
              <span className="font-bold">
                {lang === 'uk' ? 'ПРИКЛАДИ' : 'ПРИМЕРЫ'}
              </span>{' '}
              <span className="font-light text-white/75">
                {lang === 'uk' ? 'ГНУЧКОЇ УПАКОВКИ' : 'ГИБКОЙ УПАКОВКИ'}
              </span>
            </h2>
          </div>
          <p className="text-xs text-white/55 max-w-sm">
            {lang === 'uk'
              ? 'Натисніть на будь-який зразок, щоб збільшити фото або перенести його параметри в калькулятор.'
              : 'Нажмите на любой образец, чтобы увеличить фото или перенести его параметры в калькулятор.'}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 mb-20">
          {PORTFOLIO_SAMPLES.map((sample, idx) => (
            <div
              key={sample.id}
              onClick={() => setLightboxIdx(idx)}
              className="pp-portfolio-tile aspect-[4/3] bg-[#121C27] cursor-pointer group"
            >
              <img
                src={sample.img}
                alt={lang === 'uk' ? sample.title_uk : sample.title_ru}
                className="w-full h-full object-cover"
              />
              <div className="pp-portfolio-tile__overlay absolute inset-0 p-5 flex flex-col justify-between">
                <div className="flex justify-end">
                  <span className="w-8 h-8 rounded-full bg-[#0D141C]/80 border border-white/20 flex items-center justify-center text-[#3FDBFD] opacity-80 group-hover:opacity-100">
                    <Maximize2 className="w-3.5 h-3.5" />
                  </span>
                </div>
                <div>
                  <div className="font-mono text-[10px] uppercase tracking-wider text-[#3FDBFD]">
                    {sample.spec}
                  </div>
                  <div className="text-sm font-bold text-white mt-1 leading-snug">
                    {lang === 'uk' ? sample.title_uk : sample.title_ru}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* B2B Client Testimonials Carousel (DNPA Inspired) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center pt-14 border-t border-white/10">
          <div className="lg:col-span-4">
            <p className="text-xs font-bold uppercase tracking-[0.22em] text-[#3FDBFD] mb-3">
              {lang === 'uk' ? 'ДОВІРА КЛІЄНТІВ' : 'ДОВЕРИЕ КЛИЕНТОВ'}
            </p>
            <h3 className="heading-display text-2xl sm:text-3xl uppercase">
              <span className="font-bold">{lang === 'uk' ? 'ВІДГУКИ' : 'ОТЗЫВЫ'}</span>{' '}
              <span className="font-light text-white/75">
                {lang === 'uk' ? 'ПАРТНЕРІВ' : 'ПАРТНЁРОВ'}
              </span>
            </h3>

            <div className="flex items-center gap-3 mt-7">
              <button
                type="button"
                aria-label="Previous testimonial"
                onClick={() => setSlide((s) => (s - 1 + testimonials.length) % testimonials.length)}
                className="w-11 h-11 rounded-full border border-white/25 hover:border-[#00B8D9] hover:bg-[#00B8D9] hover:text-[#0D141C] flex items-center justify-center transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label="Next testimonial"
                onClick={() => setSlide((s) => (s + 1) % testimonials.length)}
                className="w-11 h-11 rounded-full border border-white/25 hover:border-[#00B8D9] hover:bg-[#00B8D9] hover:text-[#0D141C] flex items-center justify-center transition-colors cursor-pointer"
              >
                <ArrowRight className="w-4 h-4" />
              </button>
              <div className="flex items-center gap-2 ml-3">
                {testimonials.map((_: unknown, i: number) => (
                  <button
                    key={i}
                    type="button"
                    aria-label={`Slide ${i + 1}`}
                    onClick={() => setSlide(i)}
                    className={`h-1.5 transition-all cursor-pointer ${
                      i === slide ? 'w-7 bg-[#00B8D9]' : 'w-2 bg-white/25 hover:bg-white/50'
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>

          <div className="lg:col-span-8 bg-[#121C27] border border-white/10 p-7 sm:p-10 relative">
            <Quote className="w-10 h-10 text-[#00B8D9]/25 absolute top-6 right-7" />
            <span className="inline-block px-3 py-1 bg-[#0D141C] border border-[#00B8D9]/40 font-mono text-[11px] text-[#3FDBFD] mb-5">
              {current.badge}
            </span>
            <p className="text-base sm:text-lg text-white/90 font-light leading-relaxed">
              «{lang === 'uk' ? current.text_uk : current.text_ru}»
            </p>
            <div className="mt-6 pt-5 border-t border-white/10">
              <div className="font-bold text-white">
                {lang === 'uk' ? current.company_uk : current.company_ru}
              </div>
              <div className="text-xs text-white/55 mt-0.5">
                {lang === 'uk' ? current.role_uk : current.role_ru}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Lightbox Modal */}
      {lightboxIdx !== null && (
        <div
          className="fixed inset-0 z-[85] bg-black/85 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setLightboxIdx(null)}
        >
          <div
            className="bg-[#0D141C] border border-white/15 max-w-3xl w-full overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative bg-black">
              <img
                src={PORTFOLIO_SAMPLES[lightboxIdx].img}
                alt=""
                className="w-full max-h-[65vh] object-contain"
              />
              <button
                type="button"
                onClick={() => setLightboxIdx(null)}
                className="absolute top-4 right-4 w-10 h-10 rounded-full bg-[#0D141C]/80 border border-white/25 flex items-center justify-center text-white hover:bg-[#00B8D9] hover:text-[#0D141C] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="font-mono text-xs text-[#3FDBFD]">
                  {PORTFOLIO_SAMPLES[lightboxIdx].spec}
                </div>
                <div className="text-lg font-bold text-white mt-1">
                  {lang === 'uk'
                    ? PORTFOLIO_SAMPLES[lightboxIdx].title_uk
                    : PORTFOLIO_SAMPLES[lightboxIdx].title_ru}
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleJumpCalc(PORTFOLIO_SAMPLES[lightboxIdx])}
                className="inline-flex items-center gap-2 px-5 py-3 bg-[#00B8D9] hover:bg-[#3FDBFD] text-[#0D141C] text-xs font-bold uppercase tracking-wider cursor-pointer"
              >
                <Calculator className="w-4 h-4" />
                <span>
                  {lang === 'uk' ? 'Розрахувати аналог' : 'Рассчитать аналог'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
