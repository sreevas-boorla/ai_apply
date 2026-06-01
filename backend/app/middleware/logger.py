"""Request/Response logger middleware to log API performance and HTTP metadata."""
import time
import logging
from fastapi import Request
from starlette.middleware.base import BaseHTTPMiddleware

# Configure logger
logger = logging.getLogger("autoapply.middleware")
logging.basicConfig(level=logging.INFO)

class RequestLoggerMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        start_time = time.time()
        
        # Capture request details
        method = request.method
        url = request.url.path
        client_ip = request.client.host if request.client else "unknown"
        
        logger.info(f"Incoming request: {method} {url} from {client_ip}")
        
        try:
            response = await call_next(request)
            process_time = (time.time() - start_time) * 1000
            
            logger.info(
                f"Completed response: {method} {url} | Status: {response.status_code} | Duration: {process_time:.2f}ms"
            )
            # Add process duration header
            response.headers["X-Process-Time-Ms"] = f"{process_time:.2f}"
            return response
        except Exception as e:
            process_time = (time.time() - start_time) * 1000
            logger.error(
                f"Failed request: {method} {url} | Error: {str(e)} | Duration: {process_time:.2f}ms"
            )
            raise e
