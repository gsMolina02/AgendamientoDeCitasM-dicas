"""Conexión de solo lectura a PostgreSQL para el microservicio de Reportes (MS4)."""

from __future__ import annotations

from contextlib import contextmanager
from typing import Iterator

import psycopg
from psycopg.rows import dict_row

from app.config import get_database_url, get_db_ssl


@contextmanager
def obtener_conexion() -> Iterator[psycopg.Connection]:
    url = get_database_url()
    if not url:
        raise RuntimeError("DATABASE_URL no está configurada")
    sslmode = "require" if get_db_ssl() else "disable"
    conn = psycopg.connect(
        url,
        sslmode=sslmode,
        row_factory=dict_row,
        prepare_threshold=None,
        connect_timeout=10,
    )
    try:
        yield conn
    finally:
        conn.close()


def verificar_salud_db() -> bool:
    with obtener_conexion() as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT 1")
            cur.fetchone()
    return True
