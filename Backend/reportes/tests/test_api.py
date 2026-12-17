"""Pruebas de endpoints HTTP de MS4 Reportes (FastAPI + autenticación JWT + exportación)."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone
from typing import Any

import httpx
import jwt
from fastapi.testclient import TestClient

import app.main as main_mod
import app.servicio as servicio_mod

SECRET = "clave-pruebas-ms4-reportes-2026"
TZ_EC = timezone(timedelta(hours=-5))


class _FakeResponse:
    def __init__(self, status_code: int, payload: Any) -> None:
        self.status_code = status_code
        self._payload = payload

    @property
    def is_success(self) -> bool:
        return 200 <= self.status_code < 300

    def json(self) -> Any:
        return self._payload


def _firmar_token_node(usuario_id: int, rol: str) -> str:
    """Simula el JWT emitido por MS1 (Node jsonwebtoken) con `sub` entero."""
    return jwt.encode({"sub": usuario_id, "rol": rol}, SECRET, algorithm="HS256")


def test_health_ok(monkeypatch: Any) -> None:
    monkeypatch.setattr(main_mod, "verificar_salud_db", lambda: True)
    client = TestClient(main_mod.app)
    res = client.get("/health")
    assert res.status_code == 200
    assert res.json() == {"servicio": "reportes", "estado": "ok", "lenguaje": "python"}


def test_resumen_requiere_token_y_rol_permitido(monkeypatch: Any) -> None:
    monkeypatch.setenv("JWT_SECRET", SECRET)
    monkeypatch.setenv("SERVICIO_TOKEN", "svc-test")

    class _FakeClient:
        async def __aenter__(self) -> _FakeClient:
            return self

        async def __aexit__(self, *_args: Any) -> None:
            return None

        async def get(self, url: str, **_kwargs: Any) -> _FakeResponse:
            if url.endswith("/internal/usuarios/10"):
                return _FakeResponse(200, {"id": 10, "nombres": "Paciente", "rol": "paciente", "estado": "activa"})
            return _FakeResponse(404, {"error": "No encontrado"})

    monkeypatch.setattr(httpx, "AsyncClient", lambda **_kw: _FakeClient())
    client = TestClient(main_mod.app)

    assert client.get("/api/reportes/resumen").status_code == 401

    token_paciente = _firmar_token_node(10, "paciente")
    res = client.get("/api/reportes/resumen", headers={"Authorization": f"Bearer {token_paciente}"})
    assert res.status_code == 403


def test_resumen_y_exportacion_pdf_csv_con_jwt_numerico(monkeypatch: Any) -> None:
    monkeypatch.setenv("JWT_SECRET", SECRET)
    monkeypatch.setenv("SERVICIO_TOKEN", "svc-test")

    class _FakeClient:
        async def __aenter__(self) -> _FakeClient:
            return self

        async def __aexit__(self, *_args: Any) -> None:
            return None

        async def get(self, url: str, **_kwargs: Any) -> _FakeResponse:
            if url.endswith("/internal/usuarios/1"):
                return _FakeResponse(200, {"id": 1, "nombres": "Administrador", "rol": "admin", "estado": "activa"})
            if url.endswith("/internal/usuarios/resumen"):
                return _FakeResponse(200, {"pacientesActivos": 5, "medicosActivos": 2, "solicitudesPendientes": 1})
            return _FakeResponse(
                200,
                [
                    {"id": 2, "nombres": "Dra. Andrea Salazar"},
                    {"id": 4, "nombres": "Daniela Tituaña"},
                ],
            )

    monkeypatch.setattr(httpx, "AsyncClient", lambda **_kw: _FakeClient())
    monkeypatch.setattr(
        servicio_mod,
        "_consultar_citas",
        lambda *_args, **_kwargs: [
            {
                "id": 99,
                "pacienteId": 4,
                "medicoId": 2,
                "inicio": datetime(2026, 12, 16, 9, 0, tzinfo=TZ_EC),
                "fin": datetime(2026, 12, 16, 9, 30, tzinfo=TZ_EC),
                "motivo": "Control anual",
                "modalidad": "presencial",
                "estado": "atendida",
            }
        ],
    )

    client = TestClient(main_mod.app)
    headers = {"Authorization": f"Bearer {_firmar_token_node(1, 'admin')}"}

    r_json = client.get("/api/reportes/resumen?desde=2026-12-01&hasta=2026-12-16", headers=headers)
    assert r_json.status_code == 200
    datos = r_json.json()
    assert datos["alcance"] == "global"
    assert datos["resumen"]["atendidas"] == 1
    assert datos["usuarios"]["pacientesActivos"] == 5

    r_pdf = client.get("/api/reportes/exportar?formato=pdf&desde=2026-12-01&hasta=2026-12-16", headers=headers)
    assert r_pdf.status_code == 200
    assert r_pdf.headers["content-type"] == "application/pdf"
    assert r_pdf.content.startswith(b"%PDF-")

    r_csv = client.get("/api/reportes/exportar?formato=csv&desde=2026-12-01&hasta=2026-12-16", headers=headers)
    assert r_csv.status_code == 200
    assert "Daniela Tituaña" in r_csv.content.decode("utf-8-sig")

    r_bad = client.get("/api/reportes/exportar?formato=xml", headers=headers)
    assert r_bad.status_code == 400
