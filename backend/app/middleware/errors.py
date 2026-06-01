"""Global exception handling middleware to catch unhandled errors and return clean JSON payloads."""
import logging
from fastapi import Request
from fastapi.responses import JSONResponse
from starlette.middleware.base import BaseHTTPMiddleware

logger = logging.getLogger("autoapply.middleware.errors")

class GlobalExceptionMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        try:
            return await call_next(request)
        except Exception as exc:
            logger.exception(f"Unhandled exception occurring during request {request.method} {request.url.path}: {str(exc)}")
            
            # Clean structure returned to client
            return JSONResponse(
                status_code=500,
                content={
                    "detail": "Internal server error occurred.",
                    "error": exc.__class__.__name__,
                    "message": str(exc) if hasattr(exc, "message") else "An unexpected error occurred. Please contact administrator."
                }
            )
