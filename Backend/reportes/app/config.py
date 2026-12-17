"""Configuración del microservicio de Reportes (MS4 - Python/FastAPI)."""

from __future__ import annotations

import os
from datetime import timedelta, timezone
from pathlib import Path

from dotenv import load_dotenv

# Carga Backend/.env en desarrollo local (Docker Compose inyecta las variables directamente).
_ENV_PATH = Path(__file__).resolve().parents[2] / ".env"
if _ENV_PATH.exists():
    load_dotenv(_ENV_PATH)


def _parse_tz_offset(raw: str) -> timezone:
    texto = (raw or "-05:00").strip()
    signo = -1 if texto.startswith("-") else 1
    partes = texto.lstrip("+-").split(":")
    horas = int(partes[0]) if partes and partes[0].isdigit() else 5
    minutos = int(partes[1]) if len(partes) > 1 and partes[1].isdigit() else 0
    return timezone(timedelta(minutes=signo * (horas * 60 + minutos)))


def get_database_url() -> str:
    return os.getenv("DATABASE_URL", "")


def get_db_ssl() -> bool:
    raw = os.getenv("DB_SSL", "").strip().lower()
    if raw == "false":
        return False
    if raw == "true":
        return True
    url = get_database_url()
    return "127.0.0.1" not in url and "localhost" not in url


def get_jwt_secret() -> str:
    return os.getenv("JWT_SECRET", "")


def get_servicio_token() -> str:
    return os.getenv("SERVICIO_TOKEN", "")


def get_usuarios_url() -> str:
    return os.getenv("USUARIOS_URL", "http://localhost:4001").rstrip("/")


def get_tz() -> timezone:
    return _parse_tz_offset(os.getenv("TZ_OFFSET", "-05:00"))


def get_port() -> int:
    return int(os.getenv("PUERTO_REPORTES", "4004"))
