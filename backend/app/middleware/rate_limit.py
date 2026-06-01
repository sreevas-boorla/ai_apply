"""Rate Limiting Middleware with Redis and InMemory Fallbacks."""
from starlette.middleware.base import BaseHTTPMiddleware
from fastapi import Request, Response
import time
import os

try:
    import redis
    redis_url = os.getenv("REDIS_URL")
    redis_client = redis.from_url(redis_url) if redis_url else None
except ImportError:
    redis_client = None

class RateLimitMiddleware(BaseHTTPMiddleware):
    """Enforces rate limiting constraints to prevent API flooding and DDoS vectors."""
    def __init__(self, app, requests_per_minute: int = 100):
        super().__init__(app)
        self.limit = requests_per_minute
        # Local in-memory store fallback: dict of client_ip -> list of timestamps
        self.in_memory_store = {}

    async def dispatch(self, request: Request, call_next):
        client_ip = request.client.host if request.client else "unknown-ip"
        current_time = time.time()
        
        # Exclude documentation or health routes from strict limits
        if request.url.path in ["/docs", "/redoc", "/openapi.json", "/"]:
            return await call_next(request)

        is_allowed = True
        
        if redis_client:
            # Redis Sliding Window Limiter
            key = f"rate_limit:{client_ip}"
            try:
                pipeline = redis_client.pipeline()
                pipeline.zremrangebyscore(key, 0, current_time - 60)
                pipeline.zadd(key, {str(current_time): current_time})
                pipeline.zcard(key)
                pipeline.expire(key, 60)
                results = pipeline.execute()
                request_count = results[2]
                if request_count > self.limit:
                    is_allowed = False
            except Exception as e:
                # Log redis failure and fallback to in-memory evaluation
                print(f"Redis rate limiter failed: {e}. Falling back to in-memory limiter.")
                is_allowed = self._check_in_memory(client_ip, current_time)
        else:
            # Fallback in-memory rate limiter
            is_allowed = self._check_in_memory(client_ip, current_time)

        if not is_allowed:
            return Response(
                content="Too many requests. Limit exceeded. Please try again in a minute.",
                status_code=429
            )

        return await call_next(request)

    def _check_in_memory(self, client_ip: str, current_time: float) -> bool:
        """Sliding window rate limit implementation using in-memory store."""
        timestamps = self.in_memory_store.get(client_ip, [])
        # Filter out timestamps older than 60 seconds
        timestamps = [t for t in timestamps if t > current_time - 60]
        
        if len(timestamps) >= self.limit:
            self.in_memory_store[client_ip] = timestamps
            return False
            
        timestamps.append(current_time)
        self.in_memory_store[client_ip] = timestamps
        return True
