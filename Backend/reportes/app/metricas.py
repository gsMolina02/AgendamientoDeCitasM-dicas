"""Lógica pura de agregación de métricas, exportación CSV y generación de PDF (RF-007)."""

from __future__ import annotations

import csv
import io
from datetime import date, datetime, timedelta, timezone
from typing import Any

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import cm
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

ESTADOS_VALIDOS = ("agendada", "atendida", "inasistencia", "cancelada")
ETIQUETAS_ESTADO = {
    "agendada": "Agendada",
    "atendida": "Atendida",
    "inasistencia": "Inasistencia",
    "cancelada": "Cancelada",
}
ETIQUETAS_MODALIDAD = {
    "presencial": "Presencial",
    "virtual": "Virtual",
}


def resolver_rango(
    desde_str: str | None,
    hasta_str: str | None,
    dias: int | None,
    hoy: date,
) -> tuple[date, date]:
    """Valida y normaliza el rango de fechas solicitado para el reporte."""
    if desde_str or hasta_str:
        try:
            hasta = date.fromisoformat(hasta_str) if hasta_str else hoy
            desde = date.fromisoformat(desde_str) if desde_str else (hasta - timedelta(days=29))
        except ValueError as exc:
            raise ValueError("Las fechas deben tener el formato YYYY-MM-DD") from exc
    else:
        cantidad = dias if dias in (7, 30, 90) else 30
        hasta = hoy
        desde = hoy - timedelta(days=cantidad - 1)

    if desde > hasta:
        raise ValueError("La fecha 'desde' no puede ser mayor que la fecha 'hasta'")
    if (hasta - desde).days > 365:
        raise ValueError("El rango máximo de consulta es de 365 días")

    return desde, hasta


def porcentaje(parte: int, total: int) -> int:
    if total <= 0:
        return 0
    return round((parte / total) * 100)


def _a_local(valor: datetime, tz: timezone) -> datetime:
    if valor.tzinfo is None:
        valor = valor.replace(tzinfo=timezone.utc)
    return valor.astimezone(tz)


def construir_reporte(
    citas: list[dict[str, Any]],
    *,
    desde: date,
    hasta: date,
    hoy: date,
    tz: timezone,
    alcance: str,
    resumen_usuarios: dict[str, int] | None = None,
) -> dict[str, Any]:
    """Calcula KPIs, serie diaria, desglose por modalidad y listados de citas."""
    totales = {e: 0 for e in ESTADOS_VALIDOS}
    modalidades = {"presencial": 0, "virtual": 0}

    dias_rango = (hasta - desde).days + 1
    serie_mapa: dict[str, dict[str, Any]] = {}
    for offset in range(dias_rango):
        f = (desde + timedelta(days=offset)).isoformat()
        serie_mapa[f] = {
            "fecha": f,
            "agendadas": 0,
            "atendidas": 0,
            "inasistencias": 0,
            "canceladas": 0,
        }

    citas_hoy = 0
    proximas_hoy: list[dict[str, Any]] = []
    detalle: list[dict[str, Any]] = []

    for c in citas:
        estado = c.get("estado", "agendada")
        modalidad = c.get("modalidad", "presencial")
        inicio_local = _a_local(c["inicio"], tz)
        fin_local = _a_local(c["fin"], tz) if c.get("fin") else inicio_local
        fecha_iso = inicio_local.date().isoformat()
        hora = inicio_local.strftime("%H:%M")
        hora_fin = fin_local.strftime("%H:%M")

        if estado in totales:
            totales[estado] += 1
        if modalidad in modalidades:
            modalidades[modalidad] += 1

        if fecha_iso in serie_mapa:
            punto = serie_mapa[fecha_iso]
            if estado == "cancelada":
                punto["canceladas"] += 1
            else:
                punto["agendadas"] += 1
            if estado == "atendida":
                punto["atendidas"] += 1
            elif estado == "inasistencia":
                punto["inasistencias"] += 1

        fila = {
            "id": c["id"],
            "fecha": fecha_iso,
            "hora": hora,
            "horaFin": hora_fin,
            "paciente": c.get("pacienteNombre") or f"Paciente #{c.get('pacienteId', '')}",
            "medico": c.get("medicoNombre") or f"Médico #{c.get('medicoId', '')}",
            "modalidad": modalidad,
            "estado": estado,
            "motivo": c.get("motivo") or "",
        }
        detalle.append(fila)

        if inicio_local.date() == hoy and estado != "cancelada":
            citas_hoy += 1
            if estado == "agendada":
                proximas_hoy.append(fila)

    total = sum(totales.values())
    cerradas = totales["atendida"] + totales["inasistencia"] + totales["cancelada"]
    asistibles = totales["atendida"] + totales["inasistencia"]
    total_modalidad = modalidades["presencial"] + modalidades["virtual"]

    proximas_hoy.sort(key=lambda item: item["hora"])
    detalle.sort(key=lambda item: (item["fecha"], item["hora"]), reverse=True)

    return {
        "alcance": alcance,
        "rango": {
            "desde": desde.isoformat(),
            "hasta": hasta.isoformat(),
            "dias": dias_rango,
        },
        "resumen": {
            "total": total,
            "agendadas": totales["agendada"],
            "atendidas": totales["atendida"],
            "inasistencias": totales["inasistencia"],
            "canceladas": totales["cancelada"],
            "citasHoy": citas_hoy,
            "porcentajeAtendidas": porcentaje(totales["atendida"], cerradas),
            "porcentajeInasistencias": porcentaje(totales["inasistencia"], cerradas),
            "porcentajeCanceladas": porcentaje(totales["cancelada"], cerradas),
            "tasaAsistencia": porcentaje(totales["atendida"], asistibles),
        },
        "modalidad": {
            "presencial": modalidades["presencial"],
            "virtual": modalidades["virtual"],
            "porcentajePresencial": porcentaje(modalidades["presencial"], total_modalidad),
            "porcentajeVirtual": porcentaje(modalidades["virtual"], total_modalidad),
        },
        "usuarios": resumen_usuarios or {"pacientesActivos": 0, "medicosActivos": 0, "solicitudesPendientes": 0},
        "serieDiaria": list(serie_mapa.values()),
        "proximasHoy": proximas_hoy[:12],
        "detalle": detalle,
    }


def generar_csv(reporte: dict[str, Any]) -> bytes:
    """Genera un archivo CSV (UTF-8 con BOM para Excel) con resumen y detalle de citas."""
    salida = io.StringIO()
    writer = csv.writer(salida)
    rango = reporte["rango"]
    resumen = reporte["resumen"]

    writer.writerow(["MedGeneral - Reporte de Citas Médicas"])
    writer.writerow(["Periodo", f"{rango['desde']} a {rango['hasta']}"])
    writer.writerow(["Total citas", resumen["total"]])
    writer.writerow(["Agendadas", resumen["agendadas"]])
    writer.writerow(["Atendidas", f"{resumen['atendidas']} ({resumen['porcentajeAtendidas']}%)"])
    writer.writerow(["Inasistencias", f"{resumen['inasistencias']} ({resumen['porcentajeInasistencias']}%)"])
    writer.writerow(["Canceladas", f"{resumen['canceladas']} ({resumen['porcentajeCanceladas']}%)"])
    writer.writerow(["Tasa de asistencia", f"{resumen['tasaAsistencia']}%"])
    writer.writerow([])
    writer.writerow(["ID", "Fecha", "Hora", "Paciente", "Médico", "Modalidad", "Estado", "Motivo"])

    for fila in reporte["detalle"]:
        writer.writerow(
            [
                fila["id"],
                fila["fecha"],
                f"{fila['hora']} - {fila['horaFin']}",
                fila["paciente"],
                fila["medico"],
                ETIQUETAS_MODALIDAD.get(fila["modalidad"], fila["modalidad"]),
                ETIQUETAS_ESTADO.get(fila["estado"], fila["estado"]),
                fila["motivo"],
            ]
        )

    return ("\ufeff" + salida.getvalue()).encode("utf-8")


def generar_pdf(reporte: dict[str, Any], titulo_extra: str = "") -> bytes:
    """Genera un reporte PDF profesional con indicadores KPI y detalle de citas."""
    buffer = io.BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        leftMargin=1.6 * cm,
        rightMargin=1.6 * cm,
        topMargin=1.6 * cm,
        bottomMargin=1.6 * cm,
        title="MedGeneral - Reporte de Citas",
    )

    estilos = getSampleStyleSheet()
    estilo_titulo = ParagraphStyle(
        "MedTitulo",
        parent=estilos["Heading1"],
        fontSize=16,
        textColor=colors.HexColor("#0F172A"),
        spaceAfter=4,
    )
    estilo_sub = ParagraphStyle(
        "MedSub",
        parent=estilos["Normal"],
        fontSize=9,
        textColor=colors.HexColor("#475569"),
        spaceAfter=12,
    )
    estilo_seccion = ParagraphStyle(
        "MedSeccion",
        parent=estilos["Heading2"],
        fontSize=11,
        textColor=colors.HexColor("#0F766E"),
        spaceBefore=10,
        spaceAfter=6,
    )

    rango = reporte["rango"]
    resumen = reporte["resumen"]
    modalidad = reporte["modalidad"]

    elementos: list[Any] = [
        Paragraph("MedGeneral — Reporte Estadístico de Citas", estilo_titulo),
        Paragraph(
            f"Período: <b>{rango['desde']}</b> al <b>{rango['hasta']}</b>"
            + (f" · {titulo_extra}" if titulo_extra else ""),
            estilo_sub,
        ),
        Paragraph("Resumen de indicadores", estilo_seccion),
    ]

    tabla_kpi = Table(
        [
            ["Indicador", "Cantidad", "Porcentaje / Detalle"],
            ["Total de citas en el período", str(resumen["total"]), f"{rango['dias']} días"],
            ["Agendadas (activas)", str(resumen["agendadas"]), "Pendientes de atención"],
            ["Atendidas", str(resumen["atendidas"]), f"{resumen['porcentajeAtendidas']}% de cerradas"],
            ["Inasistencias", str(resumen["inasistencias"]), f"{resumen['porcentajeInasistencias']}% de cerradas"],
            ["Canceladas", str(resumen["canceladas"]), f"{resumen['porcentajeCanceladas']}% de cerradas"],
            ["Tasa de asistencia efectiva", f"{resumen['tasaAsistencia']}%", "Atendidas / (Atendidas + Inasistencias)"],
            [
                "Modalidad (Presencial / Virtual)",
                f"{modalidad['presencial']} / {modalidad['virtual']}",
                f"{modalidad['porcentajePresencial']}% / {modalidad['porcentajeVirtual']}%",
            ],
        ],
        colWidths=[7.5 * cm, 3.5 * cm, 6.5 * cm],
    )
    tabla_kpi.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#0F172A")),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, -1), 8.5),
                ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#F8FAFC")]),
                ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#CBD5E1")),
                ("PADDING", (0, 0), (-1, -1), 6),
            ]
        )
    )
    elementos.append(tabla_kpi)
    elementos.append(Spacer(1, 0.4 * cm))
    elementos.append(Paragraph(f"Detalle de citas ({len(reporte['detalle'])})", estilo_seccion))

    filas_detalle = [["Fecha", "Hora", "Paciente", "Médico", "Modalidad", "Estado"]]
    for fila in reporte["detalle"][:150]:
        filas_detalle.append(
            [
                fila["fecha"],
                fila["hora"],
                fila["paciente"][:28],
                fila["medico"][:28],
                ETIQUETAS_MODALIDAD.get(fila["modalidad"], fila["modalidad"]),
                ETIQUETAS_ESTADO.get(fila["estado"], fila["estado"]),
            ]
        )

    if len(filas_detalle) == 1:
        elementos.append(Paragraph("No se registraron citas en el período seleccionado.", estilo_sub))
    else:
        tabla_detalle = Table(
            filas_detalle,
            colWidths=[2.3 * cm, 1.6 * cm, 4.4 * cm, 4.4 * cm, 2.3 * cm, 2.5 * cm],
            repeatRows=1,
        )
        tabla_detalle.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#0D9488")),
                    ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                    ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                    ("FONTSIZE", (0, 0), (-1, -1), 7.8),
                    ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#F8FAFC")]),
                    ("GRID", (0, 0), (-1, -1), 0.3, colors.HexColor("#E2E8F0")),
                    ("PADDING", (0, 0), (-1, -1), 5),
                ]
            )
        )
        elementos.append(tabla_detalle)

    doc.build(elementos)
    return buffer.getvalue()
