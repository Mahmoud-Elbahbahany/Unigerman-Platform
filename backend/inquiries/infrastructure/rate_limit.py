"""Three inquiry posts per ten minutes per client address."""

from django.core.cache import cache

WINDOW_SECONDS = 600
LIMIT = 3


def client_address(request) -> str:
    from common.ip import get_client_ip

    return get_client_ip(request)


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
