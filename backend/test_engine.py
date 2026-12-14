import asyncio
from pathlib import Path

import httpx
import pytest
from fastapi.testclient import TestClient

import main as api
from scientific_engine import (
    compute_et0_fao56,
    compute_vpd_tetens,
    run_mechanistic_simulation,
)


@pytest.fixture
def api_client(monkeypatch):
    async def no_weather(*args, **kwargs):
        return None

    async def gbif_data(*args, **kwargs):
        return {
            "count": 1000,
            "breakdown": {
                "Animalia": 450,
                "Plantae": 400,
                "Fungi": 100,
                "Archaea/Bacteria": 50,
            },
        }

    async def no_debt(*args, **kwargs):
        return None

    monkeypatch.setattr(api, "_fetch_open_meteo_daily", no_weather)
    monkeypatch.setattr(api, "_fetch_gbif_facets", gbif_data)
    monkeypatch.setattr(api, "_fetch_world_bank_debt", no_debt)
    api.APP_STATE["global_site_cache"].clear()
    with TestClient(api.app) as client:
        yield client
    api.APP_STATE["global_site_cache"].clear()


def simulation(**overrides):
    params = {
        "site_name": "Test Site",
        "normal_temp_c": 18.0,
        "normal_precip_mm": 700.0,
        "baseline_dam_storage_pct": 75.0,
        "nrw_pct": 45.0,
        "pumping_grid_dependency_pct": 90.0,
        "gdp_zar_bn": 500.0,
        "elevation_m": 1000.0,
        "spei_12": -0.5,
        "delta_temp_c": 1.0,
        "delta_precip_pct": 0.0,
        "grid_outage_hours": 8.0,
    }
    return run_mechanistic_simulation(**(params | overrides))


def test_baseline_data_stays_under_15_kb():
    baseline_path = Path(__file__).with_name("baseline_data.py")
    assert baseline_path.stat().st_size < 15 * 1024


def test_tetens_vpd_and_fao56_et0_are_with_physical_bounds():
    vpd = compute_vpd_tetens(20.0, 55.0)
    et0 = compute_et0_fao56(20.0, 55.0, 2.2, 14.5, 1000.0)
    assert 0.05 <= vpd < 5.0
    assert 0.5 <= et0 < 15.0


def test_mitigation_interventions_improve_delivery():
    baseline = simulation()
    nrw_repaired = simulation(nrw_reduction_pct=20.0)
    solar_backed = simulation(solar_pump_backup_pct=100.0)

    baseline_delivery = baseline["summary"]["effective_delivery_pct"]
    assert nrw_repaired["summary"]["effective_delivery_pct"] > baseline_delivery
    assert solar_backed["summary"]["effective_delivery_pct"] > baseline_delivery
    assert len(nrw_repaired["trajectory_90d"]) == 90
    assert len(solar_backed["trajectory_90d"]) == 90


def test_offline_taxonomy_fallback_is_proportional():
    breakdown = api._estimate_gbif_taxonomic_breakdown(1000)
    assert sum(breakdown.values()) == 1000
    assert breakdown["Animalia"] > breakdown["Fungi"]


def test_gbif_request_returns_mapped_kingdom_facets():
    async def run():
        async def handler(request):
            params = request.url.params
            assert params["facet"] == "kingdomKey"
            assert params["facetLimit"] == "5"
            assert params["limit"] == "0"
            return httpx.Response(
                200,
                json={
                    "count": 100,
                    "facets": [
                        {
                            "field": "KINGDOM_KEY",
                            "counts": [
                                {"name": "1", "count": 40},
                                {"name": "6", "count": 35},
                                {"name": "5", "count": 15},
                                {"name": "2", "count": 10},
                            ],
                        }
                    ],
                },
            )

        async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as client:
            return await api._fetch_gbif_facets(client, -26.2, 28.0)

    result = asyncio.run(run())
    assert result == {
        "count": 100,
        "breakdown": {
            "Animalia": 40,
            "Plantae": 35,
            "Fungi": 15,
            "Archaea/Bacteria": 10,
        },
    }


def test_all_api_endpoints(api_client):
    client = api_client

    assert client.get("/api/health-and-sync").status_code == 200
    assert client.get("/api/health-and-sync?force_check=true").status_code == 200

    provinces = client.get("/api/provinces")
    assert provinces.status_code == 200
    assert provinces.json()["macro"]["gbif_taxonomic_breakdown"]["Plantae"] > 0
    assert provinces.json()["provinces"][0]["gbif_taxonomic_breakdown"]["Animalia"] > 0

    global_site = client.get(
        "/api/global-site",
        params={"lat": -1.29, "lon": 36.82, "name": "Nairobi"},
    )
    assert global_site.status_code == 200
    assert global_site.json()["gbif_taxonomic_breakdown"]["Fungi"] == 100

    simulation_response = client.post(
        "/api/simulate",
        json={
            "province_id": "gauteng",
            "delta_temp_c": 1.0,
            "delta_precip_pct": 0.0,
            "grid_outage_hours": 8.0,
            "nrw_reduction_pct": 10.0,
            "solar_pump_backup_pct": 50.0,
        },
    )
    assert simulation_response.status_code == 200
    assert simulation_response.json()["inputs"]["nrw_reduction_pct"] == 10.0
    assert simulation_response.json()["inputs"]["solar_pump_backup_pct"] == 50.0

    global_simulation = client.post(
        "/api/simulate",
        json={
            "province_id": None,
            "site_name": "Global Test Site",
            "normal_temp_c": 18.0,
            "normal_precip_mm": 700.0,
            "nrw_reduction_pct": 15.0,
            "solar_pump_backup_pct": 75.0,
        },
    )
    assert global_simulation.status_code == 200
    assert global_simulation.json()["inputs"]["nrw_reduction_pct"] == 15.0
    assert global_simulation.json()["inputs"]["solar_pump_backup_pct"] == 75.0

    assert client.get("/api/reference").status_code == 200


def test_api_rejects_out_of_range_mitigation_values(api_client):
    response = api_client.post(
        "/api/simulate",
        json={"province_id": "gauteng", "nrw_reduction_pct": 31.0},
    )
    assert response.status_code == 422
