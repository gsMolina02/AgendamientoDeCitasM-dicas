"""Autenticación JWT y verificación de cuenta activa contra MS1 Usuarios."""

from __future__ import annotations

from typing import Any

import httpx
import jwt
from fastapi import Header, HTTPException

from app.config import get_jwt_secret, get_servicio_token, get_usuarios_url


async def obtener_usuario_actual(authorization: str | None = Header(default=None)) -> dict[str, Any]:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Sesión requerida")

    token = authorization[7:].strip()
    secret = get_jwt_secret()
    if not secret:
        raise HTTPException(status_code=500, detail="JWT_SECRET no está configurado")

    try:
        # MS1 (Node/jsonwebtoken) firma `sub` como entero; PyJWT >= 2.10 exige verify_sub=False para sub numérico.
        payload = jwt.decode(token, secret, algorithms=["HS256"], options={"verify_sub": False})
        usuario_id = int(payload["sub"])
    except Exception as exc:
        raise HTTPException(status_code=401, detail="Sesión inválida o expirada") from exc

    try:
        async with httpx.AsyncClient(timeout=8.0) as client:
            res = await client.get(
                f"{get_usuarios_url()}/internal/usuarios/{usuario_id}",
                headers={"x-servicio-token": get_servicio_token()},
            )
    except httpx.HTTPError as exc:
        raise HTTPException(status_code=503, detail="El servicio de usuarios no está disponible") from exc

    if res.status_code == 404:
        raise HTTPException(status_code=401, detail="Sesión inválida o expirada")
    if res.status_code >= 400:
        raise HTTPException(status_code=503, detail="No se pudo validar la sesión")

    usuario = res.json()
    if usuario.get("estado") != "activa":
        raise HTTPException(status_code=401, detail="Cuenta inactiva o pendiente")

    if usuario.get("rol") not in ("admin", "medico"):
        raise HTTPException(status_code=403, detail="No tiene permisos para consultar reportes")

    return usuario
