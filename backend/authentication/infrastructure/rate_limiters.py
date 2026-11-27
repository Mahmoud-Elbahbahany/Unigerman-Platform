"""Redis-backed rate limiter enforcing account and IP lockouts.

Citing:
- specs/005-auth-document-vault/spec.md FR-004 & FR-005
- Constitution Principle III: 15-minute lockout upon 5 consecutive failed login attempts
- Fail-open resilience: Redis connection failures fail open with error logging
"""

import logging

import redis
from django.conf import settings

logger = logging.getLogger("authentication.rate_limiter")


class LoginRateLimiter:
    """Enforces 15-minute lockout for 5 failed attempts per account/IP."""

    MAX_ATTEMPTS = 5
    LOCKOUT_SECONDS = 900  # 15 minutes per Constitution Principle III

    def __init__(self, redis_client: redis.Redis | None = None):
        if redis_client is not None:
            self.client = redis_client
        else:
            try:
                redis_url = settings.CACHES["default"]["LOCATION"]
                self.client = redis.Redis.from_url(redis_url, decode_responses=True)
            except Exception as e:
                logger.error("Failed to connect to Redis for rate limiting: %s", e)
                self.client = None

    def _get_key(self, identifier: str) -> str:
        clean_id = identifier.strip().lower()
        return f"auth:ratelimit:login:{clean_id}"

    def is_locked(self, identifier: str) -> tuple[bool, int]:
        """Check if identifier is locked out.

        Returns:
            Tuple[bool, int]: (is_locked, retry_after_seconds)
        """
        if not self.client:
            return False, 0

        key = self._get_key(identifier)
        try:
            val = self.client.get(key)
            if val is not None and int(val) >= self.MAX_ATTEMPTS:
                ttl = self.client.ttl(key)
                retry_after = max(ttl, 1) if ttl > 0 else self.LOCKOUT_SECONDS
                return True, retry_after
            return False, 0
        except Exception as e:
            logger.warning("Redis error checking lockout for %s: %s (fail-open)", identifier, e)
            return False, 0

    def record_failure(self, identifier: str) -> int:
        """Increment failure counter and set TTL if first attempt.

        Returns:
            int: current failure count
        """
        if not self.client:
            return 0

        key = self._get_key(identifier)
        try:
            pipe = self.client.pipeline()
            pipe.incr(key)
            pipe.ttl(key)
            results = pipe.execute()
            count = results[0]
            ttl = results[1]

            # If no TTL or expired, set to LOCKOUT_SECONDS
            if ttl is None or ttl < 0:
                self.client.expire(key, self.LOCKOUT_SECONDS)

            return count
        except Exception as e:
            logger.warning("Redis error recording failure for %s: %s (fail-open)", identifier, e)
            return 0

    def reset(self, identifier: str) -> None:
        """Clear rate limit counter upon successful authentication."""
        if not self.client:
            return

        key = self._get_key(identifier)
        try:
            self.client.delete(key)
        except Exception as e:
            logger.warning("Redis error resetting rate limit for %s: %s", identifier, e)
