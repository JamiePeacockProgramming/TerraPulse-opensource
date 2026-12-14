import React, { useCallback, useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { AlertTriangle, Layers, MapPin } from 'lucide-react';
import type { DisasterEvent, MapLayerId, SiteData } from '../types';

interface MapPanelProps {
  mode: 'sa' | 'global';
  provinces: SiteData[];
  disasters: DisasterEvent[];
  activeSite: SiteData | null;
  selectionVersion: number;
  activeLayer: MapLayerId;
  showDisasters: boolean;
  onLayerChange: (layer: MapLayerId) => void;
  onToggleDisasters: () => void;
  onSelectProvince: (provinceId: string) => void;
  onSelectGlobalCoords: (lat: number, lon: number) => void;
  onLoadDisaster: (disaster: DisasterEvent) => void;
}

const LAYER_OPTIONS: { id: MapLayerId; label: string }[] = [
  { id: 'water', label: 'Water Scarcity & Dam Levels' },
  { id: 'climate', label: 'Climate Anomaly (°C / SPEI)' },
  { id: 'grid', label: 'Electricity Grid & Pumping Stress' },
  { id: 'economy', label: 'Economic Impact & Debt Exposure' },
  { id: 'biodiversity', label: 'Biodiversity Richness (GBIF)' },
];

function getMarkerStyle(site: SiteData, layer: MapLayerId, isSelected: boolean) {
  let color = '#10b981';
  let radius = 12;

  if (layer === 'water') {
    if (site.dam_storage_pct < 72 || site.nrw_pct > 50) color = '#ef4444';
    else if (site.dam_storage_pct < 80) color = '#f59e0b';
    else color = '#06b6d4';
    radius = 10 + Math.max(4, (100 - site.dam_storage_pct) * 0.35);
  } else if (layer === 'climate') {
    if (site.spei_12 <= -1.3 || site.observed_temp_anomaly_c >= 1.65) color = '#f97316';
    else if (site.spei_12 < 0) color = '#eab308';
    else color = '#38bdf8';
    radius = 11 + Math.abs(site.spei_12) * 5;
  } else if (layer === 'grid') {
    if (site.grid_stress_index >= 80) color = '#ef4444';
    else if (site.grid_stress_index >= 70) color = '#f59e0b';
    else color = '#10b981';
    radius = 9 + (site.grid_stress_index / 100) * 12;
  } else if (layer === 'economy') {
    if (site.municipal_water_debt_zar_bn >= 25) color = '#f43f5e';
    else if (site.municipal_water_debt_zar_bn >= 12) color = '#fb923c';
    else color = '#a78bfa';
    radius = 10 + Math.min(18, site.municipal_water_debt_zar_bn * 0.4);
  } else if (layer === 'biodiversity') {
    if (site.shannon_h >= 4.2) color = '#10b981';
    else if (site.shannon_h >= 3.7) color = '#34d399';
    else color = '#2dd4bf';
    radius = 9 + (site.gbif_occurrences / 1300000) * 16;
  }

  return {
    color: isSelected ? '#ffffff' : color,
    weight: isSelected ? 3 : 1.5,
    fillColor: color,
    fillOpacity: isSelected ? 0.85 : 0.6,
    radius,
  };
}

function getLayerMetricSummary(site: SiteData, layer: MapLayerId): string {
  switch (layer) {
    case 'water':
      return `Dam Storage: <b>${site.dam_storage_pct}%</b> · NRW Loss: <b>${site.nrw_pct}%</b>`;
    case 'climate':
      return `SPEI-12: <b>${site.spei_12}</b> · ΔT Anomaly: <b>+${site.observed_temp_anomaly_c}°C</b>`;
    case 'grid':
      return `Grid Stress: <b>${site.grid_stress_index}/100</b> · Pump Dep: <b>${site.pumping_grid_dependency_pct}%</b>`;
    case 'economy':
      return `Water Debt: <b>R${site.municipal_water_debt_zar_bn}bn</b> · GDP: <b>R${site.gdp_zar_bn}bn</b>`;
    case 'biodiversity':
      return `GBIF: <b>${site.gbif_occurrences.toLocaleString()}</b> · Shannon H': <b>${site.shannon_h}</b>`;
  }
}

function getProvinceZoom(provinceId: string): number {
  switch (provinceId) {
    case 'gauteng':
      return 8;
    case 'eastern_cape':
    case 'free_state':
    case 'north_west':
      return 6.5;
    case 'northern_cape':
      return 6;
    default:
      return 7;
  }
}

export const MapPanel: React.FC<MapPanelProps> = ({
  mode,
  provinces,
  disasters,
  activeSite,
  selectionVersion,
  activeLayer,
  showDisasters,
  onLayerChange,
  onToggleDisasters,
  onSelectProvince,
  onSelectGlobalCoords,
  onLoadDisaster,
}) => {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layersGroupRef = useRef<L.LayerGroup | null>(null);
  const disasterGroupRef = useRef<L.LayerGroup | null>(null);
  const modeRef = useRef(mode);
  const autoZoomEnabledRef = useRef(true);
  const hasZoomedToSelectionRef = useRef(false);
  const zoomOutTimerRef = useRef<number | null>(null);
  const ignoreLeaveUntilRef = useRef(0);
  const previousModeRef = useRef<'sa' | 'global' | null>(null);
  const lastSelectionVersionRef = useRef(selectionVersion);
  const [autoZoomEnabled, setAutoZoomEnabled] = useState(true);

  modeRef.current = mode;
  autoZoomEnabledRef.current = autoZoomEnabled;

  const clearZoomOutTimer = useCallback(() => {
    if (zoomOutTimerRef.current !== null) {
      window.clearTimeout(zoomOutTimerRef.current);
      zoomOutTimerRef.current = null;
    }
  }, []);

  const zoomToSelection = useCallback(
    (site: SiteData) => {
      const map = mapRef.current;
      if (!map || modeRef.current !== 'sa') return;

      clearZoomOutTimer();
      hasZoomedToSelectionRef.current = true;
      map.flyTo([site.lat, site.lon], getProvinceZoom(site.id), {
        duration: 1.2,
      });
    },
    [clearZoomOutTimer]
  );

  // Initialize Leaflet map once
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [-28.8, 24.8],
      zoom: 5,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>',
      subdomains: ['a', 'b', 'c'],
      maxZoom: 19,
    }).addTo(map);

    layersGroupRef.current = L.layerGroup().addTo(map);
    disasterGroupRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    const container = map.getContainer();
    const handleMouseEnter = () => clearZoomOutTimer();
    const handleMouseLeave = () => {
      if (
        !autoZoomEnabledRef.current ||
        !hasZoomedToSelectionRef.current ||
        modeRef.current !== 'sa' ||
        Date.now() < ignoreLeaveUntilRef.current
      ) {
        return;
      }

      clearZoomOutTimer();
      zoomOutTimerRef.current = window.setTimeout(() => {
        zoomOutTimerRef.current = null;
        if (
          !autoZoomEnabledRef.current ||
          !hasZoomedToSelectionRef.current ||
          modeRef.current !== 'sa'
        ) {
          return;
        }

        hasZoomedToSelectionRef.current = false;
        map.flyTo([-28.8, 24.8], 5, { duration: 1.2 });
      }, 400);
    };
    const handleResize = () => {
      clearZoomOutTimer();
      ignoreLeaveUntilRef.current = Date.now() + 500;
    };

    container.addEventListener('mouseenter', handleMouseEnter);
    container.addEventListener('mouseleave', handleMouseLeave);
    map.on('resize', handleResize);

    return () => {
      clearZoomOutTimer();
      container.removeEventListener('mouseenter', handleMouseEnter);
      container.removeEventListener('mouseleave', handleMouseLeave);
      map.off('resize', handleResize);
      map.remove();
      mapRef.current = null;
    };
  }, [clearZoomOutTimer]);

  // Handle map clicks in Global mode
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const handleClick = (e: L.LeafletMouseEvent) => {
      if (mode === 'global') {
        onSelectGlobalCoords(
          Number(e.latlng.lat.toFixed(4)),
          Number(e.latlng.lng.toFixed(4))
        );
      }
    };

    map.on('click', handleClick);
    return () => {
      map.off('click', handleClick);
    };
  }, [mode, onSelectGlobalCoords]);

  // Return to the overview when leaving global mode, or follow a global site.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const previousMode = previousModeRef.current;
    previousModeRef.current = mode;

    if (previousMode !== null && previousMode !== mode) {
      clearZoomOutTimer();
      hasZoomedToSelectionRef.current = false;
    }

    if (mode === 'sa') {
      if (previousMode === 'global') {
        map.flyTo([-28.8, 24.8], 5, { duration: 1.2 });
      }
    } else if (activeSite && activeSite.id.startsWith('global_')) {
      clearZoomOutTimer();
      hasZoomedToSelectionRef.current = false;
      map.flyTo([activeSite.lat, activeSite.lon], 5, { duration: 1.2 });
    }
  }, [mode, activeSite?.id, clearZoomOutTimer]);

  useEffect(() => {
    if (
      lastSelectionVersionRef.current === selectionVersion ||
      mode !== 'sa' ||
      !activeSite
    ) {
      return;
    }

    lastSelectionVersionRef.current = selectionVersion;
    zoomToSelection(activeSite);
  }, [selectionVersion, mode, activeSite, zoomToSelection]);

  // Render province or global site markers
  useEffect(() => {
    const group = layersGroupRef.current;
    if (!group) return;
    group.clearLayers();

    if (mode === 'sa') {
      provinces.forEach((prov) => {
        const isSelected = activeSite?.id === prov.id;
        const style = getMarkerStyle(prov, activeLayer, isSelected);
        const marker = L.circleMarker([prov.lat, prov.lon], style);

        marker.bindTooltip(
          `<div class="text-xs"><strong>${prov.name}</strong> (${prov.capital})<br/>${getLayerMetricSummary(prov, activeLayer)}</div>`,
          { direction: 'top', offset: [0, -6] }
        );

        marker.on('click', () => {
          onSelectProvince(prov.id);
        });

        marker.addTo(group);
      });
    } else if (activeSite) {
      const marker = L.circleMarker([activeSite.lat, activeSite.lon], {
        color: '#ffffff',
        weight: 3,
        fillColor: '#10b981',
        fillOpacity: 0.85,
        radius: 14,
      });
      marker.bindTooltip(
        `<div class="text-xs"><strong>${activeSite.name}</strong><br/>${activeSite.lat.toFixed(2)}°, ${activeSite.lon.toFixed(2)}°</div>`,
        { permanent: true, direction: 'top', offset: [0, -10] }
      );
      marker.addTo(group);
    }
  }, [mode, provinces, activeSite, activeLayer, onSelectProvince]);

  // Render disaster epicenter markers
  useEffect(() => {
    const group = disasterGroupRef.current;
    if (!group) return;
    group.clearLayers();

    if (!showDisasters) return;

    disasters.forEach((d) => {
      const icon = L.divIcon({
        className: 'custom-disaster-pin',
        html: `<div style="width:22px;height:22px;border-radius:9999px;background:rgba(244,63,94,0.22);border:2px solid #f43f5e;display:flex;align-items:center;justify-content:center;box-shadow:0 0 12px rgba(244,63,94,0.65);"><div style="width:7px;height:7px;border-radius:9999px;background:#fb7185;"></div></div>`,
        iconSize: [22, 22],
        iconAnchor: [11, 11],
      });

      const marker = L.marker([d.lat, d.lon], { icon });

      const popupHtml = `
        <div class="w-64 p-1 text-xs space-y-2">
          <div class="flex items-center justify-between gap-2">
            <span class="px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 font-semibold">${d.year}</span>
            <span class="text-slate-400">${d.event_type}</span>
          </div>
          <div class="font-semibold text-sm text-slate-100 leading-snug">${d.title}</div>
          <div class="grid grid-cols-2 gap-1.5 bg-slate-950/70 p-2 rounded border border-slate-800">
            <div><span class="text-slate-400 block">Econ. Loss</span><span class="font-mono font-semibold text-rose-300">R${d.economic_loss_zar_bn}bn</span></div>
            <div><span class="text-slate-400 block">Affected</span><span class="font-mono font-semibold text-amber-300">${d.affected_population.toLocaleString()}</span></div>
          </div>
          <p class="text-slate-300 leading-relaxed">${d.infrastructure_impact}</p>
          <button
            data-disaster-id="${d.id}"
            class="w-full py-1.5 px-2.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-medium text-xs transition-colors cursor-pointer"
          >
            Load Anomaly into Simulator
          </button>
        </div>
      `;

      marker.bindPopup(popupHtml);
      marker.on('popupopen', (ev) => {
        const popupEl = ev.popup.getElement();
        const btn = popupEl?.querySelector(`button[data-disaster-id="${d.id}"]`);
        if (btn) {
          btn.addEventListener('click', () => {
            onLoadDisaster(d);
            marker.closePopup();
          });
        }
      });

      marker.addTo(group);
    });
  }, [disasters, showDisasters, onLoadDisaster]);

  return (
    <div className="bg-slate-900/80 border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
      <div className="px-4 py-3 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Layers className="w-4 h-4 text-emerald-400" />
          <h2 className="text-sm font-semibold text-slate-100">
            Geospatial Resilience Atlas
          </h2>
          <span className="text-xs text-slate-400 hidden sm:inline">
            {mode === 'sa'
              ? 'Click any province marker to inspect & simulate'
              : 'Click anywhere on the map to sample global coordinates'}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-pressed={autoZoomEnabled}
            title="Automatically return to the South Africa overview when the pointer leaves the map"
            onClick={() => {
              if (autoZoomEnabled) clearZoomOutTimer();
              setAutoZoomEnabled(!autoZoomEnabled);
            }}
            className={`px-3 py-1 rounded-full text-xs font-medium border transition-colors ${
              autoZoomEnabled
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                : 'bg-slate-800/70 border-slate-700 text-slate-400 hover:text-slate-200'
            }`}
          >
            Auto-Zoom: {autoZoomEnabled ? 'ON' : 'OFF'}
          </button>
          <button
            onClick={onToggleDisasters}
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium border transition-colors ${
              showDisasters
                ? 'bg-rose-500/15 border-rose-500/40 text-rose-300'
                : 'bg-slate-800/70 border-slate-700 text-slate-400 hover:text-slate-200'
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5" />
            {showDisasters ? 'Disaster Epicenters: ON' : 'Disaster Epicenters: OFF'}
          </button>
        </div>
      </div>

      {/* Category Filter Pills */}
      <div className="px-4 py-2.5 bg-slate-950/60 border-b border-slate-800/80 flex flex-wrap gap-2">
        {LAYER_OPTIONS.map((layer) => {
          const active = activeLayer === layer.id;
          return (
            <button
              key={layer.id}
              onClick={() => onLayerChange(layer.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                active
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/50 shadow-sm'
                  : 'bg-slate-900 text-slate-400 border border-slate-800 hover:text-slate-200 hover:border-slate-700'
              }`}
            >
              {layer.label}
            </button>
          );
        })}
      </div>

      {/* Map Viewport */}
      <div className="relative h-[400px] w-full">
        <div ref={mapContainerRef} className="h-full w-full z-0" />
        {activeSite && (
          <div className="absolute bottom-3 left-3 z-[400] bg-slate-950/90 backdrop-blur border border-slate-700/80 rounded-xl px-3 py-2 text-xs shadow-lg">
            <div className="flex items-center gap-1.5 font-semibold text-emerald-300">
              <MapPin className="w-3.5 h-3.5" />
              <span>{activeSite.name}</span>
              <span className="text-slate-400 font-normal">({activeSite.capital})</span>
            </div>
            <div className="text-slate-300 mt-0.5 font-mono text-[11px]">
              Lat {activeSite.lat.toFixed(3)}° · Lon {activeSite.lon.toFixed(3)}° · Normal {activeSite.normal_temp_c}°C / {activeSite.normal_precip_mm}mm
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
