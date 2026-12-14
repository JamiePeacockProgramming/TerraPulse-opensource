import React, { useRef } from 'react';
import {
  Area,
  Bar,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Activity, BarChart3, Download } from 'lucide-react';
import type { SiteData } from '../types';
import { exportChartSvg } from '../utils/exportChartSvg';

interface ObservedChartsProps {
  provinces: SiteData[];
  activeSite: SiteData;
  isDark: boolean;
}

export const ObservedCharts: React.FC<ObservedChartsProps> = ({
  provinces,
  activeSite,
  isDark,
}) => {
  const provinceChartRef = useRef<HTMLDivElement>(null);
  const climateChartRef = useRef<HTMLDivElement>(null);
  const provinceComparison = provinces.map((p) => ({
    name: p.name.replace('KwaZulu-Natal', 'KZN').replace('Western Cape', 'W. Cape').replace('Eastern Cape', 'E. Cape').replace('Northern Cape', 'N. Cape'),
    dam_storage_pct: p.dam_storage_pct,
    nrw_pct: p.nrw_pct,
    grid_stress_index: p.grid_stress_index,
    municipal_water_debt_zar_bn: p.municipal_water_debt_zar_bn,
  }));

  const { observed_analytics } = activeSite;

  return (
    <section className="observatory-panel p-3.5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-300 dark:border-[#1e2636] pb-3">
        <div className="flex items-center gap-2.5">
          <Activity className="w-4 h-4 text-slate-600 dark:text-[#94a3b8]" />
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-[#e2e8f0]">
                Section A — Observed Data &amp; Trends
              </h2>
              <span className="observatory-tag text-slate-600 dark:text-[#94a3b8]">
                OBSERVED DATA
              </span>
            </div>
            <p className="text-[11px] text-slate-600 dark:text-[#94a3b8] mt-0.5">
              WMO 1991–2020 baseline anomalies, SciPy linear regression slopes, and provincial infrastructure telemetry
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          <span className="observatory-tag text-amber-700 dark:text-[#f59e0b]">
            T Z: <span className="tabular-nums">{observed_analytics.temp_z_score >= 0 ? '+' : ''}{observed_analytics.temp_z_score}σ</span>
          </span>
          <span className="observatory-tag text-teal-700 dark:text-[#2dd4bf]">
            P Z: <span className="tabular-nums">{observed_analytics.precip_z_score >= 0 ? '+' : ''}{observed_analytics.precip_z_score}σ</span>
          </span>
          <span className="observatory-tag text-slate-900 dark:text-[#e2e8f0]">
            T Slope: <span className="tabular-nums">{observed_analytics.temp_trend.slope_per_day >= 0 ? '+' : ''}{observed_analytics.temp_trend.slope_per_day}°C/d · p={observed_analytics.temp_trend.p_value}</span>
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        {/* 9-Province Comparative Infrastructure Chart */}
        <div className="observatory-inset p-3.5">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-900 dark:text-[#e2e8f0] flex items-center gap-1.5">
              <BarChart3 className="w-3.5 h-3.5 text-slate-600 dark:text-[#94a3b8]" />
              9-Province Water, Grid &amp; Debt Exposure
            </h3>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-mono text-slate-600 dark:text-[#94a3b8]">Dam % · NRW % · Grid /100 · Debt R bn</span>
              <button
                type="button"
                aria-label="Export provincial comparison chart as SVG"
                title="Export SVG"
                onClick={() => exportChartSvg(provinceChartRef.current, 'terrapulse-province-comparison.svg')}
                className="print-hide inline-flex items-center gap-1 border border-slate-300 dark:border-[#1e2636] rounded px-1.5 py-1 text-[10px] text-slate-600 dark:text-[#94a3b8] hover:text-slate-900 dark:hover:text-[#e2e8f0]"
              >
                <Download className="w-3 h-3" />
                SVG
              </button>
            </div>
          </div>
          <div ref={provinceChartRef} className="h-[270px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={provinceComparison} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#1a2230' : '#cbd5e1'} />
                <XAxis dataKey="name" tick={{ fill: isDark ? '#94a3b8' : '#475569', fontSize: 10, fontFamily: 'JetBrains Mono, monospace' }} />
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
                <Bar yAxisId="left" dataKey="dam_storage_pct" name="Dam Storage %" fill="#2dd4bf" />
                <Bar yAxisId="left" dataKey="nrw_pct" name="NRW Loss %" fill="#f59e0b" />
                <Line yAxisId="left" type="monotone" dataKey="grid_stress_index" name="Grid Stress (/100)" stroke="#94a3b8" strokeWidth={1.5} dot={{ r: 2 }} />
                <Line yAxisId="right" type="monotone" dataKey="municipal_water_debt_zar_bn" name="Water Debt (R bn)" stroke="#f43f5e" strokeWidth={1.5} dot={{ r: 2 }} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* 30-Day Observed Daily Temperature, Precipitation & ET0 */}
        <div className="observatory-inset p-3.5">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-900 dark:text-[#e2e8f0]">
              30-Day Daily Climate &amp; ET₀ — <span className="text-slate-600 dark:text-[#94a3b8]">{activeSite.name}</span>
            </h3>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-mono tabular-nums text-slate-600 dark:text-[#94a3b8]">
                Mean {observed_analytics.mean_temp_30d_c}°C · ΣP {observed_analytics.total_precip_30d_mm}mm
              </span>
              <button
                type="button"
                aria-label="Export daily climate chart as SVG"
                title="Export SVG"
                onClick={() => exportChartSvg(climateChartRef.current, 'terrapulse-daily-climate.svg')}
                className="print-hide inline-flex items-center gap-1 border border-slate-300 dark:border-[#1e2636] rounded px-1.5 py-1 text-[10px] text-slate-600 dark:text-[#94a3b8] hover:text-slate-900 dark:hover:text-[#e2e8f0]"
              >
                <Download className="w-3 h-3" />
                SVG
              </button>
            </div>
          </div>
          <div ref={climateChartRef} className="h-[270px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={observed_analytics.series_30d} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#1a2230' : '#cbd5e1'} />
                <XAxis
                  dataKey="date"
                  tick={{ fill: isDark ? '#94a3b8' : '#475569', fontSize: 10, fontFamily: 'JetBrains Mono, monospace' }}
                  tickFormatter={(v: string) => v.slice(5)}
                />
                <YAxis yAxisId="left" tick={{ fill: isDark ? '#94a3b8' : '#475569', fontSize: 10, fontFamily: 'JetBrains Mono, monospace' }} />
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
                <Area
                  yAxisId="left"
                  type="monotone"
                  dataKey="temp_c"
                  name="Temp (°C)"
                  stroke="#f43f5e"
                  fill="#f43f5e"
                  fillOpacity={0.1}
                  strokeWidth={1.5}
                />
                <Bar yAxisId="right" dataKey="precip_mm" name="Precip (mm)" fill="#2dd4bf" />
                <Line
                  yAxisId="left"
                  type="monotone"
                  dataKey="et0_mm"
                  name="ET₀ (mm/day)"
                  stroke="#f59e0b"
                  strokeWidth={1.5}
                  dot={false}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </section>
  );
};
