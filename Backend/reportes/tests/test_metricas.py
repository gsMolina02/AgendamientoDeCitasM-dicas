"""Pruebas unitarias puras del microservicio de Reportes (MS4 - Python/FastAPI)."""

from __future__ import annotations

from datetime import date, datetime, timedelta, timezone

import pytest

from app.metricas import construir_reporte, generar_csv, generar_pdf, resolver_rango

TZ_EC = timezone(timedelta(hours=-5))


def test_resolver_rango_por_defecto_y_explicito() -> None:
    hoy = date(2026, 12, 16)
    desde, hasta = resolver_rango(None, None, 7, hoy)
    assert desde == date(2026, 12, 10)
    assert hasta == hoy

    desde2, hasta2 = resolver_rango("2026-12-01", "2026-12-16", None, hoy)
    assert desde2 == date(2026, 12, 1)
    assert hasta2 == date(2026, 12, 16)


def test_resolver_rango_rechaza_fechas_invalidas() -> None:
    hoy = date(2026, 12, 16)
    with pytest.raises(ValueError):
        resolver_rango("2026-12-20", "2026-12-10", None, hoy)
    with pytest.raises(ValueError):
        resolver_rango("2025-01-01", "2026-12-16", None, hoy)
    with pytest.raises(ValueError):
        resolver_rango("no-es-fecha", "2026-12-16", None, hoy)


def test_construir_reporte_calcula_kpis_y_porcentajes() -> None:
    hoy = date(2026, 12, 16)
    citas = [
        {
            "id": 1,
            "pacienteId": 10,
            "medicoId": 2,
            "pacienteNombre": "Daniela Tituaña",
            "medicoNombre": "Dra. Andrea Salazar",
            "inicio": datetime(2026, 12, 15, 9, 0, tzinfo=TZ_EC),
            "fin": datetime(2026, 12, 15, 9, 30, tzinfo=TZ_EC),
            "modalidad": "presencial",
            "estado": "atendida",
            "motivo": "Control general",
        },
        {
            "id": 2,
            "pacienteId": 11,
            "medicoId": 2,
            "pacienteNombre": "Carlos Vera",
            "medicoNombre": "Dra. Andrea Salazar",
            "inicio": datetime(2026, 12, 15, 10, 0, tzinfo=TZ_EC),
            "fin": datetime(2026, 12, 15, 10, 30, tzinfo=TZ_EC),
            "modalidad": "virtual",
            "estado": "inasistencia",
            "motivo": "Dolor de cabeza",
        },
        {
            "id": 3,
            "pacienteId": 12,
            "medicoId": 2,
            "pacienteNombre": "María López",
            "medicoNombre": "Dra. Andrea Salazar",
            "inicio": datetime(2026, 12, 16, 11, 0, tzinfo=TZ_EC),
            "fin": datetime(2026, 12, 16, 11, 30, tzinfo=TZ_EC),
            "modalidad": "presencial",
            "estado": "cancelada",
            "motivo": "Chequeo",
        },
        {
            "id": 4,
            "pacienteId": 10,
            "medicoId": 2,
            "pacienteNombre": "Daniela Tituaña",
            "medicoNombre": "Dra. Andrea Salazar",
            "inicio": datetime(2026, 12, 16, 15, 0, tzinfo=TZ_EC),
            "fin": datetime(2026, 12, 16, 15, 30, tzinfo=TZ_EC),
            "modalidad": "virtual",
            "estado": "agendada",
            "motivo": "Seguimiento",
        },
    ]

    reporte = construir_reporte(
        citas,
        desde=date(2026, 12, 15),
        hasta=date(2026, 12, 16),
        hoy=hoy,
        tz=TZ_EC,
        alcance="global",
        resumen_usuarios={"pacientesActivos": 3, "medicosActivos": 1, "solicitudesPendientes": 0},
    )

    assert reporte["resumen"]["total"] == 4
    assert reporte["resumen"]["atendidas"] == 1
    assert reporte["resumen"]["inasistencias"] == 1
    assert reporte["resumen"]["canceladas"] == 1
    assert reporte["resumen"]["agendadas"] == 1
    assert reporte["resumen"]["citasHoy"] == 1
    assert reporte["resumen"]["tasaAsistencia"] == 50
    assert reporte["modalidad"]["porcentajePresencial"] == 50
    assert reporte["modalidad"]["porcentajeVirtual"] == 50
    assert len(reporte["serieDiaria"]) == 2
    assert len(reporte["proximasHoy"]) == 1


def test_exportar_csv_y_pdf_validos() -> None:
    hoy = date(2026, 12, 16)
    reporte = construir_reporte(
        [
            {
                "id": 7,
                "pacienteId": 10,
                "medicoId": 2,
                "pacienteNombre": "Paciente Demo",
                "medicoNombre": "Dra. Andrea Salazar",
                "inicio": datetime(2026, 12, 16, 9, 0, tzinfo=TZ_EC),
                "fin": datetime(2026, 12, 16, 9, 30, tzinfo=TZ_EC),
                "modalidad": "presencial",
                "estado": "atendida",
                "motivo": "Consulta general",
            }
        ],
        desde=hoy,
        hasta=hoy,
        hoy=hoy,
        tz=TZ_EC,
        alcance="medico",
    )

    csv_bytes = generar_csv(reporte)
    texto_csv = csv_bytes.decode("utf-8-sig")
    assert "MedGeneral - Reporte de Citas Médicas" in texto_csv
    assert "Paciente Demo" in texto_csv

    pdf_bytes = generar_pdf(reporte, titulo_extra="Médico: Dra. Andrea Salazar")
    assert pdf_bytes.startswith(b"%PDF-")
    assert len(pdf_bytes) > 800
