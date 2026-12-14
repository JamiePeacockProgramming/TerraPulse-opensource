import React, { useEffect, useRef, useState } from 'react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download, Flame, RotateCcw, Sliders } from 'lucide-react';
import type { DisasterEvent, SimulationResponse, SiteData } from '../types';
import { exportChartSvg } from '../utils/exportChartSvg';

interface SimulatorPanelProps {
  activeSite: SiteData;
  disasters: DisasterEvent[];
  deltaTempC: number;
  deltaPrecipPct: number;
  gridOutageHours: number;
  nrwReductionPct: number;
  solarPumpBackupPct: number;
  isDark: boolean;
  simulation: SimulationResponse | null;
  simLoading: boolean;
  onChangeDeltaTemp: (val: number) => void;
  onChangeDeltaPrecip: (val: number) => void;
  onChangeGridOutage: (val: number) => void;
  onChangeNrwReduction: (val: number) => void;
  onChangeSolarPumpBackup: (val: number) => void;
  onLoadDisaster: (disaster: DisasterEvent) => void;
  onResetBaseline: () => void;
}

function getStressBadgeClass(rating: string): string {
  switch (rating) {
    case 'Critical':
      return 'text-rose-700 dark:text-[#f43f5e]';
    case 'Severe':
      return 'text-rose-700 dark:text-[#f43f5e]';
    case 'High':
      return 'text-amber-700 dark:text-[#f59e0b]';
    case 'Moderate':
      return 'text-amber-700 dark:text-[#f59e0b]';
    default:
      return 'text-teal-700 dark:text-[#2dd4bf]';
  }
}

export const SimulatorPanel: React.FC<SimulatorPanelProps> = ({
  activeSite,
  disasters,
  deltaTempC,
  deltaPrecipPct,
  gridOutageHours,
  nrwReductionPct,
  solarPumpBackupPct,
  isDark,
  simulation,
  simLoading,
  onChangeDeltaTemp,
  onChangeDeltaPrecip,
  onChangeGridOutage,
  onChangeNrwReduction,
  onChangeSolarPumpBackup,
  onLoadDisaster,
  onResetBaseline,
}) => {
  const summary = simulation?.summary;
  const [pinnedScenario, setPinnedScenario] = useState<SimulationResponse | null>(null);
  const chartRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setPinnedScenario(null);
  }, [activeSite.id]);

  const chartData = simulation?.trajectory_90d.map((point) => ({
    ...point,
    scenario_a_effective_delivery_pct: pinnedScenario?.summary.effective_delivery_pct,
    scenario_a_cumulative_loss_zar_bn:
      pinnedScenario?.trajectory_90d[point.day - 1]?.cumulative_economic_loss_zar_bn,
  })) ?? [];
  const economicLossDelta =
    summary && pinnedScenario
      ? summary.projected_economic_loss_zar_bn -
        pinnedScenario.summary.projected_economic_loss_zar_bn
      : null;
  const deliveryDelta =
    summary && pinnedScenario
      ? summary.effective_delivery_pct - pinnedScenario.summary.effective_delivery_pct
      : null;

  return (
    <section className="observatory-panel p-3.5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-300 dark:border-[#1e2636] pb-3">
        <div className="flex items-center gap-2.5">
          <Sliders className="w-4 h-4 text-slate-600 dark:text-[#94a3b8]" />
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-[#e2e8f0]">
                Section B — Mechanistic Anomaly Simulator
              </h2>
              <span className="observatory-tag text-slate-600 dark:text-[#94a3b8]">
                MECHANISTIC SIMULATION
              </span>
            </div>
            <p className="text-[11px] text-slate-600 dark:text-[#94a3b8] mt-0.5">
              Tetens VPD + FAO-56 Penman-Monteith ET₀ + 90-day Thornthwaite-Mather water balance for{' '}
              <span className="text-slate-900 dark:text-[#e2e8f0] font-medium">{activeSite.name}</span>
            </p>
          </div>
        </div>

        <div className="print-hide flex items-center gap-2">
          <button
            type="button"
            disabled={!simulation}
            onClick={() => setPinnedScenario(pinnedScenario ? null : simulation)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-white dark:bg-[#11151e] hover:bg-slate-100 dark:hover:bg-[#1a2230] text-xs font-medium text-slate-900 dark:text-[#e2e8f0] border border-slate-300 dark:border-[#1e2636] transition-colors disabled:opacity-50"
          >
            {pinnedScenario ? 'Clear Pin' : 'Pin Scenario A'}
          </button>
          <button
            type="button"
            onClick={onResetBaseline}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-white dark:bg-[#11151e] hover:bg-slate-100 dark:hover:bg-[#1a2230] text-xs font-medium text-slate-900 dark:text-[#e2e8f0] border border-slate-300 dark:border-[#1e2636] transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5 text-slate-600 dark:text-[#94a3b8]" />
            Reset Baseline
          </button>
        </div>
      </div>

      {pinnedScenario && summary && (
        <div className="observatory-inset flex flex-wrap items-center gap-x-6 gap-y-2 px-3 py-2 text-[11px]">
          <span className="observatory-label">Scenario B − A</span>
          <span className="text-slate-600 dark:text-[#94a3b8]">
            90d Economic Loss (ZAR bn):{' '}
            <span className="font-mono tabular-nums text-slate-900 dark:text-[#e2e8f0]">
              {economicLossDelta! >= 0 ? '+' : ''}{economicLossDelta!.toFixed(2)}
            </span>
          </span>
          <span className="text-slate-600 dark:text-[#94a3b8]">
            Effective Delivery (%):{' '}
            <span className="font-mono tabular-nums text-slate-900 dark:text-[#e2e8f0]">
              {deliveryDelta! >= 0 ? '+' : ''}{deliveryDelta!.toFixed(2)} pp
            </span>
          </span>
        </div>
      )}

      {/* Historical Disaster Presets */}
      <div className="space-y-2">
        <div className="observatory-label font-semibold flex items-center gap-1.5">
          <Flame className="w-3.5 h-3.5 text-rose-700 dark:text-[#f43f5e]" />
          One-Click Historical Anomaly Recreation Presets
        </div>
        <div className="flex flex-wrap gap-2">
          {disasters.map((d) => (
            <button
              key={d.id}
              onClick={() => onLoadDisaster(d)}
              className="px-3 py-1.5 rounded-md bg-slate-50 dark:bg-[#0b0e14] hover:bg-slate-100 dark:hover:bg-[#1a2230] border border-slate-300 dark:border-[#1e2636] text-xs text-slate-900 dark:text-[#e2e8f0] transition-colors"
            >
              {d.preset_label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Perturbation Sliders */}
        <div className="lg:col-span-4 observatory-inset p-3.5 space-y-4">
          <div>
            <div className="flex justify-between text-[11px] mb-1.5">
              <span className="observatory-label">Temperature Offset (ΔT)</span>
              <span className="font-mono font-medium tabular-nums text-rose-700 dark:text-[#f43f5e]">
                {deltaTempC >= 0 ? '+' : ''}
                {deltaTempC.toFixed(1)} °C
              </span>
            </div>
            <input
              type="range"
              min={-1.0}
              max={5.0}
              step={0.1}
              value={deltaTempC}
              onChange={(e) => onChangeDeltaTemp(parseFloat(e.target.value))}
              className="w-full cursor-pointer"
            />
            <div className="flex justify-between text-[10px] text-slate-600 dark:text-[#94a3b8] font-mono tabular-nums mt-0.5">
              <span>-1.0°C</span>
              <span>+2.0°C</span>
              <span>+5.0°C</span>
            </div>
          </div>

          <div>
            <div className="flex justify-between text-[11px] mb-1.5">
              <span className="observatory-label">Precipitation Change (ΔP)</span>
              <span className="font-mono font-medium tabular-nums text-teal-700 dark:text-[#2dd4bf]">
                {deltaPrecipPct >= 0 ? '+' : ''}
                {deltaPrecipPct.toFixed(0)} %
              </span>
            </div>
            <input
              type="range"
              min={-60}
              max={150}
              step={5}
              value={deltaPrecipPct}
              onChange={(e) => onChangeDeltaPrecip(parseFloat(e.target.value))}
              className="w-full cursor-pointer"
            />
            <div className="flex justify-between text-[10px] text-slate-600 dark:text-[#94a3b8] font-mono tabular-nums mt-0.5">
              <span>-60% (Drought)</span>
              <span>0%</span>
              <span>+150% (Flood)</span>
            </div>
          </div>

          <div>
            <div className="flex justify-between text-[11px] mb-1.5">
              <span className="observatory-label">Grid Outage Intensity</span>
              <span className="font-mono font-medium tabular-nums text-amber-700 dark:text-[#f59e0b]">
                {gridOutageHours.toFixed(1)} hrs/day
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={16}
              step={0.5}
              value={gridOutageHours}
              onChange={(e) => onChangeGridOutage(parseFloat(e.target.value))}
              className="w-full cursor-pointer"
            />
            <div className="flex justify-between text-[10px] text-slate-600 dark:text-[#94a3b8] font-mono tabular-nums mt-0.5">
              <span>0h (Grid Stable)</span>
              <span>8h</span>
              <span>16h (Collapse)</span>
            </div>
          </div>

          <div>
            <div className="flex justify-between text-[11px] mb-1.5">
              <span className="observatory-label">NRW Leak Repair %</span>
              <span className="font-mono font-medium tabular-nums text-teal-700 dark:text-[#2dd4bf]">
                {nrwReductionPct.toFixed(0)} %
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={30}
              step={1}
              value={nrwReductionPct}
              onChange={(e) => onChangeNrwReduction(parseFloat(e.target.value))}
              className="w-full cursor-pointer"
            />
            <div className="flex justify-between text-[10px] text-slate-600 dark:text-[#94a3b8] font-mono tabular-nums mt-0.5">
              <span>0%</span>
              <span>15%</span>
              <span>30%</span>
            </div>
          </div>

          <div>
            <div className="flex justify-between text-[11px] mb-1.5">
              <span className="observatory-label">Solar Pump Backup %</span>
              <span className="font-mono font-medium tabular-nums text-teal-700 dark:text-[#2dd4bf]">
                {solarPumpBackupPct.toFixed(0)} %
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={solarPumpBackupPct}
              onChange={(e) => onChangeSolarPumpBackup(parseFloat(e.target.value))}
              className="w-full cursor-pointer"
            />
            <div className="flex justify-between text-[10px] text-slate-600 dark:text-[#94a3b8] font-mono tabular-nums mt-0.5">
              <span>0%</span>
              <span>50%</span>
              <span>100%</span>
            </div>
          </div>

          <div className="pt-2 border-t border-slate-300 dark:border-[#1e2636] text-[11px] text-slate-600 dark:text-[#94a3b8] space-y-1">
            <div className="flex justify-between">
              <span>Baseline NRW Pipe Loss:</span>
              <span className="font-mono tabular-nums text-amber-700 dark:text-[#f59e0b]">{activeSite.nrw_pct}%</span>
            </div>
            <div className="flex justify-between">
              <span>Effective NRW After Repair:</span>
              <span className="font-mono tabular-nums text-teal-700 dark:text-[#2dd4bf]">
                {Math.max(5, activeSite.nrw_pct - nrwReductionPct).toFixed(1)}%
              </span>
            </div>
            <div className="flex justify-between">
              <span>Pumping Grid Dependency:</span>
              <span className="font-mono tabular-nums text-amber-700 dark:text-[#f59e0b]">{activeSite.pumping_grid_dependency_pct}%</span>
            </div>
          </div>
        </div>

        {/* Biophysical Readouts + 90-Day Trajectory Chart */}
        <div className="lg:col-span-8 space-y-4">
          {summary && (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 observatory-inset overflow-hidden lg:divide-x divide-slate-300 dark:divide-[#1e2636]">
              <div className="min-w-0 px-3 py-2.5">
                <div className="observatory-label">VPD (Tetens)</div>
                <div className="text-base font-mono font-medium tabular-nums text-rose-700 dark:text-[#f43f5e] mt-0.5">
                  {summary.vpd_kpa} <span className="text-[11px] font-normal">kPa</span>
                </div>
              </div>
              <div className="min-w-0 px-3 py-2.5">
                <div className="observatory-label">FAO-56 ET₀</div>
                <div className="text-base font-mono font-medium tabular-nums text-teal-700 dark:text-[#2dd4bf] mt-0.5">
                  {summary.et0_mm_day} <span className="text-[11px] font-normal">mm/d</span>
                </div>
              </div>
              <div className="min-w-0 px-3 py-2.5">
                <div className="observatory-label">90d Soil Moist.</div>
                <div className="text-base font-mono font-medium tabular-nums text-amber-700 dark:text-[#f59e0b] mt-0.5">
                  {summary.final_soil_moisture_pct}%
                </div>
              </div>
              <div className="min-w-0 px-3 py-2.5">
                <div className="observatory-label">Eff. Delivery</div>
                <div className="text-base font-mono font-medium tabular-nums text-teal-700 dark:text-[#2dd4bf] mt-0.5">
                  {summary.effective_delivery_pct}%
                </div>
              </div>
              <div className="min-w-0 px-3 py-2.5">
                <div className="observatory-label">90d Econ. Loss</div>
                <div className="text-base font-mono font-medium tabular-nums text-rose-700 dark:text-[#f43f5e] mt-0.5">
                  R{summary.projected_economic_loss_zar_bn}bn
                </div>
              </div>
              <div className="min-w-0 px-3 py-2.5">
                <div className="observatory-label">Ecol. Stress</div>
                <div className="mt-1">
                  <span
                    className={`observatory-tag ${getStressBadgeClass(
                      summary.ecological_stress_rating
                    )}`}
                  >
                    {summary.ecological_stress_rating}
                  </span>
                </div>
              </div>
            </div>
          )}

          <div className="observatory-inset p-3.5 relative">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-900 dark:text-[#e2e8f0]">
                90-Day Coupled Water, Soil &amp; Economic Loss Trajectory
              </h3>
              <div className="flex items-center gap-2">
                {simLoading && (
                  <span className="observatory-tag text-teal-700 dark:text-[#2dd4bf]">
                    COMPUTING
                  </span>
                )}
                <button
                  type="button"
                  aria-label="Export 90-day simulation chart as SVG"
                  title="Export SVG"
                  onClick={() => exportChartSvg(chartRef.current, 'terrapulse-simulation-90d.svg')}
                  className="print-hide inline-flex items-center gap-1 border border-slate-300 dark:border-[#1e2636] rounded px-1.5 py-1 text-[10px] text-slate-600 dark:text-[#94a3b8] hover:text-slate-900 dark:hover:text-[#e2e8f0]"
                >
                  <Download className="w-3 h-3" />
                  SVG
                </button>
              </div>
            </div>
            <div ref={chartRef} className="h-[245px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart
                  data={chartData}
                  margin={{ top: 8, right: 8, left: -12, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#1a2230' : '#cbd5e1'} />
                  <XAxis
                    dataKey="day"
                    tick={{ fill: isDark ? '#94a3b8' : '#475569', fontSize: 10, fontFamily: 'JetBrains Mono, monospace' }}
                    tickFormatter={(d) => `D${d}`}
                  />
                  <YAxis yAxisId="left" tick={{ fill: isDark ? '#94a3b8' : '#475569', fontSize: 10, fontFamily: 'JetBrains Mono, monospace' }} domain={[0, 100]} />
                  <YAxis yAxisId="right" orientation="right" tick={{ fill: isDark ? '#94a3b8' : '#475569', fontSize: 10, fontFamily: 'JetBrains Mono, monospace' }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: isDark ? '#0b0e14' : '#ffffff',
                      border: `1px solid ${isDark ? '#2a3447' : '#cbd5e1'}`,
                      borderRadius: '4px',
                      color: isDark ? '#e2e8f0' : '#0f172a',
                      fontFamily: 'JetBrains Mono, monospace',
                      fontSize: '11px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '10px', fontFamily: 'JetBrains Mono, monospace', color: isDark ? '#94a3b8' : '#475569' }} />
                  <Line
                    yAxisId="left"
                    type="monotone"
                    dataKey="reservoir_storage_pct"
                    name="Reservoir Storage %"
                    stroke="#2dd4bf"
                    strokeWidth={1.5}
                    dot={false}
                  />
                  <Line
                    yAxisId="left"
                    type="monotone"
                    dataKey="soil_moisture_pct"
                    name="Soil Moisture %"
                    stroke="#f59e0b"
                    strokeWidth={1.5}
                    dot={false}
                  />
                  <Line
                    yAxisId="left"
                    type="monotone"
                    dataKey="effective_delivery_pct"
                    name="Effective Delivery %"
                    stroke="#94a3b8"
                    strokeWidth={1.5}
                    dot={false}
                  />
                  <Line
                    yAxisId="right"
                    type="monotone"
                    dataKey="cumulative_economic_loss_zar_bn"
                    name="Cum. Econ. Loss (R bn)"
                    stroke="#f43f5e"
                    strokeWidth={1.5}
                    strokeDasharray="4 2"
                    dot={false}
                  />
                  {pinnedScenario && (
                    <>
                      <Line
                        yAxisId="left"
                        type="monotone"
                        dataKey="scenario_a_effective_delivery_pct"
                        name="Scenario A Delivery %"
                        stroke={isDark ? '#e2e8f0' : '#475569'}
                        strokeWidth={1}
                        strokeDasharray="3 3"
                        dot={false}
                      />
                      <Line
                        yAxisId="right"
                        type="monotone"
                        dataKey="scenario_a_cumulative_loss_zar_bn"
                        name="Scenario A Cum. Loss (R bn)"
                        stroke={isDark ? '#cbd5e1' : '#64748b'}
                        strokeWidth={1}
                        strokeDasharray="3 3"
                        dot={false}
                      />
                    </>
                  )}
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
