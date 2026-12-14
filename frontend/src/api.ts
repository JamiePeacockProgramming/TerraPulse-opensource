import type {
  HealthSyncResponse,
  ProvincesResponse,
  ReferenceResponse,
  SimulationResponse,
  SiteData,
} from './types';

const SESSION_KEYS = {
  PROVINCES: 'terrapulse_provinces_snapshot_v1',
  REFERENCE: 'terrapulse_reference_snapshot_v1',
  HEALTH: 'terrapulse_health_snapshot_v1',
};

function readSession<T>(key: string): T | null {
  try {
    const raw = sessionStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function writeSession<T>(key: string, value: T): void {
  try {
    sessionStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}

export async function fetchHealthAndSync(forceCheck = false): Promise<HealthSyncResponse> {
  try {
    const res = await fetch(`/api/health-and-sync?force_check=${forceCheck}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as HealthSyncResponse;
    writeSession(SESSION_KEYS.HEALTH, data);
    return data;
  } catch (err) {
    const cached = readSession<HealthSyncResponse>(SESSION_KEYS.HEALTH);
    if (cached) return cached;
    throw err;
  }
}

export async function fetchProvinces(): Promise<ProvincesResponse> {
  try {
    const res = await fetch('/api/provinces');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as ProvincesResponse;
    writeSession(SESSION_KEYS.PROVINCES, data);
    return data;
  } catch (err) {
    const cached = readSession<ProvincesResponse>(SESSION_KEYS.PROVINCES);
    if (cached) return cached;
    throw err;
  }
}

export async function fetchGlobalSite(lat: number, lon: number, name: string): Promise<SiteData> {
  const params = new URLSearchParams({
    lat: String(lat),
    lon: String(lon),
    name,
  });
  const res = await fetch(`/api/global-site?${params.toString()}`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return (await res.json()) as SiteData;
}

export async function runSimulation(payload: {
  province_id?: string | null;
  site?: SiteData;
  delta_temp_c: number;
  delta_precip_pct: number;
  grid_outage_hours: number;
  nrw_reduction_pct: number;
  solar_pump_backup_pct: number;
}): Promise<SimulationResponse> {
  const body =
    payload.province_id && !payload.province_id.startsWith('global_')
      ? {
          province_id: payload.province_id,
          delta_temp_c: payload.delta_temp_c,
          delta_precip_pct: payload.delta_precip_pct,
          grid_outage_hours: payload.grid_outage_hours,
          nrw_reduction_pct: payload.nrw_reduction_pct,
          solar_pump_backup_pct: payload.solar_pump_backup_pct,
        }
      : {
          province_id: null,
          site_name: payload.site?.name,
          lat: payload.site?.lat,
          lon: payload.site?.lon,
          normal_temp_c: payload.site?.normal_temp_c,
          normal_precip_mm: payload.site?.normal_precip_mm,
          dam_storage_pct: payload.site?.dam_storage_pct,
          nrw_pct: payload.site?.nrw_pct,
          pumping_grid_dependency_pct: payload.site?.pumping_grid_dependency_pct,
          gdp_zar_bn: payload.site?.gdp_zar_bn,
          elevation_m: payload.site?.elevation_m,
          spei_12: payload.site?.spei_12,
          delta_temp_c: payload.delta_temp_c,
          delta_precip_pct: payload.delta_precip_pct,
          grid_outage_hours: payload.grid_outage_hours,
          nrw_reduction_pct: payload.nrw_reduction_pct,
          solar_pump_backup_pct: payload.solar_pump_backup_pct,
        };

  const res = await fetch('/api/simulate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return (await res.json()) as SimulationResponse;
}

export async function fetchReference(): Promise<ReferenceResponse> {
  try {
    const res = await fetch('/api/reference');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as ReferenceResponse;
    writeSession(SESSION_KEYS.REFERENCE, data);
    return data;
  } catch (err) {
    const cached = readSession<ReferenceResponse>(SESSION_KEYS.REFERENCE);
    if (cached) return cached;
    throw err;
  }
}
