import { FormEvent, useMemo, useState } from 'react';
import { Download, Fuel, Plus, Trash2 } from 'lucide-react';
import { BikeSettings, FuelEntry } from '../types';
import {
  computeFuelMetrics,
  convertDistance,
  distanceUnitLabel,
  formatShortDate,
} from '../utils/geo';
import { exportFuelCsv } from '../utils/export';

interface FuelViewProps {
  entries: FuelEntry[];
  settings: BikeSettings;
  onAddEntry: (entry: Omit<FuelEntry, 'id' | 'computedKmPerL' | 'distanceSincePrev'>) => void;
  onDeleteEntry: (id: string) => void;
  onSetTankFull: () => void;
}

export function FuelView({
  entries,
  settings,
  onAddEntry,
  onDeleteEntry,
  onSetTankFull,
}: FuelViewProps) {
  const { enriched, averageKmPerL, totalSpent, totalLiters, avgCostPerKm } = useMemo(
    () => computeFuelMetrics(entries),
    [entries]
  );

  const [odometerInput, setOdometerInput] = useState(
    settings.odometerKm > 0 ? settings.odometerKm.toFixed(1) : ''
  );
  const [litersInput, setLitersInput] = useState('3.5');
  const [priceInput, setPriceInput] = useState(String(settings.defaultFuelPrice));
  const [stationInput, setStationInput] = useState('');
  const [fullTank, setFullTank] = useState(true);
  const [formError, setFormError] = useState<string | null>(null);

  const effectiveKmPerL = averageKmPerL ?? settings.targetEfficiencyKmPerL;
  const tankPct = Math.max(
    0,
    Math.min(100, (settings.estimatedFuelInTankLiters / Math.max(1, settings.tankCapacityLiters)) * 100)
  );
  const estRangeKm = settings.estimatedFuelInTankLiters * effectiveKmPerL;
  const isReserve = settings.estimatedFuelInTankLiters <= settings.reserveLiters;

  const trendSamples = useMemo(
    () =>
      [...enriched]
        .filter((e) => typeof e.computedKmPerL === 'number' && Number.isFinite(e.computedKmPerL))
        .sort((a, b) => a.odometerKm - b.odometerKm),
    [enriched]
  );

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const odo = parseFloat(odometerInput);
    const liters = parseFloat(litersInput);
    const price = parseFloat(priceInput);

    if (Number.isNaN(odo) || odo < 0) {
      setFormError('Enter a valid odometer reading.');
      return;
    }
    if (Number.isNaN(liters) || liters <= 0 || liters > 25) {
      setFormError('Enter fuel volume between 0.1 and 25 liters.');
      return;
    }
    if (Number.isNaN(price) || price < 0) {
      setFormError('Enter a valid price per liter.');
      return;
    }

    setFormError(null);
    onAddEntry({
      date: Date.now(),
      odometerKm: odo,
      liters,
      pricePerLiter: price,
      totalCost: liters * price,
      fullTank,
      station: stationInput.trim() || 'Fuel station',
    });

    setStationInput('');
    setOdometerInput(odo.toFixed(1));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E4E7EC] dark:border-[#1E222B] pb-5">
        <div>
          <h2 className="font-display text-3xl font-bold tracking-tight text-[#111318] dark:text-[#F5F7FA]">
            Fuel &amp; mileage
          </h2>
          <p className="mt-1 text-sm text-[#667085] dark:text-[#8B93A1]">
            {settings.tankCapacityLiters.toFixed(1)} L tank · {settings.reserveLiters.toFixed(1)} L reserve
          </p>
        </div>
        {entries.length > 0 && (
          <button
            type="button"
            onClick={() => exportFuelCsv(enriched, settings.currency)}
            className="min-h-[40px] inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[#D0D5DD] dark:border-[#2C323E] bg-white dark:bg-[#14171D] text-sm font-medium text-[#111318] dark:text-[#F5F7FA] hover:bg-[#F9FAFB] dark:hover:bg-[#1B1F27] transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            <Download className="w-4 h-4" />
            Export CSV
          </button>
        )}
      </div>

      {/* KPI Summary Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-[#E4E7EC] dark:border-[#232730] bg-white dark:bg-[#111318] p-4">
          <p className="text-xs text-[#667085] dark:text-[#8B93A1]">
            {averageKmPerL ? 'Tank-to-tank avg' : 'Target mileage'}
          </p>
          <p className="mt-1 font-display text-3xl font-bold tabular-nums text-[#111318] dark:text-[#F5F7FA]">
            {effectiveKmPerL.toFixed(1)}{' '}
            <span className="text-base font-sans font-medium text-[#667085] dark:text-[#8B93A1]">
              km/L
            </span>
          </p>
        </div>
        <div className="rounded-xl border border-[#E4E7EC] dark:border-[#232730] bg-white dark:bg-[#111318] p-4">
          <p className="text-xs text-[#667085] dark:text-[#8B93A1]">Est. range left</p>
          <p
            className={`mt-1 font-display text-3xl font-bold tabular-nums ${
              isReserve ? 'text-[#B57B00] dark:text-[#E5A00D]' : 'text-[#111318] dark:text-[#F5F7FA]'
            }`}
          >
            {Math.round(convertDistance(estRangeKm, settings.unit))}{' '}
            <span className="text-base font-sans font-medium text-[#667085] dark:text-[#8B93A1]">
              {distanceUnitLabel(settings.unit)}
            </span>
          </p>
        </div>
        <div className="rounded-xl border border-[#E4E7EC] dark:border-[#232730] bg-white dark:bg-[#111318] p-4">
          <p className="text-xs text-[#667085] dark:text-[#8B93A1]">Total fuel spend</p>
          <p className="mt-1 font-display text-3xl font-bold tabular-nums text-[#111318] dark:text-[#F5F7FA]">
            <span className="text-lg font-sans font-medium text-[#667085] dark:text-[#8B93A1] mr-1">
              {settings.currency}
            </span>
            {Math.round(totalSpent).toLocaleString()}
          </p>
        </div>
        <div className="rounded-xl border border-[#E4E7EC] dark:border-[#232730] bg-white dark:bg-[#111318] p-4">
          <p className="text-xs text-[#667085] dark:text-[#8B93A1]">Cost per km</p>
          <p className="mt-1 font-display text-3xl font-bold tabular-nums text-[#111318] dark:text-[#F5F7FA]">
            {avgCostPerKm !== null ? (
              <>
                <span className="text-lg font-sans font-medium text-[#667085] dark:text-[#8B93A1] mr-1">
                  {settings.currency}
                </span>
                {avgCostPerKm.toFixed(2)}
              </>
            ) : (
              <span className="text-xl text-[#667085] dark:text-[#8B93A1]">--</span>
            )}
          </p>
        </div>
      </div>

      {/* Main Split: Log Form + Tank Gauge & Trend Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Log fill-up form */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-5 rounded-xl border border-[#E4E7EC] dark:border-[#232730] bg-white dark:bg-[#111318] p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-[#111318] dark:text-[#F5F7FA]">
              Log fill-up
            </h3>
            <span className="text-xs font-mono-num text-[#667085] dark:text-[#8B93A1]">
              {totalLiters.toFixed(1)} L logged
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="text-xs font-medium text-[#475467] dark:text-[#9AA3B2]">
                Odometer (km)
              </span>
              <input
                type="number"
                step="0.1"
                value={odometerInput}
                onChange={(e) => setOdometerInput(e.target.value)}
                placeholder={settings.odometerKm.toFixed(1)}
                className="mt-1.5 w-full min-h-[44px] rounded-lg border border-[#D0D5DD] dark:border-[#2E3440] bg-white dark:bg-[#0D0F13] px-3 font-mono-num text-sm text-[#111318] dark:text-[#F5F7FA] focus:outline-none focus:ring-2 focus:ring-[#D91F26]"
                required
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#475467] dark:text-[#9AA3B2]">
                Liters
              </span>
              <input
                type="number"
                step="0.01"
                value={litersInput}
                onChange={(e) => setLitersInput(e.target.value)}
                className="mt-1.5 w-full min-h-[44px] rounded-lg border border-[#D0D5DD] dark:border-[#2E3440] bg-white dark:bg-[#0D0F13] px-3 font-mono-num text-sm text-[#111318] dark:text-[#F5F7FA] focus:outline-none focus:ring-2 focus:ring-[#D91F26]"
                required
              />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="text-xs font-medium text-[#475467] dark:text-[#9AA3B2]">
                Price / L ({settings.currency})
              </span>
              <input
                type="number"
                step="0.01"
                value={priceInput}
                onChange={(e) => setPriceInput(e.target.value)}
                className="mt-1.5 w-full min-h-[44px] rounded-lg border border-[#D0D5DD] dark:border-[#2E3440] bg-white dark:bg-[#0D0F13] px-3 font-mono-num text-sm text-[#111318] dark:text-[#F5F7FA] focus:outline-none focus:ring-2 focus:ring-[#D91F26]"
                required
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#475467] dark:text-[#9AA3B2]">
                Station (optional)
              </span>
              <input
                type="text"
                value={stationInput}
                onChange={(e) => setStationInput(e.target.value)}
                placeholder="PSO, Shell, Total..."
                className="mt-1.5 w-full min-h-[44px] rounded-lg border border-[#D0D5DD] dark:border-[#2E3440] bg-white dark:bg-[#0D0F13] px-3 text-sm text-[#111318] dark:text-[#F5F7FA] focus:outline-none focus:ring-2 focus:ring-[#D91F26]"
              />
            </label>
          </div>

          <label className="flex items-center gap-2.5 cursor-pointer py-1 select-none">
            <input
              type="checkbox"
              checked={fullTank}
              onChange={(e) => setFullTank(e.target.checked)}
              className="w-4 h-4 accent-[#D91F26] rounded"
            />
            <span className="text-sm text-[#344054] dark:text-[#C4CBD6]">
              Filled tank to full (enables accurate km/L calculation)
            </span>
          </label>

          {formError && (
            <p className="text-xs font-medium text-[#D91F26]">{formError}</p>
          )}

          <div className="flex items-center justify-between pt-2 border-t border-[#E4E7EC] dark:border-[#1E222B]">
            <div className="text-xs text-[#667085] dark:text-[#8B93A1]">
              Estimated cost:{' '}
              <span className="font-mono-num font-semibold text-[#111318] dark:text-[#F5F7FA]">
                {settings.currency}{' '}
                {((parseFloat(litersInput) || 0) * (parseFloat(priceInput) || 0)).toFixed(0)}
              </span>
            </div>
            <button
              type="submit"
              className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#D91F26] hover:bg-[#BE1A20] text-white text-sm font-medium transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              Save fill-up
            </button>
          </div>
        </form>

        {/* Right column: Tank estimator + Trend Chart */}
        <div className="lg:col-span-7 space-y-5">
          {/* Tank Level Estimator */}
          <div className="rounded-xl border border-[#E4E7EC] dark:border-[#232730] bg-white dark:bg-[#111318] p-5">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h3 className="text-base font-semibold text-[#111318] dark:text-[#F5F7FA]">
                  Estimated tank level
                </h3>
                <p className="mt-0.5 text-xs text-[#667085] dark:text-[#8B93A1]">
                  {isReserve
                    ? 'On reserve — refill soon'
                    : `${settings.estimatedFuelInTankLiters.toFixed(1)} of ${settings.tankCapacityLiters.toFixed(1)} L remaining`}
                </p>
              </div>
              <button
                type="button"
                onClick={onSetTankFull}
                className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#D0D5DD] dark:border-[#2C323E] text-xs font-medium text-[#111318] dark:text-[#F5F7FA] hover:bg-[#F9FAFB] dark:hover:bg-[#1B1F27] transition-colors whitespace-nowrap"
              >
                <Fuel className="w-3.5 h-3.5" />
                Mark full
              </button>
            </div>

            {/* Segmented CD 70 fuel bar */}
            <div className="mt-4">
              <div className="h-3 w-full rounded-full bg-[#EAECF0] dark:bg-[#1E222B] overflow-hidden relative">
                <div
                  className={`h-full transition-all duration-300 ${
                    isReserve ? 'bg-[#E5A00D]' : 'bg-[#D91F26]'
                  }`}
                  style={{ width: `${tankPct}%` }}
                />
                {/* Reserve marker tick */}
                <div
                  className="absolute top-0 bottom-0 w-0.5 bg-[#111318]/40 dark:bg-white/40"
                  style={{
                    left: `${(settings.reserveLiters / Math.max(1, settings.tankCapacityLiters)) * 100}%`,
                  }}
                />
              </div>
              <div className="mt-2 flex items-center justify-between text-[11px] font-mono-num text-[#667085] dark:text-[#8B93A1]">
                <span>E</span>
                <span>Res ({settings.reserveLiters.toFixed(1)} L)</span>
                <span>F ({settings.tankCapacityLiters.toFixed(1)} L)</span>
              </div>
            </div>
          </div>

          {/* Mileage trend SVG chart */}
          <div className="rounded-xl border border-[#E4E7EC] dark:border-[#232730] bg-white dark:bg-[#111318] p-5">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-base font-semibold text-[#111318] dark:text-[#F5F7FA]">
                Mileage trend
              </h3>
              <span className="text-xs text-[#667085] dark:text-[#8B93A1] font-mono-num">
                Target {settings.targetEfficiencyKmPerL} km/L
              </span>
            </div>

            {trendSamples.length < 2 ? (
              <p className="py-10 text-center text-sm text-[#667085] dark:text-[#8B93A1]">
                Log at least three full-tank fill-ups to plot your real km/L mileage trend.
              </p>
            ) : (
              <MileageTrendSvg
                samples={trendSamples}
                targetKmPerL={settings.targetEfficiencyKmPerL}
              />
            )}
          </div>
        </div>
      </div>

      {/* Fuel History Table */}
      <div className="rounded-xl border border-[#E4E7EC] dark:border-[#232730] bg-white dark:bg-[#111318] overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#E4E7EC] dark:border-[#1E222B]">
          <h3 className="text-sm font-semibold text-[#111318] dark:text-[#F5F7FA]">
            Fill-up history
          </h3>
        </div>
        {enriched.length === 0 ? (
          <p className="px-5 py-10 text-center text-sm text-[#667085] dark:text-[#8B93A1]">
            No fuel fill-ups logged yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-[#E4E7EC] dark:border-[#1E222B] text-xs font-medium text-[#667085] dark:text-[#8B93A1]">
                  <th className="py-3 px-5">Date</th>
                  <th className="py-3 px-4">Odometer</th>
                  <th className="py-3 px-4">Fuel</th>
                  <th className="py-3 px-4">Cost</th>
                  <th className="py-3 px-4">Mileage</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E7EC] dark:divide-[#1E222B]">
                {enriched.map((entry) => (
                  <tr key={entry.id} className="hover:bg-[#F9FAFB] dark:hover:bg-[#151820]">
                    <td className="py-3.5 px-5 whitespace-nowrap">
                      <p className="font-medium text-[#111318] dark:text-[#F5F7FA]">
                        {formatShortDate(entry.date)}
                      </p>
                      <p className="text-xs text-[#667085] dark:text-[#8B93A1]">
                        {entry.station}
                        {entry.fullTank ? ' · Full' : ' · Partial'}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 font-mono-num text-[#344054] dark:text-[#C4CBD6] whitespace-nowrap">
                      {entry.odometerKm.toFixed(1)} km
                    </td>
                    <td className="py-3.5 px-4 font-mono-num text-[#344054] dark:text-[#C4CBD6] whitespace-nowrap">
                      {entry.liters.toFixed(2)} L
                    </td>
                    <td className="py-3.5 px-4 font-mono-num text-[#111318] dark:text-[#F5F7FA] whitespace-nowrap">
                      {settings.currency} {Math.round(entry.totalCost).toLocaleString()}
                    </td>
                    <td className="py-3.5 px-4 font-mono-num whitespace-nowrap">
                      {entry.computedKmPerL ? (
                        <span className="font-semibold text-[#111318] dark:text-[#F5F7FA]">
                          {entry.computedKmPerL.toFixed(1)} km/L
                        </span>
                      ) : (
                        <span className="text-[#667085] dark:text-[#8B93A1]">Baseline</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => onDeleteEntry(entry.id)}
                        className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-md text-[#667085] hover:text-[#D91F26] transition-colors"
                        aria-label="Delete fuel entry"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

function MileageTrendSvg({
  samples,
  targetKmPerL,
}: {
  samples: FuelEntry[];
  targetKmPerL: number;
}) {
  const vals = samples.map((s) => s.computedKmPerL ?? 0);
  const minY = Math.max(20, Math.floor(Math.min(...vals, targetKmPerL) / 10) * 10 - 10);
  const maxY = Math.ceil(Math.max(...vals, targetKmPerL) / 10) * 10 + 10;

  const w = 520;
  const h = 160;
  const padL = 40;
  const padR = 16;
  const padT = 16;
  const padB = 26;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  const toY = (v: number) => padT + plotH - ((v - minY) / Math.max(1, maxY - minY)) * plotH;
  const targetY = toY(targetKmPerL);

  const pts = samples.map((s, i) => ({
    x: padL + (i / Math.max(1, samples.length - 1)) * plotW,
    y: toY(s.computedKmPerL ?? targetKmPerL),
    val: s.computedKmPerL ?? 0,
    odo: s.odometerKm,
  }));

  const line = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-auto block" role="img" aria-label="Fuel efficiency trend chart">
      {[minY, Math.round((minY + maxY) / 2), maxY].map((t) => (
        <g key={t}>
          <line
            x1={padL}
            y1={toY(t)}
            x2={w - padR}
            y2={toY(t)}
            className="stroke-[#E4E7EC] dark:stroke-[#1E222B]"
            strokeWidth="1"
          />
          <text
            x={padL - 8}
            y={toY(t) + 4}
            textAnchor="end"
            className="font-mono-num text-[10px] fill-[#667085] dark:fill-[#8B93A1]"
          >
            {t}
          </text>
        </g>
      ))}

      {/* Target line */}
      <line
        x1={padL}
        y1={targetY}
        x2={w - padR}
        y2={targetY}
        stroke="#E5A00D"
        strokeWidth="1.2"
        strokeDasharray="4 4"
      />

      <path d={line} fill="none" stroke="#D91F26" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />

      {pts.map((p, i) => (
        <g key={i}>
          <circle cx={p.x} cy={p.y} r="4" fill="#D91F26" stroke="#FFFFFF" strokeWidth="1.5" />
          <text
            x={p.x}
            y={p.y - 10}
            textAnchor="middle"
            className="font-mono-num text-[10px] font-medium fill-[#344054] dark:fill-[#C4CBD6]"
          >
            {p.val.toFixed(0)}
          </text>
        </g>
      ))}

      <text x={padL} y={h - 6} className="font-mono-num text-[10px] fill-[#667085] dark:fill-[#8B93A1]">
        {Math.round(pts[0].odo)} km
      </text>
      <text x={w - padR} y={h - 6} textAnchor="end" className="font-mono-num text-[10px] fill-[#667085] dark:fill-[#8B93A1]">
        {Math.round(pts[pts.length - 1].odo)} km
      </text>
    </svg>
  );
}
