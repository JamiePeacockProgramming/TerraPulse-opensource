export type MapLayerId =
  | 'water'
  | 'climate'
  | 'grid'
  | 'economy'
  | 'biodiversity';

export interface DailyPoint {
  date: string;
  temp_c: number;
  precip_mm: number;
  et0_mm: number;
  vpd_kpa: number;
}

export interface TrendStats {
  slope_per_day: number;
  p_value: number;
  r_squared: number;
}

export interface ObservedAnalytics {
  series_30d: DailyPoint[];
  mean_temp_30d_c: number;
  total_precip_30d_mm: number;
  temp_z_score: number;
  precip_z_score: number;
  temp_trend: TrendStats;
  precip_trend: TrendStats;
}

export interface SiteData {
  id: string;
  name: string;
  capital: string;
  lat: number;
  lon: number;
  gdp_share_pct: number;
  gdp_zar_bn: number;
  municipal_water_debt_zar_bn: number;
  debt_to_gdp_pct: number;
  dam_storage_pct: number;
  nrw_pct: number;
  spei_12: number;
  grid_stress_index: number;
  pumping_grid_dependency_pct: number;
  normal_temp_c: number;
  normal_precip_mm: number;
  observed_temp_anomaly_c: number;
  gbif_occurrences: number;
  gbif_taxonomic_breakdown?: Record<string, number>;
  shannon_h: number;
  species_richness: number;
  elevation_m: number;
  observed_analytics: ObservedAnalytics;
  api_status?: string;
  last_sync_utc?: string;
}

export interface NationalMacro {
  country: string;
  iso3: string;
  water_crisis_gdp_drag_pct: number;
  water_crisis_gdp_drag_zar_bn: number;
  total_municipal_water_debt_zar_bn: number;
  national_nrw_avg_pct: number;
  national_debt_to_gdp_pct: number;
  total_gdp_zar_bn: number;
  baseline_period: string;
  live_gbif_national_count?: number;
  gbif_taxonomic_breakdown?: Record<string, number>;
}

export interface DisasterEvent {
  id: string;
  title: string;
  year: string;
  province_id: string;
  lat: number;
  lon: number;
  event_type: string;
  affected_population: number;
  economic_loss_zar_bn: number;
  infrastructure_impact: string;
  preset_delta_temp_c: number;
  preset_delta_precip_pct: number;
  preset_grid_outage_hours: number;
  preset_label: string;
}

export interface ProvincesResponse {
  status: string;
  last_sync_utc: string;
  macro: NationalMacro;
  provinces: SiteData[];
  disasters: DisasterEvent[];
}

export interface HealthSyncResponse {
  status: string;
  live_synced: boolean;
  last_sync_utc: string;
  api_checks: Record<string, { ok: boolean; detail: string }>;
}

export interface SimulationTrajectoryPoint {
  day: number;
  reservoir_storage_pct: number;
  soil_moisture_pct: number;
  effective_delivery_pct: number;
  cumulative_economic_loss_zar_bn: number;
}

export interface SimulationResponse {
  site_name: string;
  inputs: {
    delta_temp_c: number;
    delta_precip_pct: number;
    grid_outage_hours: number;
    nrw_reduction_pct: number;
    solar_pump_backup_pct: number;
  };
  summary: {
    simulated_temp_c: number;
    simulated_rh_pct: number;
    vpd_kpa: number;
    et0_mm_day: number;
    final_soil_moisture_pct: number;
    final_reservoir_storage_pct: number;
    effective_delivery_pct: number;
    projected_economic_loss_zar_bn: number;
    ecological_stress_rating: string;
  };
  trajectory_90d: SimulationTrajectoryPoint[];
}

export interface GlossaryItem {
  term: string;
  symbol: string;
  units: string;
  equation: string;
  definition: string;
  citation_key: string;
  bibtex: string;
}

export interface VerifiedSource {
  name: string;
  url: string;
  role: string;
}

export interface ReferenceResponse {
  glossary: GlossaryItem[];
  sources: VerifiedSource[];
  disasters: DisasterEvent[];
}
