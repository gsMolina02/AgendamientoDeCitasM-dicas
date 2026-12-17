"""Consultas de solo lectura sobre citas y enriquecimiento de nombres vía MS1 Usuarios."""

from __future__ import annotations

from datetime import date, datetime, time, timedelta
from typing import Any

import httpx

from app.config import get_servicio_token, get_tz, get_usuarios_url
from app.db import obtener_conexion
from app.metricas import construir_reporte, resolver_rango


async def _obtener_nombres_usuarios(ids: set[int]) -> dict[int, str]:
    if not ids:
        return {}
    try:
        async with httpx.AsyncClient(timeout=8.0) as client:
            res = await client.get(
                f"{get_usuarios_url()}/internal/usuarios",
                params={"ids": ",".join(str(i) for i in sorted(ids))},
                headers={"x-servicio-token": get_servicio_token()},
            )
        if res.is_success:
            return {int(u["id"]): str(u.get("nombres") or "") for u in res.json()}
    except httpx.HTTPError:
        pass
    return {}


async def _obtener_resumen_usuarios() -> dict[str, int]:
    try:
        async with httpx.AsyncClient(timeout=8.0) as client:
            res = await client.get(
                f"{get_usuarios_url()}/internal/usuarios/resumen",
                headers={"x-servicio-token": get_servicio_token()},
            )
        if res.is_success:
            datos = res.json()
            return {
                "pacientesActivos": int(datos.get("pacientesActivos", 0)),
                "medicosActivos": int(datos.get("medicosActivos", 0)),
                "solicitudesPendientes": int(datos.get("solicitudesPendientes", 0)),
            }
    except httpx.HTTPError:
        pass
    return {"pacientesActivos": 0, "medicosActivos": 0, "solicitudesPendientes": 0}


def _consultar_citas(
    inicio_desde: datetime,
    fin_hasta: datetime,
    medico_id: int | None = None,
) -> list[dict[str, Any]]:
    sql = """
        SELECT
            cita_id AS id,
            paciente_id AS "pacienteId",
            medico_id AS "medicoId",
            fecha_hora_inicio AS inicio,
            fecha_hora_fin AS fin,
            motivo_consulta AS motivo,
            modalidad,
            estado
        FROM citas.cita
        WHERE fecha_hora_inicio >= %s AND fecha_hora_inicio < %s
    """
    params: list[Any] = [inicio_desde, fin_hasta]
    if medico_id is not None:
        sql += " AND medico_id = %s"
        params.append(medico_id)
    sql += " ORDER BY fecha_hora_inicio DESC"

    with obtener_conexion() as conn:
        with conn.cursor() as cur:
            cur.execute(sql, params)
            return list(cur.fetchall())


async def generar_datos_reporte(
    usuario: dict[str, Any],
    *,
    desde_str: str | None = None,
    hasta_str: str | None = None,
    dias: int | None = None,
    medico_id_filtro: int | None = None,
) -> dict[str, Any]:
    tz = get_tz()
    hoy: date = datetime.now(tz).date()
    desde, hasta = resolver_rango(desde_str, hasta_str, dias, hoy)

    inicio_desde = datetime.combine(desde, time.min, tzinfo=tz)
    fin_hasta = datetime.combine(hasta + timedelta(days=1), time.min, tzinfo=tz)

    es_medico = usuario.get("rol") == "medico"
    medico_id = int(usuario["id"]) if es_medico else medico_id_filtro
    alcance = "medico" if es_medico else "global"

    citas = _consultar_citas(inicio_desde, fin_hasta, medico_id=medico_id)

    ids_usuarios: set[int] = set()
    for c in citas:
        if c.get("pacienteId"):
            ids_usuarios.add(int(c["pacienteId"]))
        if c.get("medicoId"):
            ids_usuarios.add(int(c["medicoId"]))

    nombres = await _obtener_nombres_usuarios(ids_usuarios)
    resumen_usuarios = None if es_medico else await _obtener_resumen_usuarios()

    for c in citas:
        c["pacienteNombre"] = nombres.get(int(c["pacienteId"]), "") if c.get("pacienteId") else ""
        c["medicoNombre"] = nombres.get(int(c["medicoId"]), "") if c.get("medicoId") else ""

    return construir_reporte(
        citas,
        desde=desde,
        hasta=hasta,
        hoy=hoy,
        tz=tz,
        alcance=alcance,
        resumen_usuarios=resumen_usuarios,
    )
