"""Three inquiry posts per ten minutes per client address."""

from django.core.cache import cache

WINDOW_SECONDS = 600
LIMIT = 3


def client_address(request) -> str:
    real_ip = request.META.get("HTTP_X_REAL_IP", "").split(",")[0].strip()
    if real_ip:
        return real_ip
    forwarded = request.META.get("HTTP_X_FORWARDED_FOR", "")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.META.get("REMOTE_ADDR", "unknown")


def too_many(address: str) -> bool:
    key = f"unigerman:inquiries:ratelimit:{address}"
    try:
        try:
            count = cache.incr(key)
        except ValueError:
            cache.set(key, 1, timeout=WINDOW_SECONDS)
            return False
        if count == 1:
            cache.touch(key, WINDOW_SECONDS)
        return count > LIMIT
    except Exception:
        return False
