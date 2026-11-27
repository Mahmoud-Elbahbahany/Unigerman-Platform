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


class StaffTOTPRateLimiter:
    """Enforces dual-counter 15-minute lockout for 5 failed TOTP attempts per account and per IP.

    Citing specs/006-staff-admin-2fa/data-model.md & spec.md FR-014.5:
    - Counter 1: staff_totp_fail:account:<user_id>
    - Counter 2: staff_totp_fail:ip:<client_ip>
    - Threshold: 5 failed attempts within 15 minutes (900 seconds)
    - Response on lockout: is_locked=True, retry_after=remaining TTL seconds
    - Counter independence: Tripping one counter does not trip or increment the other counter.
    """

    MAX_ATTEMPTS = 5
    LOCKOUT_SECONDS = 900  # 15 minutes

    def __init__(self, redis_client: redis.Redis | None = None):
        if redis_client is not None:
            self.client = redis_client
        else:
            try:
                redis_url = settings.CACHES["default"]["LOCATION"]
                self.client = redis.Redis.from_url(redis_url, decode_responses=True)
            except Exception as e:
                logger.error("Failed to connect to Redis for staff TOTP rate limiting: %s", e)
                self.client = None

    def _account_key(self, user_id: str) -> str:
        return f"staff_totp_fail:account:{str(user_id).strip().lower()}"

    def _ip_key(self, ip_address: str) -> str:
        return f"staff_totp_fail:ip:{str(ip_address).strip().lower()}"

    def is_locked(
        self, user_id: str | None = None, ip_address: str | None = None
    ) -> tuple[bool, int, str]:
        """Check if either account or IP is locked out.

        Returns:
            Tuple[bool, int, str]: (is_locked, retry_after_seconds, locked_by)
        """
        if not self.client:
            return False, 0, ""

        # Check account lockout first if user_id provided
        if user_id:
            key = self._account_key(user_id)
            try:
                val = self.client.get(key)
                if val is not None and int(val) >= self.MAX_ATTEMPTS:
                    ttl = self.client.ttl(key)
                    retry_after = max(ttl, 1) if ttl > 0 else self.LOCKOUT_SECONDS
                    return True, retry_after, "account"
            except Exception as e:
                logger.warning("Redis error checking account lockout for %s: %s", user_id, e)

        # Check IP lockout if ip_address provided
        if ip_address:
            key = self._ip_key(ip_address)
            try:
                val = self.client.get(key)
                if val is not None and int(val) >= self.MAX_ATTEMPTS:
                    ttl = self.client.ttl(key)
                    retry_after = max(ttl, 1) if ttl > 0 else self.LOCKOUT_SECONDS
                    return True, retry_after, "ip"
            except Exception as e:
                logger.warning("Redis error checking IP lockout for %s: %s", ip_address, e)

        return False, 0, ""

    def record_failure(
        self, user_id: str | None = None, ip_address: str | None = None
    ) -> dict[str, int]:
        """Increment failure counters for account and/or IP independently."""
        results = {}
        if not self.client:
            return results

        pipe = self.client.pipeline()
        keys_to_process = []

        if user_id:
            acc_key = self._account_key(user_id)
            pipe.incr(acc_key)
            pipe.ttl(acc_key)
            keys_to_process.append(("account", acc_key))

        if ip_address:
            ip_k = self._ip_key(ip_address)
            pipe.incr(ip_k)
            pipe.ttl(ip_k)
            keys_to_process.append(("ip", ip_k))

        try:
            raw_res = pipe.execute()
            for idx, (label, key) in enumerate(keys_to_process):
                count = raw_res[idx * 2]
                ttl = raw_res[idx * 2 + 1]
                if ttl is None or ttl < 0:
                    self.client.expire(key, self.LOCKOUT_SECONDS)
                results[label] = count
        except Exception as e:
            logger.warning("Redis error recording staff TOTP failure: %s", e)

        return results

    def reset(self, user_id: str | None = None, ip_address: str | None = None) -> None:
        """Clear counter(s) upon successful verification."""
        if not self.client:
            return

        try:
            pipe = self.client.pipeline()
            if user_id:
                pipe.delete(self._account_key(user_id))
            if ip_address:
                pipe.delete(self._ip_key(ip_address))
            pipe.execute()
        except Exception as e:
            logger.warning("Redis error resetting staff TOTP rate limiter: %s", e)
