import hmac
import os

from fastapi import Header
from fastapi.responses import JSONResponse


class UnauthorizedError(Exception):
    pass


def unauthorized_handler(request, exc):
    return JSONResponse(
        status_code=401,
        content={"code": "UNAUTHORIZED", "detail": "Token layanan tidak valid."},
    )


def verify_token(x_service_token: str = Header(default="")):
    """Tolak request bila token salah, atau AI_SERVICE_TOKEN belum diset."""
    expected = os.environ.get("AI_SERVICE_TOKEN", "")
    if not expected or not hmac.compare_digest(x_service_token.encode(), expected.encode()):
        raise UnauthorizedError()
