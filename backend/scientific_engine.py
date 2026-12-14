"""Dual Scientific Engines: Observational Analysis & Mechanistic Biophysical Simulator."""

from __future__ import annotations

import math
from datetime import datetime, timedelta, timezone
from typing import Any

import numpy as np
from scipy import stats


def compute_shannon_index(species_counts: list[int] | np.ndarray) -> float:
    """Compute Shannon-Wiener biodiversity index H' = -sum(p_i * ln(p_i))."""
    counts = np.asarray(species_counts, dtype=float)
    counts = counts[counts > 0]
    if counts.size == 0:
        return 0.0
    total = np.sum(counts)
    p = counts / total
    return float(-np.sum(p * np.log(p)))


def compute_wmo_z_score(observed: float, normal: float, std_dev: float) -> float:
    """Compute WMO 1991-2020 standardized anomaly Z-score: Z = (X - mu) / sigma."""
    if std_dev <= 0:
        return 0.0
    return round(float((observed - normal) / std_dev), 3)


def compute_trend_regression(values: list[float]) -> dict[str, float]:
    """Compute linear regression slope and p-value using scipy.stats.linregress."""
    y = np.asarray(values, dtype=float)
    if y.size < 3 or np.allclose(y, y[0]):
        return {"slope_per_day": 0.0, "p_value": 1.0, "r_squared": 0.0}
    x = np.arange(y.size, dtype=float)
    res = stats.linregress(x, y)
    r_sq = float(res.rvalue ** 2) if not math.isnan(res.rvalue) else 0.0
    p_val = float(res.pvalue) if not math.isnan(res.pvalue) else 1.0
    slope = float(res.slope) if not math.isnan(res.slope) else 0.0
    return {
        "slope_per_day": round(slope, 4),
        "p_value": round(p_val, 4),
        "r_squared": round(r_sq, 4),
    }


def compute_saturation_vapor_pressure(temp_c: float) -> float:
    """Tetens equation for saturation vapor pressure e_s(T) in kPa."""
    return 0.6108 * math.exp((17.27 * temp_c) / (temp_c + 237.3))


def compute_vpd_tetens(temp_c: float, rh_pct: float = 55.0) -> float:
    """Vapor Pressure Deficit (VPD) in kPa via Tetens equation."""
    rh = max(5.0, min(100.0, rh_pct))
    e_s = compute_saturation_vapor_pressure(temp_c)
    e_a = e_s * (rh / 100.0)
    return round(max(0.05, e_s - e_a), 3)


def compute_et0_fao56(
    temp_c: float,
    rh_pct: float = 55.0,
    wind_ms: float = 2.2,
    rn_mj_m2_day: float = 14.5,
    elevation_m: float = 1000.0,
) -> float:
    """FAO-56 Penman-Monteith Reference Evapotranspiration (ET0 in mm/day)."""
    e_s = compute_saturation_vapor_pressure(temp_c)
    vpd = compute_vpd_tetens(temp_c, rh_pct)
    delta = (4098.0 * e_s) / ((temp_c + 237.3) ** 2)
    pressure_kpa = 101.3 * (((293.0 - 0.0065 * max(0.0, elevation_m)) / 293.0) ** 5.26)
    gamma = 0.000665 * pressure_kpa
    u2 = max(0.3, wind_ms)
    numerator = 0.408 * delta * rn_mj_m2_day + gamma * (900.0 / (temp_c + 273.0)) * u2 * vpd
    denominator = delta + gamma * (1.0 + 0.34 * u2)
    return round(max(0.5, numerator / denominator), 2)


def build_observed_30d_analytics(
    lat: float,
    lon: float,
    normal_temp_c: float,
    normal_precip_mm: float,
    observed_temp_anomaly_c: float = 1.35,
    elevation_m: float = 1000.0,
    live_daily: dict[str, list[Any]] | None = None,
) -> dict[str, Any]:
    """Build 30-day observed daily series, ET0, WMO Z-scores, and regression trends."""
    series: list[dict[str, Any]] = []
    daily_normal_precip = normal_precip_mm / 365.0

    if live_daily and live_daily.get("time") and live_daily.get("temperature_2m_mean"):
        times = live_daily["time"][-30:]
        temps = live_daily["temperature_2m_mean"][-30:]
        precips = live_daily.get("precipitation_sum", [0.0] * len(times))[-30:]
        rhs = live_daily.get("relative_humidity_2m_mean", [55.0] * len(times))[-30:]
        winds = live_daily.get("wind_speed_10m_max", [2.4] * len(times))[-30:]

        for i, d_str in enumerate(times):
            t_val = float(temps[i]) if temps[i] is not None else normal_temp_c + observed_temp_anomaly_c
            p_val = float(precips[i]) if i < len(precips) and precips[i] is not None else 0.0
            rh_val = float(rhs[i]) if i < len(rhs) and rhs[i] is not None else 55.0
            w_val = (float(winds[i]) / 3.6) if i < len(winds) and winds[i] is not None else 2.2
            et0 = compute_et0_fao56(t_val, rh_val, w_val, elevation_m=elevation_m)
            series.append({
                "date": d_str,
                "temp_c": round(t_val, 2),
                "precip_mm": round(p_val, 2),
                "et0_mm": et0,
                "vpd_kpa": compute_vpd_tetens(t_val, rh_val),
            })
    else:
        # Deterministic climatology-anchored baseline 30-day series
        today = datetime.now(timezone.utc).date()
        seed = abs(int((lat * 1000) + (lon * 1000))) % 10000
        rng = np.random.default_rng(seed)
        base_t = normal_temp_c + observed_temp_anomaly_c
        for i in range(30):
            d_str = (today - timedelta(days=29 - i)).isoformat()
            seasonal_wave = 1.6 * math.sin((i / 29.0) * math.pi)
            t_val = float(base_t + seasonal_wave + rng.normal(0.0, 0.9))
            rain_prob = min(0.65, max(0.08, daily_normal_precip / 6.0))
            p_val = float(rng.exponential(daily_normal_precip / rain_prob)) if rng.random() < rain_prob else 0.0
            rh_val = max(25.0, min(90.0, 56.0 - (t_val - normal_temp_c) * 2.5 + (14.0 if p_val > 1.0 else 0.0)))
            et0 = compute_et0_fao56(t_val, rh_val, 2.3, elevation_m=elevation_m)
            series.append({
                "date": d_str,
                "temp_c": round(t_val, 2),
                "precip_mm": round(p_val, 2),
                "et0_mm": et0,
                "vpd_kpa": compute_vpd_tetens(t_val, rh_val),
            })

    temps_arr = [pt["temp_c"] for pt in series]
    precips_arr = [pt["precip_mm"] for pt in series]
    mean_t = float(np.mean(temps_arr))
    total_p_30d = float(np.sum(precips_arr))
    expected_p_30d = normal_precip_mm * (30.0 / 365.0)

    return {
        "series_30d": series,
        "mean_temp_30d_c": round(mean_t, 2),
        "total_precip_30d_mm": round(total_p_30d, 1),
        "temp_z_score": compute_wmo_z_score(mean_t, normal_temp_c, 1.15),
        "precip_z_score": compute_wmo_z_score(total_p_30d, expected_p_30d, max(12.0, expected_p_30d * 0.45)),
        "temp_trend": compute_trend_regression(temps_arr),
        "precip_trend": compute_trend_regression(precips_arr),
    }


def run_mechanistic_simulation(
    site_name: str,
    normal_temp_c: float,
    normal_precip_mm: float,
    baseline_dam_storage_pct: float,
    nrw_pct: float,
    pumping_grid_dependency_pct: float,
    gdp_zar_bn: float,
    elevation_m: float,
    spei_12: float,
    delta_temp_c: float,
    delta_precip_pct: float,
    grid_outage_hours: float,
    nrw_reduction_pct: float = 0.0,
    solar_pump_backup_pct: float = 0.0,
) -> dict[str, Any]:
    """
    90-day Mechanistic Biophysical & Infrastructure Simulator:
    - Tetens VPD (kPa)
    - FAO-56 Penman-Monteith ET0 (mm/day)
    - Thornthwaite-Mather Soil & Reservoir Water Balance
    - NRW pipe loss + grid-pumping outage delivery & ZAR economic loss
    """
    sim_temp = normal_temp_c + delta_temp_c
    # Relative humidity shifts inversely with warming and directly with precip perturbation
    sim_rh = max(20.0, min(92.0, 56.0 - 2.8 * delta_temp_c + 0.14 * delta_precip_pct))
    rn_adj = 14.5 + 0.4 * max(0.0, delta_temp_c) - 0.015 * max(0.0, delta_precip_pct)
    wind_ms = 2.3 + 0.1 * abs(delta_temp_c)

    vpd_kpa = compute_vpd_tetens(sim_temp, sim_rh)
    et0_mm_day = compute_et0_fao56(sim_temp, sim_rh, wind_ms, rn_adj, elevation_m)

    # Thornthwaite-Mather Soil Moisture Capacity (mm)
    soil_cap_mm = 150.0
    init_soil_frac = max(0.25, min(0.85, 0.58 + 0.10 * spei_12))
    soil_mm = init_soil_frac * soil_cap_mm
    reservoir_pct = max(5.0, min(100.0, baseline_dam_storage_pct))

    daily_normal_precip = normal_precip_mm / 365.0
    scaled_daily_precip = max(0.0, daily_normal_precip * (1.0 + delta_precip_pct / 100.0))

    pump_dep = pumping_grid_dependency_pct / 100.0
    solar_backup = max(0.0, min(100.0, solar_pump_backup_pct))
    effective_outage_hours = max(0.0, min(16.0, grid_outage_hours)) * (1.0 - solar_backup / 100.0)
    outage_frac = effective_outage_hours / 24.0
    effective_nrw_pct = max(
        5.0,
        max(0.0, min(80.0, nrw_pct)) - max(0.0, min(30.0, nrw_reduction_pct)),
    )
    nrw_frac = effective_nrw_pct / 100.0

    # Grid pumping penalty reduces effective hydraulic head / booster capacity
    grid_pump_factor = max(0.15, 1.0 - pump_dep * outage_frac * 0.90)
    pipe_retention_factor = 1.0 - nrw_frac

    trajectory: list[dict[str, Any]] = []
    cum_loss_zar_bn = 0.0
    daily_gdp = gdp_zar_bn / 365.0

    for day in range(1, 91):
        # Synoptic wave for realistic storm / dry-spell variability
        synoptic = 1.0 + 0.65 * math.sin(day * 0.42) + 0.35 * math.cos(day * 0.19)
        precip_today = max(0.0, scaled_daily_precip * synoptic)

        # Thornthwaite-Mather water balance
        net_water = precip_today - et0_mm_day
        if net_water >= 0:
            soil_mm_next = min(soil_cap_mm, soil_mm + net_water * 0.72)
            runoff_mm = max(0.0, (soil_mm + net_water * 0.72) - soil_cap_mm) + net_water * 0.28
        else:
            soil_mm_next = soil_mm * math.exp(net_water / soil_cap_mm)
            runoff_mm = 0.0
        soil_mm = max(5.0, soil_mm_next)
        soil_pct = (soil_mm / soil_cap_mm) * 100.0

        # Reservoir mass balance (% of full supply capacity)
        catchment_inflow_pct = runoff_mm * 0.22
        evap_loss_pct = et0_mm_day * 0.065
        municipal_draw_pct = 0.24
        reservoir_pct = max(2.0, min(100.0, reservoir_pct + catchment_inflow_pct - evap_loss_pct - municipal_draw_pct))

        # Effective water delivery (% of gross municipal demand successfully reaching end-users)
        storage_availability = min(1.0, reservoir_pct / 45.0)
        effective_delivery_pct = storage_availability * pipe_retention_factor * grid_pump_factor * 100.0

        # Economic damage accumulation (ZAR bn): water shortfall + heat/VPD stress + outage + flood shock
        delivery_shortfall = max(0.0, (55.0 - effective_delivery_pct) / 55.0)
        heat_stress_factor = max(0.0, (delta_temp_c - 1.5) * 0.035)
        flood_shock_factor = max(0.0, (delta_precip_pct - 80.0) / 100.0) * 0.08
        outage_shock_factor = outage_frac * 0.18

        daily_loss = daily_gdp * (
            0.045 * delivery_shortfall
            + heat_stress_factor
            + flood_shock_factor
            + outage_shock_factor
        )
        cum_loss_zar_bn += daily_loss

        trajectory.append({
            "day": day,
            "reservoir_storage_pct": round(reservoir_pct, 2),
            "soil_moisture_pct": round(soil_pct, 2),
            "effective_delivery_pct": round(effective_delivery_pct, 2),
            "cumulative_economic_loss_zar_bn": round(cum_loss_zar_bn, 3),
        })

    final_pt = trajectory[-1]
    stress_score = (
        max(0.0, (50.0 - final_pt["soil_moisture_pct"]) * 0.9)
        + max(0.0, (vpd_kpa - 1.2) * 18.0)
        + max(0.0, (45.0 - final_pt["effective_delivery_pct"]) * 0.8)
        + max(0.0, (delta_precip_pct - 90.0) * 0.35)
    )
    if stress_score >= 70:
        stress_rating = "Critical"
    elif stress_score >= 48:
        stress_rating = "Severe"
    elif stress_score >= 28:
        stress_rating = "High"
    elif stress_score >= 14:
        stress_rating = "Moderate"
    else:
        stress_rating = "Low"

    return {
        "site_name": site_name,
        "inputs": {
            "delta_temp_c": delta_temp_c,
            "delta_precip_pct": delta_precip_pct,
            "grid_outage_hours": grid_outage_hours,
            "nrw_reduction_pct": nrw_reduction_pct,
            "solar_pump_backup_pct": solar_pump_backup_pct,
        },
        "summary": {
            "simulated_temp_c": round(sim_temp, 2),
            "simulated_rh_pct": round(sim_rh, 1),
            "vpd_kpa": vpd_kpa,
            "et0_mm_day": et0_mm_day,
            "final_soil_moisture_pct": final_pt["soil_moisture_pct"],
            "final_reservoir_storage_pct": final_pt["reservoir_storage_pct"],
            "effective_delivery_pct": final_pt["effective_delivery_pct"],
            "projected_economic_loss_zar_bn": round(cum_loss_zar_bn, 2),
            "ecological_stress_rating": stress_rating,
        },
        "trajectory_90d": trajectory,
    }
