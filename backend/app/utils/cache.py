"""Redis caching decorator for FastAPI route optimization."""
from functools import wraps
from fastapi import Request, Response
import json
import os

try:
    import redis
    redis_url = os.getenv("REDIS_URL")
    redis_client = redis.from_url(redis_url) if redis_url else None
except ImportError:
    redis_client = None

def cache_response(expire_seconds: int = 300):
    """Decorator to cache FastAPI route JSON responses in Redis. Falls back to standard execution if Redis is offline."""
    def decorator(func):
        @wraps(func)
        async def wrapper(*args, **kwargs):
            # Locate Request object in kwargs
            request: Request = kwargs.get("request")
            if not request or not redis_client:
                # If no request object passed, or Redis is missing, run raw function
                return await func(*args, **kwargs)

            # Generate unique cache key based on route path and query parameters
            query_str = sorted(list(request.query_params.items()))
            cache_key = f"api_cache:{request.url.path}:{json.dumps(query_str)}"

            try:
                # Check cache
                cached_val = redis_client.get(cache_key)
                if cached_val:
                    # Return cached JSON content
                    data = json.loads(cached_val)
                    return data
            except Exception as e:
                print(f"Redis cache check failed: {e}")

            # Run actual endpoint handler
            response_data = await func(*args, **kwargs)

            try:
                # Store in Redis cache (serialize Pydantic objects or dicts safely)
                # (Simple representation for caching JSON-serializable payloads)
                serializable_data = response_data
                if hasattr(response_data, "dict"):
                    serializable_data = response_data.dict()
                elif isinstance(response_data, list):
                    serializable_data = [item.dict() if hasattr(item, "dict") else item for item in response_data]

                redis_client.setex(
                    cache_key,
                    expire_seconds,
                    json.dumps(serializable_data, default=str)
                )
            except Exception as e:
                print(f"Redis cache set failed: {e}")

            return response_data
        return wrapper
    return decorator
