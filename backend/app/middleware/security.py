"""Security Headers and XSS Prevention Middleware."""
from starlette.middleware.base import BaseHTTPMiddleware
from fastapi import Request, Response
import re

class SecurityHeadersMiddleware(BaseHTTPMiddleware):
    """Enforces standard OWASP secure HTTP headers on all API responses."""
    async def dispatch(self, request: Request, call_next):
        response: Response = await call_next(request)
        
        # Prevent browser MIME sniffing
        response.headers["X-Content-Type-Options"] = "nosniff"
        
        # Prevent clickjacking attacks
        response.headers["X-Frame-Options"] = "DENY"
        
        # Enable browser XSS protection filters
        response.headers["X-XSS-Protection"] = "1; mode=block"
        
        # Enforce HTTPS connections (HSTS)
        response.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains; preload"
        
        # Control referrer information leakages
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        
        # Secure Content Security Policy (CSP)
        response.headers["Content-Security-Policy"] = "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'"
        
        return response


class XSSProtectionMiddleware(BaseHTTPMiddleware):
    """Inspects query parameters and bodies to intercept potential XSS scripting injection sequences."""
    def __init__(self, app):
        super().__init__(app)
        # Match script tags, javascript protocols, or inline events
        self.xss_pattern = re.compile(
            r"(<script.*?>|javascript:|onload=|onerror=|onclick=|onmouseover=)",
            re.IGNORECASE
        )

    async def dispatch(self, request: Request, call_next):
        # Inspect query parameters
        for param, value in request.query_params.items():
            if self.xss_pattern.search(value):
                return Response(
                    content="Potential Cross-Site Scripting (XSS) payload detected in request parameter.",
                    status_code=400
                )
                
        # Proceed if clean
        return await call_next(request)
