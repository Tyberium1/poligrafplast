import React, { useState, useEffect, useMemo } from 'react';
import {
  Calculator,
  Layers,
  Ruler,
  Scale,
  Plus,
  Trash2,
  BookmarkPlus,
  Printer,
  Copy,
  Check,
  Send,
  AlertTriangle,
  CheckCircle2,
  Sparkles,
  Info,
} from 'lucide-react';
import { tField } from '../i18n';
import { api } from '../api';
import { useToast } from './ToastProvider';
import { useSiteCopy } from '../hooks/useContent';
import type { CalcPrefill, CalcSnapshot, FilmMaterial, Lang, SiteSettings } from '../types';

interface FilmCalculatorProps {
  lang: Lang;
  materials: FilmMaterial[];
  settings: SiteSettings;
  prefill: CalcPrefill | null;
  onOrderWithCalc: (snapshot: CalcSnapshot, productName?: string) => void;
}

interface LaminateLayer {
  id: string;
  materialCode: string;
  thicknessUm: string;
  density: string;
}

// Exact Omela half-up rounding & space/comma formatting
function roundHalfUp(val: number, decimals = 4): number {
  if (!Number.isFinite(val)) return 0;
  const sign = val < 0 ? -1 : 1;
  const abs = Math.abs(val);
  const rounded = Number(Math.round(Number(`${abs}e${decimals}`)) + `e-${decimals}`);
  return sign * rounded;
}

function formatOmelaNumber(val: number, decimals = 4): string {
  const rounded = roundHalfUp(val, decimals);
  const [intPart, decPart] = rounded.toFixed(decimals).split('.');
  const spacedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return decimals > 0 ? `${spacedInt},${decPart}` : spacedInt;
}

function parseNumeric(raw: string): number {
  const cleaned = String(raw).replace(/[^0-9.,-]/g, '').replace(',', '.');
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : 0;
}

const LAYER_COLORS = ['#00B8D9', '#2A92A9', '#64748B', '#38BDF8'];

export const FilmCalculator: React.FC<FilmCalculatorProps> = ({
  lang,
  materials,
  settings,
  prefill,
  onOrderWithCalc,
}) => {
  const t = useSiteCopy(lang, settings).calc;

  const minOrderKg = Number(settings.min_order_kg || 50);
  const usdRate = Number(settings.usd_rate || 41.5);
  const printSurchargePct = Number(settings.print_surcharge_pct || 18);
  const wastePct = Number(settings.waste_allowance_pct || 5);

  const [mode, setMode] = useState<'weight' | 'length' | 'multilayer'>('weight');
  const [widthUnit, setWidthUnit] = useState<'m' | 'mm'>('m');

  // Single-layer inputs (Omela defaults / realistic packaging roll sample)
  const [lengthInput, setLengthInput] = useState<string>('1000');
  const [targetWeightInput, setTargetWeightInput] = useState<string>('50');
  const [thicknessInput, setThicknessInput] = useState<string>('20');
  const [widthInput, setWidthInput] = useState<string>('0.5');
  const [densityInput, setDensityInput] = useState<string>('900');
  const [selectedCode, setSelectedCode] = useState<string>('BOPP');
  const [linkedProduct, setLinkedProduct] = useState<string>('');

  // Production extras
  const [maxRollKgInput, setMaxRollKgInput] = useState<string>('25');
  const [cutLengthMmInput, setCutLengthMmInput] = useState<string>('220');
  const [coreDiameterMm, setCoreDiameterMm] = useState<76 | 152>(76);
  const [withPrint, setWithPrint] = useState<boolean>(true);
  const [withWaste, setWithWaste] = useState<boolean>(false);
  const { notify } = useToast();

  // Multilayer laminate state
  const [layers, setLayers] = useState<LaminateLayer[]>([
    { id: 'l1', materialCode: 'PET', thicknessUm: '12', density: '1400' },
    { id: 'l2', materialCode: 'MET_PET', thicknessUm: '12', density: '1400' },
    { id: 'l3', materialCode: 'LDPE', thicknessUm: '60', density: '920' },
  ]);

  // Saved comparison list & UI feedback
  const [history, setHistory] = useState<CalcSnapshot[]>([]);
  const [copied, setCopied] = useState(false);

  // React to product card "Calculate in Calculator" clicks
  useEffect(() => {
    if (!prefill) return;
    setMode('weight');
    setWidthUnit('m');
    const found = materials.find((m) => m.code === prefill.materialCode);
    if (found) {
      setSelectedCode(found.code);
      setDensityInput(String(found.density));
    }
    setThicknessInput(String(prefill.thicknessUm));
    setWidthInput(String(prefill.widthM));
    // Compute a realistic length that reaches ~60 kg so it's immediately practical
    const rho = found?.density || 900;
    const estLen = Math.ceil((60 * 1_000_000) / (prefill.thicknessUm * prefill.widthM * rho) / 100) * 100;
    setLengthInput(String(Math.max(1000, estLen)));
    setLinkedProduct(prefill.productName || '');
  }, [prefill, materials]);

  const activeMaterial = useMemo(
    () => materials.find((m) => m.code === selectedCode) || null,
    [materials, selectedCode]
  );

  const handleSelectMaterial = (mat: FilmMaterial) => {
    setSelectedCode(mat.code);
    setDensityInput(String(mat.density));
  };

  const handleDensityChange = (val: string) => {
    setDensityInput(val);
    const num = parseNumeric(val);
    const match = materials.find((m) => m.density === num);
    setSelectedCode(match ? match.code : 'CUSTOM');
  };

  const handleWidthUnitToggle = (unit: 'm' | 'mm') => {
    if (unit === widthUnit) return;
    const current = parseNumeric(widthInput);
    if (unit === 'mm') {
      setWidthInput(String(roundHalfUp(current * 1000, 1)));
    } else {
      setWidthInput(String(roundHalfUp(current / 1000, 4)));
    }
    setWidthUnit(unit);
  };

  // Core Physics & Omela Exact Formula Engine
  const calc = useMemo(() => {
    const rawW = parseNumeric(widthInput);
    const widthM = widthUnit === 'mm' ? rawW / 1000 : rawW;
    const maxRollKg = Math.max(1, parseNumeric(maxRollKgInput));
    const cutLengthMm = Math.max(10, parseNumeric(cutLengthMmInput));

    let lengthM = 0;
    let thicknessUm = 0;
    let density = 0;
    let weightKg = 0;
    let gsm = 0;
    let basePricePerKg = activeMaterial?.price_per_kg || 175;
    let materialCode = selectedCode;
    let materialName = activeMaterial
      ? `${activeMaterial.code} (${activeMaterial.density} ${t.unitKgM3})`
      : `${t.customDensity} (${parseNumeric(densityInput)} ${t.unitKgM3})`;

    if (mode === 'weight') {
      lengthM = parseNumeric(lengthInput);
      thicknessUm = parseNumeric(thicknessInput);
      density = parseNumeric(densityInput);
      // EXACT OMELA FORMULA: P = (L * Δ * b * ρ) / 1 000 000
      weightKg = (lengthM * thicknessUm * widthM * density) / 1_000_000;
      gsm = (thicknessUm * density) / 1000;
    } else if (mode === 'length') {
      weightKg = parseNumeric(targetWeightInput);
      thicknessUm = parseNumeric(thicknessInput);
      density = parseNumeric(densityInput);
      const denom = thicknessUm * widthM * density;
      lengthM = denom > 0 ? (weightKg * 1_000_000) / denom : 0;
      gsm = (thicknessUm * density) / 1000;
    } else {
      // Multilayer laminate
      lengthM = parseNumeric(lengthInput);
      let totalUm = 0;
      let totalGsm = 0;
      let weightedPrice = 0;
      const parts: string[] = [];

      for (const layer of layers) {
        const lUm = Math.max(0, parseNumeric(layer.thicknessUm));
        const lRho = Math.max(0, parseNumeric(layer.density));
        const lGsm = (lUm * lRho) / 1000;
        const mat = materials.find((m) => m.code === layer.materialCode);
        totalUm += lUm;
        totalGsm += lGsm;
        weightedPrice += lGsm * (mat?.price_per_kg || 195);
        parts.push(`${layer.materialCode} ${lUm} мкм`);
      }

      thicknessUm = totalUm;
      gsm = totalGsm;
      density = totalUm > 0 ? (totalGsm * 1000) / totalUm : 0;
      // Weight = Area * GSM / 1000 == (L * widthM * totalGsm) / 1000
      weightKg = (lengthM * widthM * totalGsm) / 1000;
      // Add modest lamination adhesive/process factor (+12 UAH/kg) for 2+ layers
      basePricePerKg = totalGsm > 0 ? weightedPrice / totalGsm + (layers.length > 1 ? 15 : 0) : 195;
      materialCode = layers.map((l) => l.materialCode).join('+');
      materialName = parts.join(' + ');
    }

    const effectiveWeightKg = withWaste ? weightKg * (1 + wastePct / 100) : weightKg;
    const areaM2 = Math.max(0, lengthM * widthM);
    const rollsCount = effectiveWeightKg > 0 ? Math.ceil(effectiveWeightKg / maxRollKg) : 0;
    const pouchesCount = lengthM > 0 ? Math.floor((lengthM * 1000) / cutLengthMm) : 0;

    const unitRate = withPrint
      ? basePricePerKg * (1 + printSurchargePct / 100)
      : basePricePerKg;
    const estimatedUah = Math.max(0, effectiveWeightKg * unitRate);
    const estimatedUsd = usdRate > 0 ? estimatedUah / usdRate : 0;

    // Approximate outer roll diameter (mm) on selected cardboard core (76mm or 152mm)
    const lenPerRollM = rollsCount > 0 ? lengthM / rollsCount : lengthM;
    const thicknessMm = thicknessUm / 1000;
    const outerDiameterMm =
      lenPerRollM > 0 && thicknessMm > 0
        ? Math.sqrt((4 * lenPerRollM * 1000 * thicknessMm) / Math.PI + coreDiameterMm ** 2)
        : coreDiameterMm;

    return {
      lengthM,
      widthM,
      thicknessUm,
      density,
      weightKg,
      effectiveWeightKg,
      areaM2,
      gsm,
      rollsCount,
      pouchesCount,
      estimatedUah,
      estimatedUsd,
      outerDiameterMm: Math.round(outerDiameterMm),
      materialCode,
      materialName,
      meetsMinOrder: effectiveWeightKg >= minOrderKg,
      minOrderProgress: Math.min(100, Math.max(0, (effectiveWeightKg / minOrderKg) * 100)),
    };
  }, [
    mode,
    lengthInput,
    targetWeightInput,
    thicknessInput,
    widthInput,
    widthUnit,
    densityInput,
    layers,
    maxRollKgInput,
    cutLengthMmInput,
    coreDiameterMm,
    withPrint,
    withWaste,
    activeMaterial,
    selectedCode,
    materials,
    minOrderKg,
    printSurchargePct,
    wastePct,
    usdRate,
    t.customDensity,
    t.unitKgM3,
  ]);

  const buildSnapshot = (): CalcSnapshot => ({
    id: `${Date.now()}`,
    timestamp: new Date().toLocaleTimeString(),
    mode,
    materialCode: calc.materialCode,
    materialName: calc.materialName,
    lengthM: roundHalfUp(calc.lengthM, 2),
    widthM: roundHalfUp(calc.widthM, 4),
    thicknessUm: roundHalfUp(calc.thicknessUm, 2),
    density: roundHalfUp(calc.density, 1),
    weightKg: roundHalfUp(calc.effectiveWeightKg, 4),
    areaM2: roundHalfUp(calc.areaM2, 2),
    gsm: roundHalfUp(calc.gsm, 2),
    rollsCount: calc.rollsCount,
    pouchesCount: calc.pouchesCount,
    estimatedUah: Math.round(calc.estimatedUah),
    estimatedUsd: Math.round(calc.estimatedUsd),
    withPrint,
    layers:
      mode === 'multilayer'
        ? layers.map((l) => {
            const mat = materials.find((m) => m.code === l.materialCode);
            return {
              materialCode: l.materialCode,
              materialName: mat ? tField(mat, 'name', lang) : l.materialCode,
              thicknessUm: parseNumeric(l.thicknessUm),
              density: parseNumeric(l.density),
            };
          })
        : undefined,
  });

  const handleSaveToHistory = () => {
    const snap = buildSnapshot();
    setHistory((prev) => [snap, ...prev].slice(0, 8));
    notify(
      lang === 'uk'
        ? `Розрахунок (${formatOmelaNumber(snap.weightKg, 2)} кг) додано до порівняння`
        : `Расчёт (${formatOmelaNumber(snap.weightKg, 2)} кг) добавлен в сравнение`
    );
    api
      .logCalc({
        material_code: snap.materialCode,
        mode: snap.mode,
        length_m: snap.lengthM,
        thickness_um: snap.thicknessUm,
        width_m: snap.widthM,
        density: snap.density,
        weight_kg: snap.weightKg,
        estimated_uah: snap.estimatedUah,
      })
      .catch(() => {});
  };

  const handleCopy = () => {
    const snap = buildSnapshot();
    const text = [
      `POLIGRAFPLAST — ${lang === 'uk' ? 'Розрахунок полімерної плівки' : 'Расчёт полимерной плёнки'}`,
      `${lang === 'uk' ? 'Матеріал' : 'Материал'}: ${snap.materialName}`,
      `${lang === 'uk' ? 'Довжина (L)' : 'Длина (L)'}: ${formatOmelaNumber(snap.lengthM, 2)} м`,
      `${lang === 'uk' ? 'Ширина (b)' : 'Ширина (b)'}: ${formatOmelaNumber(snap.widthM, 3)} м (${Math.round(snap.widthM * 1000)} мм)`,
      `${lang === 'uk' ? 'Товщина (Δ)' : 'Толщина (Δ)'}: ${snap.thicknessUm} мкм`,
      `${lang === 'uk' ? 'Щільність (ρ)' : 'Плотность (ρ)'}: ${snap.density} кг/м³`,
      `${lang === 'uk' ? 'Вага (P)' : 'Вес (P)'}: ${formatOmelaNumber(snap.weightKg, 4)} кг`,
      `${lang === 'uk' ? 'Площа' : 'Площадь'}: ${formatOmelaNumber(snap.areaM2, 2)} м² | GSM: ${formatOmelaNumber(snap.gsm, 2)} г/м²`,
      `${lang === 'uk' ? 'Орієнтовна вартість' : 'Ориентировочная стоимость'}: ~${formatOmelaNumber(snap.estimatedUah, 0)} ₴ (~$${formatOmelaNumber(snap.estimatedUsd, 0)})`,
    ].join('\n');
    navigator.clipboard.writeText(text).then(() => {
      setCopied(true);
      notify(lang === 'uk' ? 'Специфікацію скопійовано в буфер обміну' : 'Спецификация скопирована в буфер обмена');
      setTimeout(() => setCopied(false), 2000);
    });
  };

  const handleScaleToMinOrder = () => {
    if (mode === 'length') {
      setTargetWeightInput(String(minOrderKg));
      return;
    }
    if (calc.weightKg <= 0) return;
    const factor = minOrderKg / calc.weightKg;
    const nextLen = Math.ceil(calc.lengthM * factor);
    setLengthInput(String(nextLen));
  };

  const handleAddLayer = () => {
    if (layers.length >= 4) return;
    setLayers((prev) => [
      ...prev,
      { id: `l-${Date.now()}`, materialCode: 'LDPE', thicknessUm: '40', density: '920' },
    ]);
  };

  const handleUpdateLayer = (id: string, patch: Partial<LaminateLayer>) => {
    setLayers((prev) =>
      prev.map((l) => {
        if (l.id !== id) return l;
        const next = { ...l, ...patch };
        if (patch.materialCode) {
          const mat = materials.find((m) => m.code === patch.materialCode);
          if (mat) next.density = String(mat.density);
        }
        return next;
      })
    );
  };

  const handleRemoveLayer = (id: string) => {
    if (layers.length <= 1) return;
    setLayers((prev) => prev.filter((l) => l.id !== id));
  };

  return (
    <section
      id="calculator"
      className="bg-white text-[#0D141C] py-20 lg:py-28 border-t border-[#E2E8F0]"
    >
      <div className="max-w-[1440px] mx-auto px-6 md:px-14 lg:px-20">
        {/* Header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10">
          <div>
            <div className="inline-flex items-center gap-2.5 text-xs font-bold uppercase tracking-[0.22em] text-[#2A92A9] mb-3">
              <Calculator className="w-4 h-4" />
              <span>{t.eyebrow}</span>
            </div>
            <h2 className="heading-display text-3xl sm:text-4xl lg:text-[44px] uppercase">
              <span className="font-bold">{t.titleBold}</span>{' '}
              <span className="font-light text-[#2A3748]">{t.titleLight}</span>
            </h2>
            <p className="mt-3 text-[#5B6674] max-w-3xl text-sm sm:text-base leading-relaxed">
              {t.subtitle}
            </p>
          </div>

          {/* Mode Tabs */}
          <div className="inline-flex flex-wrap border border-[#CBD5E1] bg-[#F3F6F9] p-1 self-start no-print">
            {(
              [
                { id: 'weight', label: t.modes.weight, icon: Scale },
                { id: 'length', label: t.modes.length, icon: Ruler },
                { id: 'multilayer', label: t.modes.multilayer, icon: Layers },
              ] as const
            ).map((m) => {
              const Icon = m.icon;
              const active = mode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMode(m.id)}
                  className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs font-bold uppercase tracking-wider transition-all cursor-pointer ${
                    active
                      ? 'bg-[#0D141C] text-[#3FDBFD]'
                      : 'text-[#475569] hover:text-[#0D141C]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{m.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Linked Product Banner */}
        {linkedProduct && (
          <div className="mb-6 px-5 py-3 bg-[#E6F7FB] border-l-4 border-[#00B8D9] flex items-center justify-between text-sm">
            <span>
              <Sparkles className="w-4 h-4 inline text-[#2A92A9] mr-2" />
              {lang === 'uk'
                ? 'Параметри автоматично підставлено для:'
                : 'Параметры автоматически подставлены для:'}{' '}
              <strong className="text-[#0D141C]">{linkedProduct}</strong>
            </span>
            <button
              type="button"
              onClick={() => setLinkedProduct('')}
              className="text-xs uppercase font-bold text-[#2A92A9] hover:underline cursor-pointer"
            >
              ×
            </button>
          </div>
        )}

        {/* Main Calculator Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 border border-[#CBD5E1] shadow-xl shadow-slate-200/60">
          {/* LEFT: Inputs & Material Presets */}
          <div className="lg:col-span-7 p-6 sm:p-9 bg-white">
            {/* Material Quick-Select Presets (for Weight & Length modes) */}
            {mode !== 'multilayer' && (
              <div className="mb-7">
                <label className="block text-xs font-bold tracking-wider text-[#475569] mb-3">
                  {t.presetsLabel}
                </label>
                <div className="flex flex-wrap gap-2">
                  {materials.map((mat) => {
                    const isSelected = selectedCode === mat.code;
                    return (
                      <button
                        key={mat.id}
                        type="button"
                        onClick={() => handleSelectMaterial(mat)}
                        title={tField(mat, 'description', lang)}
                        className={`px-3 py-2 text-xs border transition-all cursor-pointer flex items-center gap-2 ${
                          isSelected
                            ? 'bg-[#0D141C] text-white border-[#0D141C]'
                            : 'bg-[#F8FAFC] text-[#1E293B] border-[#CBD5E1] hover:border-[#00B8D9]'
                        }`}
                      >
                        <span className="font-bold">{mat.code}</span>
                        <span
                          className={`font-mono text-[11px] px-1.5 py-0.5 ${
                            isSelected ? 'bg-[#00B8D9] text-[#0D141C] font-bold' : 'bg-[#E2E8F0] text-[#334155]'
                          }`}
                        >
                          {mat.density}
                        </span>
                      </button>
                    );
                  })}
                </div>
                {activeMaterial && (
                  <p className="mt-2.5 text-xs text-[#64748B] flex items-center gap-1.5">
                    <Info className="w-3.5 h-3.5 text-[#2A92A9] shrink-0" />
                    <span>
                      <strong>{tField(activeMaterial, 'name', lang)}</strong> —{' '}
                      {tField(activeMaterial, 'description', lang)}
                    </span>
                  </p>
                )}
              </div>
            )}

            {/* Single-layer Inputs (Exact Omela 4 fields + Width unit switch) */}
            {mode !== 'multilayer' ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                {/* Field 1: Length OR Target Weight */}
                {mode === 'weight' ? (
                  <div>
                    <label
                      htmlFor="calc-length"
                      className="block text-xs font-bold tracking-wider text-[#334155] mb-2"
                    >
                      {t.lengthLabel} ({t.unitM})
                    </label>
                    <div className="relative">
                      <input
                        id="calc-length"
                        type="text"
                        inputMode="decimal"
                        value={lengthInput}
                        onChange={(e) => setLengthInput(e.target.value)}
                        className="w-full h-12 px-4 pr-14 border border-[#CBD5E1] focus:border-[#00B8D9] focus:outline-none font-mono text-lg font-semibold text-[#0D141C] bg-[#F8FAFC] focus:bg-white transition-colors"
                      />
                      <span className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-bold text-[#64748B]">
                        {t.unitM}
                      </span>
                    </div>
                  </div>
                ) : (
                  <div>
                    <label
                      htmlFor="calc-target-weight"
                      className="block text-xs font-bold tracking-wider text-[#334155] mb-2"
                    >
                      {t.weightInputLabel} ({t.unitKg})
                    </label>
                    <div className="relative">
                      <input
                        id="calc-target-weight"
                        type="text"
                        inputMode="decimal"
                        value={targetWeightInput}
                        onChange={(e) => setTargetWeightInput(e.target.value)}
                        className="w-full h-12 px-4 pr-14 border border-[#00B8D9] focus:outline-none font-mono text-lg font-semibold text-[#0D141C] bg-[#F0FBFD]"
                      />
                      <span className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-bold text-[#2A92A9]">
                        {t.unitKg}
                      </span>
                    </div>
                  </div>
                )}

                {/* Field 2: Thickness (µm) + tactile range slider */}
                <div>
                  <label
                    htmlFor="calc-thickness"
                    className="block text-xs font-bold tracking-wider text-[#334155] mb-2"
                  >
                    {t.thicknessLabel} ({t.unitUm})
                  </label>
                  <div className="relative">
                    <input
                      id="calc-thickness"
                      type="text"
                      inputMode="decimal"
                      value={thicknessInput}
                      onChange={(e) => setThicknessInput(e.target.value)}
                      className="w-full h-12 px-4 pr-16 border border-[#CBD5E1] focus:border-[#00B8D9] focus:outline-none font-mono text-lg font-semibold text-[#0D141C] bg-[#F8FAFC] focus:bg-white transition-colors"
                    />
                    <span className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-bold text-[#64748B]">
                      {t.unitUm}
                    </span>
                  </div>
                  <input
                    type="range"
                    aria-label="Thickness slider"
                    min={12}
                    max={150}
                    step={1}
                    value={Math.min(150, Math.max(12, parseNumeric(thicknessInput)))}
                    onChange={(e) => setThicknessInput(e.target.value)}
                    className="pp-range mt-2.5 no-print"
                  />
                </div>

                {/* Field 3: Width (m or mm toggle) */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label
                      htmlFor="calc-width"
                      className="text-xs font-bold tracking-wider text-[#334155]"
                    >
                      {t.widthLabel}
                    </label>
                    <div className="inline-flex border border-[#CBD5E1] text-[11px] font-bold">
                      <button
                        type="button"
                        onClick={() => handleWidthUnitToggle('m')}
                        className={`px-2 py-0.5 cursor-pointer ${
                          widthUnit === 'm' ? 'bg-[#0D141C] text-white' : 'text-[#64748B]'
                        }`}
                      >
                        {t.unitM}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleWidthUnitToggle('mm')}
                        className={`px-2 py-0.5 cursor-pointer ${
                          widthUnit === 'mm' ? 'bg-[#0D141C] text-white' : 'text-[#64748B]'
                        }`}
                      >
                        {t.unitMm}
                      </button>
                    </div>
                  </div>
                  <div className="relative">
                    <input
                      id="calc-width"
                      type="text"
                      inputMode="decimal"
                      value={widthInput}
                      onChange={(e) => setWidthInput(e.target.value)}
                      className="w-full h-12 px-4 pr-14 border border-[#CBD5E1] focus:border-[#00B8D9] focus:outline-none font-mono text-lg font-semibold text-[#0D141C] bg-[#F8FAFC] focus:bg-white transition-colors"
                    />
                    <span className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-bold text-[#64748B]">
                      {widthUnit === 'm' ? t.unitM : t.unitMm}
                    </span>
                  </div>
                </div>

                {/* Field 4: Density (kg/m³) */}
                <div>
                  <label
                    htmlFor="calc-density"
                    className="block text-xs font-bold tracking-wider text-[#334155] mb-2"
                  >
                    {t.densityLabel} ({t.unitKgM3})
                  </label>
                  <div className="relative">
                    <input
                      id="calc-density"
                      type="text"
                      inputMode="decimal"
                      value={densityInput}
                      onChange={(e) => handleDensityChange(e.target.value)}
                      className="w-full h-12 px-4 pr-16 border border-[#CBD5E1] focus:border-[#00B8D9] focus:outline-none font-mono text-lg font-semibold text-[#0D141C] bg-[#F8FAFC] focus:bg-white transition-colors"
                    />
                    <span className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-bold text-[#64748B]">
                      {t.unitKgM3}
                    </span>
                  </div>
                </div>
              </div>
            ) : (
              /* MULTILAYER LAMINATE BUILDER */
              <div className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-[#334155] mb-2">
                      {t.lengthLabel} ({t.unitM})
                    </label>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={lengthInput}
                      onChange={(e) => setLengthInput(e.target.value)}
                      className="w-full h-11 px-4 border border-[#CBD5E1] focus:border-[#00B8D9] focus:outline-none font-mono text-base font-semibold bg-[#F8FAFC]"
                    />
                  </div>
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <label className="text-xs font-bold uppercase tracking-wider text-[#334155]">
                        {t.widthLabel}
                      </label>
                      <div className="inline-flex border border-[#CBD5E1] text-[11px] font-bold">
                        <button
                          type="button"
                          onClick={() => handleWidthUnitToggle('m')}
                          className={`px-2 py-0.5 cursor-pointer ${
                            widthUnit === 'm' ? 'bg-[#0D141C] text-white' : 'text-[#64748B]'
                          }`}
                        >
                          {t.unitM}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleWidthUnitToggle('mm')}
                          className={`px-2 py-0.5 cursor-pointer ${
                            widthUnit === 'mm' ? 'bg-[#0D141C] text-white' : 'text-[#64748B]'
                          }`}
                        >
                          {t.unitMm}
                        </button>
                      </div>
                    </div>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={widthInput}
                      onChange={(e) => setWidthInput(e.target.value)}
                      className="w-full h-11 px-4 border border-[#CBD5E1] focus:border-[#00B8D9] focus:outline-none font-mono text-base font-semibold bg-[#F8FAFC]"
                    />
                  </div>
                </div>

                {/* Layer Stack Rows */}
                <div className="space-y-3 pt-2">
                  {layers.map((layer, idx) => (
                    <div
                      key={layer.id}
                      className="grid grid-cols-12 gap-2 items-center p-3 bg-[#F8FAFC] border border-[#E2E8F0]"
                    >
                      <div className="col-span-12 sm:col-span-5 flex items-center gap-2">
                        <span
                          className="w-3 h-8 shrink-0"
                          style={{ backgroundColor: LAYER_COLORS[idx % LAYER_COLORS.length] }}
                        />
                        <select
                          value={layer.materialCode}
                          onChange={(e) =>
                            handleUpdateLayer(layer.id, { materialCode: e.target.value })
                          }
                          className="w-full h-10 px-2.5 border border-[#CBD5E1] bg-white text-xs font-bold text-[#0D141C]"
                        >
                          {materials.map((m) => (
                            <option key={m.code} value={m.code}>
                              {m.code} — {m.density} {t.unitKgM3}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="col-span-5 sm:col-span-3">
                        <div className="relative">
                          <input
                            type="text"
                            inputMode="decimal"
                            value={layer.thicknessUm}
                            onChange={(e) =>
                              handleUpdateLayer(layer.id, { thicknessUm: e.target.value })
                            }
                            className="w-full h-10 px-2.5 pr-10 border border-[#CBD5E1] bg-white font-mono text-sm font-semibold"
                          />
                          <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-[#64748B]">
                            {t.unitUm}
                          </span>
                        </div>
                      </div>

                      <div className="col-span-5 sm:col-span-3">
                        <div className="relative">
                          <input
                            type="text"
                            inputMode="decimal"
                            value={layer.density}
                            onChange={(e) =>
                              handleUpdateLayer(layer.id, { density: e.target.value })
                            }
                            className="w-full h-10 px-2.5 pr-12 border border-[#CBD5E1] bg-white font-mono text-sm"
                          />
                          <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-[#64748B]">
                            кг/м³
                          </span>
                        </div>
                      </div>

                      <div className="col-span-2 sm:col-span-1 flex justify-end">
                        <button
                          type="button"
                          onClick={() => handleRemoveLayer(layer.id)}
                          disabled={layers.length <= 1}
                          className="p-2 text-[#94A3B8] hover:text-red-500 disabled:opacity-30 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}

                  {layers.length < 4 && (
                    <button
                      type="button"
                      onClick={handleAddLayer}
                      className="inline-flex items-center gap-2 px-4 py-2 text-xs font-bold uppercase tracking-wider border border-dashed border-[#2A92A9] text-[#2A92A9] hover:bg-[#F0FBFD] cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      <span>{t.addLayer}</span>
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Production Options Row */}
            <div className="mt-7 pt-6 border-t border-[#E2E8F0] grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#64748B] mb-1.5">
                  {t.rollWeightInput}
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={maxRollKgInput}
                  onChange={(e) => setMaxRollKgInput(e.target.value)}
                  className="w-full h-10 px-3 border border-[#CBD5E1] font-mono text-sm bg-[#F8FAFC]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#64748B] mb-1.5">
                  {t.cutLengthInput}
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={cutLengthMmInput}
                  onChange={(e) => setCutLengthMmInput(e.target.value)}
                  className="w-full h-10 px-3 border border-[#CBD5E1] font-mono text-sm bg-[#F8FAFC]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#64748B] mb-1.5">
                  {lang === 'uk' ? 'Шпуля (втулка)' : 'Шпуля (втулка)'}
                </label>
                <div className="grid grid-cols-2 h-10 border border-[#CBD5E1] font-mono text-xs font-bold">
                  <button
                    type="button"
                    onClick={() => setCoreDiameterMm(76)}
                    className={`cursor-pointer transition-colors ${
                      coreDiameterMm === 76 ? 'bg-[#0D141C] text-[#3FDBFD]' : 'bg-[#F8FAFC] text-[#475569]'
                    }`}
                  >
                    Ø 76 мм
                  </button>
                  <button
                    type="button"
                    onClick={() => setCoreDiameterMm(152)}
                    className={`cursor-pointer transition-colors ${
                      coreDiameterMm === 152 ? 'bg-[#0D141C] text-[#3FDBFD]' : 'bg-[#F8FAFC] text-[#475569]'
                    }`}
                  >
                    Ø 152 мм
                  </button>
                </div>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-6">
              <label className="inline-flex items-center gap-2.5 text-sm text-[#334155] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={withPrint}
                  onChange={(e) => setWithPrint(e.target.checked)}
                  className="w-4 h-4 accent-[#2A92A9]"
                />
                <span>
                  {t.withPrint} <span className="font-mono text-xs text-[#64748B]">(+{printSurchargePct}%)</span>
                </span>
              </label>

              <label className="inline-flex items-center gap-2.5 text-sm text-[#334155] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={withWaste}
                  onChange={(e) => setWithWaste(e.target.checked)}
                  className="w-4 h-4 accent-[#2A92A9]"
                />
                <span>
                  {t.withWaste} <span className="font-mono text-xs text-[#64748B]">(+{wastePct}%)</span>
                </span>
              </label>
            </div>

            {/* Live Engineering Blueprint SVG Roll & Layer Diagram */}
            <div className="mt-7 p-4 pp-calc-blueprint border border-[#CBD5E1]">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <svg viewBox="0 0 340 96" className="w-full sm:w-[300px] h-24 shrink-0">
                  {/* Film Roll Cylinder */}
                  <ellipse cx="48" cy="48" rx="22" ry="34" fill="#1E293B" stroke="#00B8D9" strokeWidth="2" />
                  <ellipse cx="48" cy="48" rx="8" ry="13" fill="#F3F6F9" stroke="#2A92A9" strokeWidth="1.5" />
                  <path
                    d="M48 14 L152 14 A22 34 0 0 1 152 82 L48 82"
                    fill="#0D141C"
                    stroke="#00B8D9"
                    strokeWidth="2"
                  />
                  <ellipse cx="152" cy="48" rx="22" ry="34" fill="#162331" stroke="#3FDBFD" strokeWidth="2" />
                  <ellipse cx="152" cy="48" rx="8" ry="13" fill="#0D141C" stroke="#3FDBFD" strokeWidth="1.5" />
                  {/* Unwinding film sheet */}
                  <polygon
                    points="152,82 295,82 325,52 174,52"
                    fill="rgba(0,184,217,0.18)"
                    stroke="#00B8D9"
                    strokeWidth="1.5"
                    strokeDasharray="4 3"
                  />
                  {/* Width callout */}
                  <line x1="48" y1="6" x2="152" y2="6" stroke="#2A92A9" strokeWidth="1.2" />
                  <text x="100" y="11" textAnchor="middle" fontSize="9" fill="#0D141C" fontFamily="JetBrains Mono">
                    b = {roundHalfUp(calc.widthM * 1000, 0)} мм
                  </text>
                  {/* Diameter callout */}
                  <text x="235" y="34" textAnchor="middle" fontSize="9" fill="#334155" fontFamily="JetBrains Mono">
                    Ø ~{calc.outerDiameterMm} мм (шп.{coreDiameterMm})
                  </text>
                  <text x="242" y="70" textAnchor="middle" fontSize="9" fill="#0D141C" fontFamily="JetBrains Mono">
                    Δ = {roundHalfUp(calc.thicknessUm, 1)} мкм
                  </text>
                </svg>

                {/* Layer Proportion Bar */}
                <div className="flex-1 min-w-[200px]">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#475569] mb-2">
                    {lang === 'uk' ? 'Структура плівки' : 'Структура плёнки'}:{' '}
                    <span className="font-mono text-[#0D141C]">{calc.materialName}</span>
                  </div>
                  <div className="h-4 w-full flex overflow-hidden border border-[#CBD5E1] bg-white">
                    {mode === 'multilayer' ? (
                      layers.map((l, idx) => {
                        const pct =
                          calc.thicknessUm > 0
                            ? (parseNumeric(l.thicknessUm) / calc.thicknessUm) * 100
                            : 100 / layers.length;
                        return (
                          <div
                            key={l.id}
                            style={{
                              width: `${Math.max(8, pct)}%`,
                              backgroundColor: LAYER_COLORS[idx % LAYER_COLORS.length],
                            }}
                            title={`${l.materialCode} ${l.thicknessUm} мкм`}
                          />
                        );
                      })
                    ) : (
                      <div className="w-full bg-[#00B8D9]" />
                    )}
                  </div>
                  <div className="mt-2 font-mono text-[11px] text-[#64748B]">
                    P = ({formatOmelaNumber(calc.lengthM, 1)} × {roundHalfUp(calc.thicknessUm, 1)} ×{' '}
                    {roundHalfUp(calc.widthM, 3)} × {roundHalfUp(calc.density, 0)}) / 1 000 000
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* RIGHT: Live High-Contrast Engineering Results Panel */}
          <div className="lg:col-span-5 pp-calc-result-panel text-white p-6 sm:p-9 flex flex-col justify-between">
            <div>
              <div className="text-xs font-bold uppercase tracking-[0.2em] text-[#3FDBFD] mb-2">
                {mode === 'length' ? t.resultLength : t.resultWeight}
              </div>

              {/* Primary Big Live Result (Exact Omela 4-decimal formatting!) */}
              <div className="flex items-baseline gap-3 pb-6 border-b border-white/15">
                <span
                  data-testid="calc-primary-result"
                  className="font-mono text-4xl sm:text-5xl font-bold text-white tracking-tight"
                >
                  {mode === 'length'
                    ? formatOmelaNumber(calc.lengthM, 2)
                    : formatOmelaNumber(calc.effectiveWeightKg, 4)}
                </span>
                <span className="text-xl font-light text-[#3FDBFD]">
                  {mode === 'length' ? t.unitM : t.unitKg}
                </span>
              </div>

              {/* Secondary Result when in Length Mode or Waste toggle active */}
              {mode === 'weight' && withWaste && (
                <div className="mt-3 text-xs font-mono text-white/60">
                  {lang === 'uk' ? 'Чиста вага без запасу:' : 'Чистый вес без запаса:'}{' '}
                  <span className="text-white">{formatOmelaNumber(calc.weightKg, 4)} кг</span>
                </div>
              )}

              {/* Min Order 50kg Progress Bar */}
              <div className="mt-6 p-4 bg-[#14202C] border border-white/10">
                <div className="flex items-center justify-between text-xs mb-2">
                  <span className="flex items-center gap-1.5 font-medium">
                    {calc.meetsMinOrder ? (
                      <>
                        <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                        <span className="text-emerald-300">
                          {t.minOrderOk} ({minOrderKg} кг)
                        </span>
                      </>
                    ) : (
                      <>
                        <AlertTriangle className="w-4 h-4 text-amber-400" />
                        <span className="text-amber-300">
                          {t.minOrderWarn} ({minOrderKg} кг)
                        </span>
                      </>
                    )}
                  </span>
                  <span className="font-mono text-white/80">
                    {Math.round(calc.minOrderProgress)}%
                  </span>
                </div>
                <div className="w-full h-1.5 bg-white/10 overflow-hidden">
                  <div
                    className={`h-full transition-all duration-300 ${
                      calc.meetsMinOrder ? 'bg-emerald-400' : 'bg-amber-400'
                    }`}
                    style={{ width: `${calc.minOrderProgress}%` }}
                  />
                </div>
                {!calc.meetsMinOrder && calc.weightKg > 0 && (
                  <button
                    type="button"
                    onClick={handleScaleToMinOrder}
                    className="mt-2.5 text-[11px] font-bold uppercase tracking-wider text-[#3FDBFD] hover:underline cursor-pointer"
                  >
                    + {lang === 'uk' ? `Збільшити метраж до ${minOrderKg} кг` : `Увеличить метраж до ${minOrderKg} кг`}
                  </button>
                )}
              </div>

              {/* Engineering Metrics Grid */}
              <div className="grid grid-cols-2 gap-3 mt-5">
                <div className="p-3.5 bg-white/[0.04] border border-white/10">
                  <div className="text-[11px] uppercase tracking-wider text-white/55">
                    {t.areaLabel}
                  </div>
                  <div className="font-mono text-lg font-bold text-white mt-1">
                    {formatOmelaNumber(calc.areaM2, 2)} <span className="text-xs font-normal text-white/60">м²</span>
                  </div>
                </div>

                <div className="p-3.5 bg-white/[0.04] border border-white/10">
                  <div className="text-[11px] uppercase tracking-wider text-white/55">
                    {t.gsmLabel}
                  </div>
                  <div className="font-mono text-lg font-bold text-white mt-1">
                    {formatOmelaNumber(calc.gsm, 2)} <span className="text-xs font-normal text-white/60">г/м²</span>
                  </div>
                </div>

                <div className="p-3.5 bg-white/[0.04] border border-white/10">
                  <div className="text-[11px] uppercase tracking-wider text-white/55">
                    {t.rollsLabel}
                  </div>
                  <div className="font-mono text-lg font-bold text-white mt-1">
                    {calc.rollsCount} <span className="text-xs font-normal text-white/60">шт</span>
                  </div>
                </div>

                <div className="p-3.5 bg-white/[0.04] border border-white/10">
                  <div className="text-[11px] uppercase tracking-wider text-white/55">
                    {t.pouchesLabel}
                  </div>
                  <div className="font-mono text-lg font-bold text-white mt-1">
                    {formatOmelaNumber(calc.pouchesCount, 0)} <span className="text-xs font-normal text-white/60">шт</span>
                  </div>
                </div>
              </div>

              {/* Estimated Cost Highlight */}
              <div className="mt-5 p-4 bg-gradient-to-r from-[#2A92A9]/25 to-[#00B8D9]/10 border border-[#00B8D9]/40">
                <div className="text-[11px] uppercase tracking-wider text-[#7FB8C7]">
                  {t.estPriceLabel}
                </div>
                <div className="flex items-baseline justify-between mt-1">
                  <span className="font-mono text-2xl font-bold text-white">
                    ~{formatOmelaNumber(calc.estimatedUah, 0)} ₴
                  </span>
                  <span className="font-mono text-sm text-[#3FDBFD]">
                    ~${formatOmelaNumber(calc.estimatedUsd, 0)}
                  </span>
                </div>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="mt-7 space-y-3 no-print">
              <button
                type="button"
                onClick={() => onOrderWithCalc(buildSnapshot(), linkedProduct)}
                className="pp-luxury-btn w-full py-4 font-bold text-xs uppercase tracking-[0.14em] flex items-center justify-center gap-2.5 cursor-pointer"
              >
                <Send className="w-4 h-4" />
                <span>{t.sendToOrder}</span>
              </button>

              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={handleSaveToHistory}
                  className="py-2.5 px-2 border border-white/20 hover:border-[#00B8D9] text-[11px] font-medium text-white/85 hover:text-[#3FDBFD] flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <BookmarkPlus className="w-3.5 h-3.5" />
                  <span className="truncate">{lang === 'uk' ? 'Зберегти' : 'Сохранить'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="py-2.5 px-2 border border-white/20 hover:border-[#00B8D9] text-[11px] font-medium text-white/85 hover:text-[#3FDBFD] flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span className="truncate">{copied ? t.copied : lang === 'uk' ? 'Копія' : 'Копия'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="py-2.5 px-2 border border-white/20 hover:border-[#00B8D9] text-[11px] font-medium text-white/85 hover:text-[#3FDBFD] flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span className="truncate">PDF</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Saved Comparison History */}
        {history.length > 0 && (
          <div className="mt-10 border border-[#CBD5E1] bg-[#F8FAFC] p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-sm uppercase tracking-wider text-[#0D141C]">
                {t.historyTitle} ({history.length})
              </h3>
              <button
                type="button"
                onClick={() => setHistory([])}
                className="text-xs font-bold uppercase text-[#64748B] hover:text-red-600 cursor-pointer"
              >
                {t.clearHistory}
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#CBD5E1] text-[#64748B] uppercase">
                    <th className="py-2 pr-4">{lang === 'uk' ? 'Матеріал' : 'Материал'}</th>
                    <th className="py-2 pr-4">L (м)</th>
                    <th className="py-2 pr-4">Δ (мкм)</th>
                    <th className="py-2 pr-4">b (м)</th>
                    <th className="py-2 pr-4">ρ (кг/м³)</th>
                    <th className="py-2 pr-4 font-bold text-[#0D141C]">{lang === 'uk' ? 'Вага (кг)' : 'Вес (кг)'}</th>
                    <th className="py-2 pr-4">{lang === 'uk' ? 'Оцінка' : 'Оценка'}</th>
                    <th className="py-2 text-right" />
                  </tr>
                </thead>
                <tbody>
                  {history.map((item) => (
                    <tr key={item.id} className="border-b border-[#E2E8F0]">
                      <td className="py-2.5 pr-4 font-semibold text-[#0D141C]">{item.materialName}</td>
                      <td className="py-2.5 pr-4 font-mono">{formatOmelaNumber(item.lengthM, 1)}</td>
                      <td className="py-2.5 pr-4 font-mono">{item.thicknessUm}</td>
                      <td className="py-2.5 pr-4 font-mono">{item.widthM}</td>
                      <td className="py-2.5 pr-4 font-mono">{item.density}</td>
                      <td className="py-2.5 pr-4 font-mono font-bold text-[#2A92A9]">
                        {formatOmelaNumber(item.weightKg, 4)} кг
                      </td>
                      <td className="py-2.5 pr-4 font-mono">~{formatOmelaNumber(item.estimatedUah, 0)} ₴</td>
                      <td className="py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => onOrderWithCalc(item)}
                          className="text-[#2A92A9] font-bold hover:underline cursor-pointer"
                        >
                          {lang === 'uk' ? 'Замовити →' : 'Заказать →'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Reference Formula & Polymer Density Table (Exact Omela Reference Section!) */}
        <div className="mt-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-5 p-6 bg-[#F3F6F9] border border-[#E2E8F0]">
            <h3 className="font-bold text-sm uppercase tracking-wider text-[#0D141C] mb-3">
              {t.formulaTitle}
            </h3>
            <div className="p-4 bg-[#0D141C] text-[#3FDBFD] font-mono text-base sm:text-lg text-center tracking-wide">
              P = (L × Δ × b × ρ) / 1 000 000
            </div>
            <ul className="mt-4 space-y-1.5 text-xs text-[#475569]">
              <li><strong className="font-mono text-[#0D141C]">P</strong> — {lang === 'uk' ? 'вага плівки (кг)' : 'вес плёнки (кг)'}</li>
              <li><strong className="font-mono text-[#0D141C]">L</strong> — {lang === 'uk' ? 'довжина полотна в рулоні (м)' : 'длина полотна в рулоне (м)'}</li>
              <li><strong className="font-mono text-[#0D141C]">Δ</strong> — {lang === 'uk' ? 'товщина плівки (мкм)' : 'толщина плёнки (мкм)'}</li>
              <li><strong className="font-mono text-[#0D141C]">b</strong> — {lang === 'uk' ? 'ширина плівки (м)' : 'ширина плёнки (м)'}</li>
              <li><strong className="font-mono text-[#0D141C]">ρ</strong> — {lang === 'uk' ? 'питома щільність полімеру (кг/м³)' : 'удельная плотность полимера (кг/м³)'}</li>
            </ul>
          </div>

          <div className="lg:col-span-7 p-6 bg-[#F3F6F9] border border-[#E2E8F0]">
            <h3 className="font-bold text-sm uppercase tracking-wider text-[#0D141C] mb-3">
              {t.refTableTitle}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {materials.map((mat) => (
                <button
                  key={mat.id}
                  type="button"
                  onClick={() => {
                    setMode('weight');
                    handleSelectMaterial(mat);
                  }}
                  className="flex items-center justify-between p-3 bg-white border border-[#E2E8F0] hover:border-[#00B8D9] text-left transition-colors cursor-pointer group"
                >
                  <div className="pr-3">
                    <div className="text-xs font-bold text-[#0D141C] group-hover:text-[#2A92A9]">
                      {tField(mat, 'name', lang)}
                    </div>
                    <div className="text-[11px] text-[#64748B]">{mat.typical_thickness}</div>
                  </div>
                  <span className="font-mono text-xs font-bold px-2.5 py-1 bg-[#0D141C] text-[#3FDBFD] shrink-0">
                    {mat.density} {t.unitKgM3}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
