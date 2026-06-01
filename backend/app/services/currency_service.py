import time
import logging
import urllib.request
import json
from typing import Optional, Tuple

logger = logging.getLogger("autoapply.currency")

# In-memory cache for USD/INR rate
_rate_cache = {
    "rate": 83.3,  # default fallback
    "last_fetched": 0.0
}
CACHE_DURATION = 3600  # 1 hour

def get_usd_to_inr_rate() -> float:
    """Fetch the real-time USD to INR exchange rate with caching."""
    now = time.time()
    if now - _rate_cache["last_fetched"] < CACHE_DURATION:
        return _rate_cache["rate"]

    try:
        url = "https://open.er-api.com/v6/latest/USD"
        req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
        with urllib.request.urlopen(req, timeout=5) as response:
            data = json.loads(response.read().decode())
            if data.get("result") == "success":
                rates = data.get("rates", {})
                inr_rate = rates.get("INR")
                if inr_rate:
                    _rate_cache["rate"] = float(inr_rate)
                    _rate_cache["last_fetched"] = now
                    logger.info(f"Successfully fetched real-time USD/INR rate: {inr_rate}")
                    return _rate_cache["rate"]
    except Exception as e:
        logger.error(f"Error fetching USD/INR conversion rate: {e}. Using fallback {_rate_cache['rate']}")

    return _rate_cache["rate"]

def is_usd_salary(salary_min: int, salary_max: int, location: str) -> bool:
    """Determine if a job's salary is listed in USD or INR."""
    indian_cities = ["bengaluru", "bangalore", "mumbai", "delhi", "hyderabad", "pune", "noida", "gurgaon", "chennai", "india"]
    loc_lower = location.lower() if location else ""
    if any(city in loc_lower for city in indian_cities):
        return False
    # If minimum salary is >= 150000, it's very likely INR LPA raw scale (e.g. 180k INR vs 180k USD)
    if salary_min >= 150000:
        return False
    return True

def convert_usd_to_inr(usd_val: int, rate: float) -> int:
    """Convert USD amount to INR."""
    if not usd_val:
        return 0
    return int(usd_val * rate)

def enrich_job_currency(job: any) -> None:
    """Enrich a Job object/dict with currency conversion metadata."""
    if not job:
        return
    rate = get_usd_to_inr_rate()
    is_usd = is_usd_salary(job.salary_min, job.salary_max, job.location)
    if is_usd:
        job.original_currency = "USD"
        job.converted_currency = "INR"
        job.converted_salary_min = convert_usd_to_inr(job.salary_min, rate)
        job.converted_salary_max = convert_usd_to_inr(job.salary_max, rate)
    else:
        job.original_currency = "INR"
        job.converted_currency = "USD"
        job.converted_salary_min = int(job.salary_min / rate) if rate else 0
        job.converted_salary_max = int(job.salary_max / rate) if rate else 0
