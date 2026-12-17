"""Microservicio de Reportes y Analítica (MS4 - Python + FastAPI, RF-007)."""

from __future__ import annotations

from typing import Any

from fastapi import Depends, FastAPI, HTTPException, Query, Request
from fastapi.responses import JSONResponse, Response

from app.auth import obtener_usuario_actual
from app.db import verificar_salud_db
from app.metricas import generar_csv, generar_pdf
from app.servicio import generar_datos_reporte

app = FastAPI(title="CitasMed - MS4 Reportes", version="0.1.0")


@app.exception_handler(HTTPException)
async def manejar_http_error(_request: Request, exc: HTTPException) -> JSONResponse:
    return JSONResponse(status_code=exc.status_code, content={"error": str(exc.detail)})


@app.exception_handler(ValueError)
async def manejar_value_error(_request: Request, exc: ValueError) -> JSONResponse:
    return JSONResponse(status_code=400, content={"error": str(exc)})


@app.get("/health")
def health() -> JSONResponse:
    try:
        verificar_salud_db()
        return JSONResponse({"servicio": "reportes", "estado": "ok", "lenguaje": "python"})
    except Exception:
        return JSONResponse(status_code=503, content={"servicio": "reportes", "estado": "error"})


@app.get("/api/reportes/resumen")
async def obtener_resumen(
    desde: str | None = Query(default=None),
    hasta: str | None = Query(default=None),
    dias: int | None = Query(default=None),
    medicoId: int | None = Query(default=None),
    usuario: dict[str, Any] = Depends(obtener_usuario_actual),
) -> dict[str, Any]:
    return await generar_datos_reporte(
        usuario,
        desde_str=desde,
        hasta_str=hasta,
        dias=dias,
        medico_id_filtro=medicoId,
    )


@app.get("/api/reportes/exportar")
async def exportar_reporte(
    formato: str = Query(default="pdf"),
    desde: str | None = Query(default=None),
    hasta: str | None = Query(default=None),
    dias: int | None = Query(default=None),
    medicoId: int | None = Query(default=None),
    usuario: dict[str, Any] = Depends(obtener_usuario_actual),
) -> Response:
    fmt = formato.strip().lower()
    if fmt not in ("csv", "pdf"):
        raise HTTPException(status_code=400, detail="Formato inválido. Use 'csv' o 'pdf'.")

    reporte = await generar_datos_reporte(
        usuario,
        desde_str=desde,
        hasta_str=hasta,
        dias=dias,
        medico_id_filtro=medicoId,
    )
    rango = reporte["rango"]
    nombre_base = f"reporte-citas-{rango['desde']}-a-{rango['hasta']}"

    if fmt == "csv":
        contenido = generar_csv(reporte)
        return Response(
            content=contenido,
            media_type="text/csv; charset=utf-8",
            headers={"Content-Disposition": f'attachment; filename="{nombre_base}.csv"'},
        )

    etiqueta = f"Médico: {usuario.get('nombres', '')}" if reporte["alcance"] == "medico" else "Alcance global"
    pdf_bytes = generar_pdf(reporte, titulo_extra=etiqueta)
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{nombre_base}.pdf"'},
    )
