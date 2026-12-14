import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Compass,
  Download,
  Droplets,
  FileJson,
  HelpCircle,
  Leaf,
  Moon,
  Printer,
  RefreshCw,
  ShieldCheck,
  Sun,
  TrendingDown,
  Zap,
} from 'lucide-react';
import {
  fetchGlobalSite,
  fetchHealthAndSync,
  fetchProvinces,
  fetchReference,
  runSimulation,
} from './api';
import { GlossaryDrawer } from './components/GlossaryDrawer';
import { EarthLogo } from './components/EarthLogo';
import { HelpAboutModal } from './components/HelpAboutModal';
import { MapPanel } from './components/MapPanel';
import { ObservedCharts } from './components/ObservedCharts';
import { SimulatorPanel } from './components/SimulatorPanel';
import type {
  DisasterEvent,
  GlossaryItem,
  MapLayerId,
  NationalMacro,
  SimulationResponse,
  SiteData,
  VerifiedSource,
} from './types';

function downloadFile(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

type WorkbenchMode = 'sa' | 'global';

interface InitialUrlState {
  mode: WorkbenchMode;
  provinceId: string;
  lat: string;
  lon: string;
  name: string;
  deltaTempC: number;
  deltaPrecipPct: number;
  gridOutageHours: number;
  nrwReductionPct: number;
  solarPumpBackupPct: number;
  validGlobalCoords: boolean;
}

function readInitialUrlState(): InitialUrlState {
  const params = new URLSearchParams(
    typeof window === 'undefined' ? '' : window.location.search
  );
  const readNumber = (key: string, fallback: number, min: number, max: number) => {
    const raw = params.get(key);
    if (raw === null || raw.trim() === '') return fallback;
    const value = Number(raw);
    return Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;
  };
  const lat = params.get('lat') ?? '-1.2921';
  const lon = params.get('lon') ?? '36.8219';
  const latValue = Number(lat);
  const lonValue = Number(lon);
  const validCoords =
    lat.trim() !== '' &&
    lon.trim() !== '' &&
    Number.isFinite(latValue) &&
    latValue >= -90 &&
    latValue <= 90 &&
    Number.isFinite(lonValue) &&
    lonValue >= -180 &&
    lonValue <= 180;

  return {
    mode: params.get('mode') === 'global' ? 'global' : 'sa',
    provinceId: params.get('prov') || 'gauteng',
    lat: Number.isFinite(latValue) ? lat : '-1.2921',
    lon: Number.isFinite(lonValue) ? lon : '36.8219',
    name: params.get('name') || 'Nairobi Basin',
    deltaTempC: readNumber('dt', 1.5, -1, 5),
    deltaPrecipPct: readNumber('dp', -15, -60, 150),
    gridOutageHours: readNumber('outage', 4, 0, 16),
    nrwReductionPct: readNumber('nrw_fix', 0, 0, 30),
    solarPumpBackupPct: readNumber('solar', 0, 0, 100),
    validGlobalCoords: params.has('lat') && params.has('lon') && validCoords,
  };
}

function taxonomicLabels(breakdown?: Record<string, number>): string {
  if (!breakdown) return 'Taxonomy estimate unavailable';
  const labels = Object.entries(breakdown)
    .filter(([, count]) => count > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([label]) => label);
  return labels.length ? labels.join(' · ') : 'No taxonomy records';
}

export function App() {
  const [initialUrlState] = useState(readInitialUrlState);
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    try {
      return sessionStorage.getItem('terrapulse_theme') === 'light' ? 'light' : 'dark';
    } catch (error) {
      console.error('Unable to read the saved theme preference:', error);
      return 'dark';
    }
  });
  const [provinces, setProvinces] = useState<SiteData[]>([]);
  const [macro, setMacro] = useState<NationalMacro | null>(null);
  const [disasters, setDisasters] = useState<DisasterEvent[]>([]);
  const [glossary, setGlossary] = useState<GlossaryItem[]>([]);
  const [sources, setSources] = useState<VerifiedSource[]>([]);

  const [apiStatus, setApiStatus] = useState<string>('CACHED / VERIFIED BASELINE ACTIVE');
  const [liveSynced, setLiveSynced] = useState<boolean>(false);
  const [lastSyncUtc, setLastSyncUtc] = useState<string>('');
  const [syncing, setSyncing] = useState<boolean>(false);

  const [mode, setMode] = useState<WorkbenchMode>(initialUrlState.mode);
  const [selectedProvinceId, setSelectedProvinceId] = useState<string>(initialUrlState.provinceId);
  const [provinceSelectionVersion, setProvinceSelectionVersion] = useState(0);
  const [globalSite, setGlobalSite] = useState<SiteData | null>(null);
  const [latInput, setLatInput] = useState<string>(initialUrlState.lat);
  const [lonInput, setLonInput] = useState<string>(initialUrlState.lon);
  const [siteNameInput, setSiteNameInput] = useState<string>(initialUrlState.name);
  const [globalLoading, setGlobalLoading] = useState<boolean>(false);

  const [activeLayer, setActiveLayer] = useState<MapLayerId>('water');
  const [showDisasters, setShowDisasters] = useState<boolean>(true);
  const [drawerOpen, setDrawerOpen] = useState<boolean>(false);
  const [helpOpen, setHelpOpen] = useState<boolean>(false);

  // Simulator controls
  const [deltaTempC, setDeltaTempC] = useState<number>(initialUrlState.deltaTempC);
  const [deltaPrecipPct, setDeltaPrecipPct] = useState<number>(initialUrlState.deltaPrecipPct);
  const [gridOutageHours, setGridOutageHours] = useState<number>(initialUrlState.gridOutageHours);
  const [nrwReductionPct, setNrwReductionPct] = useState<number>(initialUrlState.nrwReductionPct);
  const [solarPumpBackupPct, setSolarPumpBackupPct] = useState<number>(
    initialUrlState.solarPumpBackupPct
  );
  const [simulation, setSimulation] = useState<SimulationResponse | null>(null);
  const [simLoading, setSimLoading] = useState<boolean>(false);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try {
      sessionStorage.setItem('terrapulse_theme', theme);
    } catch (error) {
      console.error('Unable to save the theme preference:', error);
    }
  }, [theme]);

  useEffect(() => {
    const url = new URL(window.location.href);
    const params: Record<string, string> = {
      mode,
      prov: selectedProvinceId,
      lat: latInput,
      lon: lonInput,
      name: siteNameInput,
      dt: String(deltaTempC),
      dp: String(deltaPrecipPct),
      outage: String(gridOutageHours),
      nrw_fix: String(nrwReductionPct),
      solar: String(solarPumpBackupPct),
    };
    Object.entries(params).forEach(([key, value]) => url.searchParams.set(key, value));
    window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}${url.hash}`);
  }, [
    mode,
    selectedProvinceId,
    latInput,
    lonInput,
    siteNameInput,
    deltaTempC,
    deltaPrecipPct,
    gridOutageHours,
    nrwReductionPct,
    solarPumpBackupPct,
  ]);

  const handleSelectProvince = useCallback((provinceId: string) => {
    setMode('sa');
    setSelectedProvinceId(provinceId);
    setProvinceSelectionVersion((version) => version + 1);
  }, []);

  // Initial load
  useEffect(() => {
    (async () => {
      try {
        const [provData, refData, healthData] = await Promise.all([
          fetchProvinces(),
          fetchReference(),
          fetchHealthAndSync(false),
        ]);
        setProvinces(provData.provinces);
        setMacro(provData.macro);
        setDisasters(provData.disasters);
        setGlossary(refData.glossary);
        setSources(refData.sources);
        setApiStatus(healthData.status);
        setLiveSynced(healthData.live_synced);
        setLastSyncUtc(healthData.last_sync_utc);
      } catch (err) {
        console.error('Initialization error:', err);
      }
    })();
  }, []);

  const activeSite = useMemo<SiteData | null>(() => {
    if (mode === 'global' && globalSite) return globalSite;
    return provinces.find((p) => p.id === selectedProvinceId) ?? provinces[0] ?? null;
  }, [mode, globalSite, provinces, selectedProvinceId]);
  const activeTaxonomicBreakdown =
    mode === 'sa'
      ? macro?.gbif_taxonomic_breakdown ?? activeSite?.gbif_taxonomic_breakdown
      : activeSite?.gbif_taxonomic_breakdown;

  // Run mechanistic simulation whenever activeSite or sliders change
  useEffect(() => {
    if (!activeSite) return;
    let cancelled = false;
    setSimLoading(true);
    const timer = setTimeout(async () => {
      try {
        const res = await runSimulation({
          province_id: mode === 'sa' ? activeSite.id : null,
          site: activeSite,
          delta_temp_c: deltaTempC,
          delta_precip_pct: deltaPrecipPct,
          grid_outage_hours: gridOutageHours,
          nrw_reduction_pct: nrwReductionPct,
          solar_pump_backup_pct: solarPumpBackupPct,
        });
        if (!cancelled) setSimulation(res);
      } catch (err) {
        console.error('Simulation error:', err);
      } finally {
        if (!cancelled) setSimLoading(false);
      }
    }, 120);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [
    activeSite,
    mode,
    deltaTempC,
    deltaPrecipPct,
    gridOutageHours,
    nrwReductionPct,
    solarPumpBackupPct,
  ]);

  const handleManualSync = async () => {
    setSyncing(true);
    try {
      const health = await fetchHealthAndSync(true);
      setApiStatus(health.status);
      setLiveSynced(health.live_synced);
      setLastSyncUtc(health.last_sync_utc);
      const provData = await fetchProvinces();
      setProvinces(provData.provinces);
      setMacro(provData.macro);
    } catch (err) {
      console.error('Manual sync failed:', err);
    } finally {
      setSyncing(false);
    }
  };

  const handleQueryGlobalSite = useCallback(
    async (latVal: number, lonVal: number, nameVal: string) => {
      setGlobalLoading(true);
      try {
        const site = await fetchGlobalSite(latVal, lonVal, nameVal);
        setGlobalSite(site);
        setMode('global');
        if (site.api_status) {
          setApiStatus(site.api_status);
          setLiveSynced(site.api_status === 'LIVE API SYNCED');
        }
        if (site.last_sync_utc) setLastSyncUtc(site.last_sync_utc);
      } catch (err) {
        console.error('Global site lookup failed:', err);
      } finally {
        setGlobalLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    if (initialUrlState.mode === 'global' && initialUrlState.validGlobalCoords) {
      void handleQueryGlobalSite(
        Number(initialUrlState.lat),
        Number(initialUrlState.lon),
        initialUrlState.name
      );
    }
  }, [handleQueryGlobalSite, initialUrlState]);

  const handleSelectGlobalCoordsFromMap = useCallback(
    (lat: number, lon: number) => {
      setLatInput(String(lat));
      setLonInput(String(lon));
      const label = `Site (${lat.toFixed(2)}°, ${lon.toFixed(2)}°)`;
      setSiteNameInput(label);
      handleQueryGlobalSite(lat, lon, label);
    },
    [handleQueryGlobalSite]
  );

  const handleLoadDisaster = useCallback(
    (d: DisasterEvent) => {
      handleSelectProvince(d.province_id);
      setDeltaTempC(d.preset_delta_temp_c);
      setDeltaPrecipPct(d.preset_delta_precip_pct);
      setGridOutageHours(d.preset_grid_outage_hours);
    },
    [handleSelectProvince]
  );

  const handleResetBaseline = () => {
    setDeltaTempC(0.0);
    setDeltaPrecipPct(0);
    setGridOutageHours(0.0);
    setNrwReductionPct(0);
    setSolarPumpBackupPct(0);
  };

  const handleExportCSV = () => {
    if (!activeSite) return;
    const rows: string[] = [];
    rows.push('=== OBSERVATIONAL DATASET ===');
    rows.push(
      'id,name,capital,lat,lon,gdp_zar_bn,municipal_water_debt_zar_bn,debt_to_gdp_pct,dam_storage_pct,nrw_pct,spei_12,grid_stress_index,pumping_grid_dependency_pct,normal_temp_c,normal_precip_mm,gbif_occurrences,shannon_h'
    );
    const exportSites = mode === 'sa' ? provinces : [activeSite];
    exportSites.forEach((s) => {
      rows.push(
        [
          s.id,
          `"${s.name}"`,
          `"${s.capital}"`,
          s.lat,
          s.lon,
          s.gdp_zar_bn,
          s.municipal_water_debt_zar_bn,
          s.debt_to_gdp_pct,
          s.dam_storage_pct,
          s.nrw_pct,
          s.spei_12,
          s.grid_stress_index,
          s.pumping_grid_dependency_pct,
          s.normal_temp_c,
          s.normal_precip_mm,
          s.gbif_occurrences,
          s.shannon_h,
        ].join(',')
      );
    });

    rows.push('');
    rows.push('=== SIMULATION CONTROLS ===');
    rows.push(
      'delta_temp_c,delta_precip_pct,grid_outage_hours,nrw_reduction_pct,solar_pump_backup_pct'
    );
    rows.push(
      [deltaTempC, deltaPrecipPct, gridOutageHours, nrwReductionPct, solarPumpBackupPct].join(',')
    );

    if (simulation) {
      rows.push('');
      rows.push(
        `=== 90-DAY MECHANISTIC SIMULATION (${activeSite.name} | dT=${deltaTempC}C | dP=${deltaPrecipPct}% | Outage=${gridOutageHours}h/d | NRW Repair=${nrwReductionPct}% | Solar Pump Backup=${solarPumpBackupPct}%) ===`
      );
      rows.push(
        'day,reservoir_storage_pct,soil_moisture_pct,effective_delivery_pct,cumulative_economic_loss_zar_bn'
      );
      simulation.trajectory_90d.forEach((pt) => {
        rows.push(
          [
            pt.day,
            pt.reservoir_storage_pct,
            pt.soil_moisture_pct,
            pt.effective_delivery_pct,
            pt.cumulative_economic_loss_zar_bn,
          ].join(',')
        );
      });
    }

    downloadFile(
      `terrapulse_${activeSite.id}_${new Date().toISOString().slice(0, 10)}.csv`,
      rows.join('\n'),
      'text/csv;charset=utf-8;'
    );
  };

  const handleExportJSON = () => {
    if (!activeSite) return;
    const bundle = {
      metadata: {
        workbench: 'TerraPulse Open Research Workbench',
        exported_utc: new Date().toISOString(),
        mode,
        api_provenance_status: apiStatus,
        last_sync_utc: lastSyncUtc,
      },
      national_macro_baseline: macro,
      observational_sites: mode === 'sa' ? provinces : [activeSite],
      active_site_30d_analytics: activeSite.observed_analytics,
      mechanistic_simulation: simulation,
      simulation_controls: {
        delta_temp_c: deltaTempC,
        delta_precip_pct: deltaPrecipPct,
        grid_outage_hours: gridOutageHours,
        nrw_reduction_pct: nrwReductionPct,
        solar_pump_backup_pct: solarPumpBackupPct,
      },
      citations_bibtex: glossary.map((g) => ({
        key: g.citation_key,
        term: g.term,
        bibtex: g.bibtex,
      })),
    };
    downloadFile(
      `terrapulse_research_bundle_${activeSite.id}_${new Date().toISOString().slice(0, 10)}.json`,
      JSON.stringify(bundle, null, 2),
      'application/json'
    );
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0b0e14] text-slate-900 dark:text-[#e2e8f0] flex flex-col">
      {/* Top Command Bar */}
      <header className="sticky top-0 z-50 bg-slate-50 dark:bg-[#0b0e14] border-b border-slate-300 dark:border-[#1e2636] px-4 lg:px-6 py-3">
        <div className="max-w-[1600px] mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-md bg-white dark:bg-[#11151e] border border-slate-300 dark:border-[#1e2636] flex items-center justify-center">
              <EarthLogo isDark={theme === 'dark'} />
            </div>
            <div>
              <h1 className="text-base sm:text-lg font-semibold tracking-tight text-slate-900 dark:text-[#e2e8f0]">
                TerraPulse Open Research Workbench
              </h1>
              <p className="text-[11px] text-slate-600 dark:text-[#94a3b8]">
                Climate, Ecology &amp; Socio-Economic Resilience · Zero-Disk-Footprint Architecture
              </p>
            </div>
          </div>

          {/* Status Badge + Sync Button */}
          <div className="print-hide flex flex-wrap items-center gap-2">
            <div
              className={`inline-flex items-center gap-2 px-2 py-1 rounded text-[11px] font-mono font-medium tracking-wider uppercase border border-slate-300 dark:border-[#1e2636] bg-white dark:bg-[#11151e] ${
                liveSynced
                  ? 'text-teal-700 dark:text-[#2dd4bf]'
                  : 'text-amber-700 dark:text-[#f59e0b]'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  liveSynced ? 'bg-teal-500 dark:bg-[#2dd4bf]' : 'bg-amber-500 dark:bg-[#f59e0b]'
                }`}
              />
              <span>{apiStatus}</span>
              {lastSyncUtc && (
                <span className="font-mono text-[10px] tabular-nums border-l border-slate-300 dark:border-[#1e2636] pl-2">
                  {lastSyncUtc}
                </span>
              )}
            </div>

            <button
              onClick={handleManualSync}
              disabled={syncing}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-white dark:bg-[#11151e] hover:bg-slate-100 dark:hover:bg-[#1a2230] border border-slate-300 dark:border-[#1e2636] text-xs font-medium text-slate-900 dark:text-[#e2e8f0] transition-colors disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
              Verify &amp; Update Data
            </button>

            <button
              onClick={() => setDrawerOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-white dark:bg-[#11151e] hover:bg-slate-100 dark:hover:bg-[#1a2230] border border-slate-300 dark:border-[#1e2636] text-xs font-medium text-slate-900 dark:text-[#e2e8f0] transition-colors"
            >
              <BookOpen className="w-3.5 h-3.5" />
              Glossary &amp; Citations
            </button>

            <button
              type="button"
              onClick={() => setHelpOpen(true)}
              aria-haspopup="dialog"
              aria-expanded={helpOpen}
              aria-controls="help-about-dialog"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-white dark:bg-[#11151e] hover:bg-slate-100 dark:hover:bg-[#1a2230] border border-slate-300 dark:border-[#1e2636] text-xs font-medium text-slate-900 dark:text-[#e2e8f0] transition-colors"
            >
              <HelpCircle className="w-3.5 h-3.5" />
              Help &amp; About
            </button>

            <button
              onClick={handleExportCSV}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-white dark:bg-[#11151e] hover:bg-slate-100 dark:hover:bg-[#1a2230] border border-slate-300 dark:border-[#1e2636] text-xs font-medium text-slate-900 dark:text-[#e2e8f0] transition-colors"
            >
              <Download className="w-3.5 h-3.5 text-slate-600 dark:text-[#94a3b8]" />
              Export CSV
            </button>

            <button
              onClick={handleExportJSON}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-white dark:bg-[#11151e] hover:bg-slate-100 dark:hover:bg-[#1a2230] border border-slate-300 dark:border-[#1e2636] text-xs font-medium text-slate-900 dark:text-[#e2e8f0] transition-colors"
            >
              <FileJson className="w-3.5 h-3.5" />
              Export JSON
            </button>

            <button
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-white dark:bg-[#11151e] hover:bg-slate-100 dark:hover:bg-[#1a2230] border border-slate-300 dark:border-[#1e2636] text-xs font-medium text-slate-900 dark:text-[#e2e8f0] transition-colors"
            >
              <Printer className="w-3.5 h-3.5" />
              Print / PDF
            </button>

            <button
              type="button"
              onClick={() => setTheme((current) => (current === 'dark' ? 'light' : 'dark'))}
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-white dark:bg-[#11151e] hover:bg-slate-100 dark:hover:bg-[#1a2230] border border-slate-300 dark:border-[#1e2636] text-xs font-medium text-slate-900 dark:text-[#e2e8f0] transition-colors"
            >
              {theme === 'dark' ? (
                <Sun className="w-3.5 h-3.5" />
              ) : (
                <Moon className="w-3.5 h-3.5" />
              )}
              {theme === 'dark' ? 'Light Mode' : 'Dark Mode'}
            </button>
          </div>
        </div>

        {/* Mode Switcher & Global Coordinate Bar */}
        <div className="print-hide max-w-[1600px] mx-auto mt-3 pt-2.5 border-t border-slate-300 dark:border-[#1e2636] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setMode('sa')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors border ${
                mode === 'sa'
                  ? 'bg-slate-100 dark:bg-[#1a2230] text-slate-900 dark:text-[#e2e8f0] border-slate-500 dark:border-[#94a3b8]'
                  : 'bg-white dark:bg-[#11151e] text-slate-600 dark:text-[#94a3b8] border-slate-300 dark:border-[#1e2636] hover:text-slate-900 dark:hover:text-[#e2e8f0]'
              }`}
            >
              South Africa (9 Provinces)
            </button>
            <button
              onClick={() => setMode('global')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors border ${
                mode === 'global'
                  ? 'bg-slate-100 dark:bg-[#1a2230] text-slate-900 dark:text-[#e2e8f0] border-slate-500 dark:border-[#94a3b8]'
                  : 'bg-white dark:bg-[#11151e] text-slate-600 dark:text-[#94a3b8] border-slate-300 dark:border-[#1e2636] hover:text-slate-900 dark:hover:text-[#e2e8f0]'
              }`}
            >
              Global Coordinates Mode
            </button>
          </div>

          {mode === 'sa' ? (
            <div className="flex flex-wrap items-center gap-1.5">
              {provinces.map((p) => (
                <button
                  key={p.id}
                  onClick={() => handleSelectProvince(p.id)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                    selectedProvinceId === p.id
                      ? 'bg-slate-100 dark:bg-[#1a2230] text-slate-900 dark:text-[#e2e8f0] border border-slate-500 dark:border-[#94a3b8]'
                      : 'bg-white dark:bg-[#11151e] text-slate-600 dark:text-[#94a3b8] hover:text-slate-900 dark:hover:text-[#e2e8f0] border border-slate-300 dark:border-[#1e2636]'
                  }`}
                >
                  {p.name}
                </button>
              ))}
            </div>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const latNum = parseFloat(latInput);
                const lonNum = parseFloat(lonInput);
                if (!Number.isNaN(latNum) && !Number.isNaN(lonNum)) {
                  handleQueryGlobalSite(latNum, lonNum, siteNameInput || 'Custom Site');
                }
              }}
              className="flex flex-wrap items-center gap-2"
            >
              <input
                type="text"
                value={siteNameInput}
                onChange={(e) => setSiteNameInput(e.target.value)}
                placeholder="Site Name"
                className="px-2.5 py-1 rounded-md bg-white dark:bg-[#11151e] border border-slate-300 dark:border-[#1e2636] text-xs text-slate-900 dark:text-[#e2e8f0] placeholder-slate-500 dark:placeholder-[#94a3b8] w-36"
              />
              <input
                type="number"
                step="0.0001"
                min={-90}
                max={90}
                value={latInput}
                onChange={(e) => setLatInput(e.target.value)}
                placeholder="Lat"
                className="px-2.5 py-1 rounded-md bg-white dark:bg-[#11151e] border border-slate-300 dark:border-[#1e2636] text-xs font-mono tabular-nums text-slate-900 dark:text-[#e2e8f0] w-24"
              />
              <input
                type="number"
                step="0.0001"
                min={-180}
                max={180}
                value={lonInput}
                onChange={(e) => setLonInput(e.target.value)}
                placeholder="Lon"
                className="px-2.5 py-1 rounded-md bg-white dark:bg-[#11151e] border border-slate-300 dark:border-[#1e2636] text-xs font-mono tabular-nums text-slate-900 dark:text-[#e2e8f0] w-24"
              />
              <button
                type="submit"
                disabled={globalLoading}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-white dark:bg-[#11151e] hover:bg-slate-100 dark:hover:bg-[#1a2230] border border-slate-300 dark:border-[#1e2636] text-xs font-medium text-slate-900 dark:text-[#e2e8f0] transition-colors disabled:opacity-50"
              >
                <Compass className="w-3.5 h-3.5" />
                {globalLoading ? 'Querying…' : 'Query Global Site'}
              </button>
            </form>
          )}
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-[1600px] w-full mx-auto p-4 lg:p-6 space-y-4">
        {/* National / Regional KPI Strip */}
        {activeSite && (
          <div className="grid grid-cols-1 md:grid-cols-5 observatory-panel overflow-hidden md:divide-x divide-slate-300 dark:divide-[#1e2636]">
            <div className="min-w-0 px-3.5 py-3">
              <div className="flex items-center justify-between gap-2 observatory-label">
                <span>Dam Storage ({activeSite.name})</span>
                <Droplets className="w-4 h-4 text-slate-600 dark:text-[#94a3b8]" />
              </div>
              <div className="observatory-value text-teal-700 dark:text-[#2dd4bf] mt-1.5">
                {activeSite.dam_storage_pct}%
              </div>
              <div className="text-[11px] text-slate-600 dark:text-[#94a3b8] mt-1">
                SPEI-12: <span className="font-mono tabular-nums text-slate-900 dark:text-[#e2e8f0]">{activeSite.spei_12}</span>
              </div>
            </div>

            <div className="min-w-0 px-3.5 py-3">
              <div className="flex items-center justify-between gap-2 observatory-label">
                <span>Non-Revenue Water (NRW)</span>
                <TrendingDown className="w-4 h-4 text-slate-600 dark:text-[#94a3b8]" />
              </div>
              <div className="observatory-value text-amber-700 dark:text-[#f59e0b] mt-1.5">
                {activeSite.nrw_pct}%
              </div>
              <div className="text-[11px] text-slate-600 dark:text-[#94a3b8] mt-1 tabular-nums">
                {macro ? `SA Avg: ${macro.national_nrw_avg_pct}%` : 'Municipal pipe loss'}
              </div>
            </div>

            <div className="min-w-0 px-3.5 py-3">
              <div className="flex items-center justify-between gap-2 observatory-label">
                <span>Grid Stress &amp; Outage</span>
                <Zap className="w-4 h-4 text-slate-600 dark:text-[#94a3b8]" />
              </div>
              <div className="observatory-value text-amber-700 dark:text-[#f59e0b] mt-1.5">
                {activeSite.grid_stress_index}/100
              </div>
              <div className="text-[11px] text-slate-600 dark:text-[#94a3b8] mt-1 tabular-nums">
                Pump Dep: <span className="font-mono text-slate-900 dark:text-[#e2e8f0]">{activeSite.pumping_grid_dependency_pct}%</span> · Sim: {gridOutageHours}h/d
              </div>
            </div>

            <div className="min-w-0 px-3.5 py-3">
              <div className="flex items-center justify-between gap-2 observatory-label">
                <span>Water Debt &amp; Debt/GDP</span>
                <ShieldCheck className="w-4 h-4 text-slate-600 dark:text-[#94a3b8]" />
              </div>
              <div className="observatory-value text-rose-700 dark:text-[#f43f5e] mt-1.5">
                R{activeSite.municipal_water_debt_zar_bn}bn
              </div>
              <div className="text-[11px] text-slate-600 dark:text-[#94a3b8] mt-1 tabular-nums">
                Debt/GDP: {activeSite.debt_to_gdp_pct}% {macro ? `· SA Debt: R${macro.total_municipal_water_debt_zar_bn}bn` : ''}
              </div>
            </div>

            <div className="min-w-0 px-3.5 py-3">
              <div className="flex items-center justify-between gap-2 observatory-label">
                <span>GBIF Biodiversity</span>
                <Leaf className="w-4 h-4 text-slate-600 dark:text-[#94a3b8]" />
              </div>
              <div className="observatory-value text-teal-700 dark:text-[#2dd4bf] mt-1.5">
                {activeSite.gbif_occurrences.toLocaleString()}
              </div>
              <div className="text-[11px] text-slate-600 dark:text-[#94a3b8] mt-1 tabular-nums">
                {taxonomicLabels(activeTaxonomicBreakdown)}
              </div>
              <div className="text-[10px] text-slate-600 dark:text-[#94a3b8] mt-0.5 tabular-nums">
                Shannon H&apos;: <span className="font-mono text-slate-900 dark:text-[#e2e8f0]">{activeSite.shannon_h}</span> · {activeSite.species_richness.toLocaleString()} spp.
              </div>
            </div>
          </div>
        )}

        {/* Interactive Leaflet Map */}
        <MapPanel
          mode={mode}
          provinces={provinces}
          disasters={disasters}
          activeSite={activeSite}
          selectionVersion={provinceSelectionVersion}
          activeLayer={activeLayer}
          showDisasters={showDisasters}
          onLayerChange={setActiveLayer}
          onToggleDisasters={() => setShowDisasters((prev) => !prev)}
          onSelectProvince={handleSelectProvince}
          onSelectGlobalCoords={handleSelectGlobalCoordsFromMap}
          onLoadDisaster={handleLoadDisaster}
        />

        {/* Dual-Engine Visual Analytics Dashboard */}
        {activeSite && (
          <>
            <ObservedCharts provinces={provinces} activeSite={activeSite} isDark={theme === 'dark'} />
            <SimulatorPanel
              activeSite={activeSite}
              disasters={disasters}
              deltaTempC={deltaTempC}
              deltaPrecipPct={deltaPrecipPct}
              gridOutageHours={gridOutageHours}
              nrwReductionPct={nrwReductionPct}
              solarPumpBackupPct={solarPumpBackupPct}
              isDark={theme === 'dark'}
              simulation={simulation}
              simLoading={simLoading}
              onChangeDeltaTemp={setDeltaTempC}
              onChangeDeltaPrecip={setDeltaPrecipPct}
              onChangeGridOutage={setGridOutageHours}
              onChangeNrwReduction={setNrwReductionPct}
              onChangeSolarPumpBackup={setSolarPumpBackupPct}
              onLoadDisaster={handleLoadDisaster}
              onResetBaseline={handleResetBaseline}
            />
          </>
        )}
      </main>

      {/* Slide-Over Glossary & Citations Drawer */}
      <GlossaryDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        glossary={glossary}
        sources={sources}
      />
      <HelpAboutModal
        open={helpOpen}
        onClose={() => setHelpOpen(false)}
      />
    </div>
  );
}

export default App;
